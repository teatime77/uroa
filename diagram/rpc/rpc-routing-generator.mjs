/**
 * Protocolの窓口・既存ID・進捗の宣言からRPCの配送とACK照合を生成する。
 * runtimeへ機能別のバイト位置・操作番号・応答待ちを手書きしない。
 */
export function generateRpcRouting(root, wrappers, channels) {
    const option = (item, name) => item.options?.[`(uroa.${name})`];
    const aggregate = (item, name) => (item.parsedOptions ?? []).find(value => value[`(uroa.${name})`])?.[`(uroa.${name})`];
    const channelEnum = root.lookupEnum("uroa.protocol.Channel");
    const metadata = Object.fromEntries(channels.map(channel => {
        const prefix = "(uroa.protocol.channel).";
        return [channel.id, Object.fromEntries(Object.entries(channelEnum.valuesOptions[`Channel_${channel.name}`])
            .filter(([key]) => key.startsWith(prefix)).map(([key, value]) => [key.slice(prefix.length), value]))];
    }));
    const fields = wrappers.flatMap(wrapper => wrapper.fields);
    const resultFields = wrappers.find(wrapper => wrapper.suffix === "Result").fields;
    const calls = [];
    const priorities = [];
    for (const service of root.lookup("uroa.device").nestedArray.filter(item => item.methodsArray)) {
        for (const method of service.methodsArray) {
            if (aggregate(method, "command")) {
                calls.push({ service: option(service, "service_id"), method: option(method, "method_id"),
                    channel: channels.find(item => item.name === "Command").id });
                if (option(method, "priority")) {
                    priorities.push(...[].concat(aggregate(method, "command").cases).map(entry => entry.opcode));
                }
            }
        }
    }
    const callEnum = root.lookupEnum("uroa.protocol.Call");
    for (const values of Object.values(callEnum.valuesOptions ?? {})) {
        const rpc = values["(uroa.protocol.call).rpc"];
        const channel = values["(uroa.protocol.call).channel"];
        if (!rpc) {
            continue;
        }
        const [serviceName, methodName] = rpc.split(".");
        const service = root.lookupService(`uroa.device.${serviceName}`);
        calls.push({ service: option(service, "service_id"), method: option(service.methods[methodName], "method_id"),
            channel: channels.find(item => item.name === channel).id });
    }
    const ts = [];
    const cpp = [];
    const declarations = [];
    const doc = (brief, parameters, result) => ["/**", ` * @brief ${brief}`,
        ...parameters.map(([name, text]) => ` * @param ${name} ${text}`), ...(result ? [` * @return ${result}`] : []), " */"].join("\n");
    const signature = (name, tsArgs, cppArgs, tsResult, cppResult, description, bodyTs, bodyCpp, parameters) => {
        ts.push(`/** ${description} */
export function ${name}(${tsArgs}): ${tsResult} {
${bodyTs}
}`);
        declarations.push(`${doc(description, parameters, "生成した対応または未対応値。") }
${cppResult} ${name}(${cppArgs});`);
        cpp.push(`${cppResult} ${name}(${cppArgs}) {
${bodyCpp}
}`);
    };
    signature("methodChannel", "service: number, method: number", "uint16_t service, uint16_t method", "number", "uint16_t",
        "固定サービスを生成窓口へ対応付ける。service=0はmethodがローカル窓口番号。",
        `    if (service === 0) {
        return method;
    }
${calls.map(call => `    if (service === ${call.service} && method === ${call.method}) {
        return ${call.channel};
    }`).join("\n")}
    return 0;`,
        `    if (service == 0) {
        return method;
    }
${calls.map(call => `    if (service == ${call.service} && method == ${call.method}) {
        return ${call.channel};
    }`).join("\n")}
    return 0;`,
        [["service", "固定サービス番号。"], ["method", "メソッド番号。"]]);
    const replyCases = channels.filter(channel => metadata[channel.id].reply).map(channel => ({ channel,
        result: resultFields.find(field => field.name === metadata[channel.id].reply) }));
    signature("replyChannel", "channel: number", "uint16_t channel", "number", "uint16_t", "要求窓口に対応する結果窓口を取得する。",
        `    switch (channel) {
${replyCases.map(({ channel, result }) => `        case ${channel.id}:
            return ${result.channel.id};`).join("\n")}
        default:
            return 0;
    }`,
        `    switch (channel) {
${replyCases.map(({ channel, result }) => `        case ${channel.id}:
            return ${result.channel.id};`).join("\n")}
        default:
            return 0;
    }`, [["channel", "要求窓口。"]]);
    const identities = channels.flatMap(channel => {
        const field = fields.find(field => field.channel?.id === channel.id);
        const key = field?.layout.fields.find(member => member.name === metadata[channel.id].key);
        return field ? [{ channel, field, key }] : [];
    });
    const command = fields.find(field => field.layout.name === "CommandPacket");
    const opcode = command.layout.fields.find(field => field.name === "opcode");
    const version = command.layout.fields.find(field => field.name === "version");
    const commandValues = root.lookupEnum("uroa.device.CommandOpcode").values;
    const priorityTest = priorities.map(name => `op === ${commandValues[name]}`).join(" || ") || "false";
    signature("isPriority", "channel: number, bytes: RpcByteView", "uint16_t channel, RpcByteView bytes", "boolean", "bool",
        "device.protoの優先指令を送信待ちの先頭へ回す。受信側の安全停止判定とは分ける。",
        `    if (channel !== ${command.channel.id} || !bytes.data || bytes.length !== ${command.layout.size} || bytes.data[${version.offset}] !== ${version.fixed}) {
        return false;
    }
    const op = bytes.data[${opcode.offset}];
    return ${priorityTest};`,
        `    if (channel != ${command.channel.id} || bytes.data == nullptr || bytes.length != ${command.layout.size} || bytes.data[${version.offset}] != ${version.fixed}) {
        return false;
    }
    const uint8_t op = bytes.data[${opcode.offset}];
    return ${priorityTest.replaceAll("===", "==")};`,
        [["channel", "送信先。"], ["bytes", "生成した指令。"]]);
    const readTs = (member, view) => `${view}.getUint${member.bits}(${member.offset}${member.width > 1 ? ", true" : ""})`;
    const readCpp = (member, bytes) => `readUnsigned(${bytes}.data + ${member.offset}, ${member.width})`;
    for (const [name, find] of [["frameId", entry => entry.key], ["frameRun", entry => entry.field.layout.fields.find(member => member.name === "nonce")], ["frameOperation", entry => entry.field.layout.fields.find(member => member.name === "op" || member.name === "opcode")]]) {
        const entries = identities.flatMap(entry => {
            const member = find(entry);
            return member ? [{ ...entry, member }] : [];
        });
        signature(name, "channel: number, bytes: RpcByteView", "uint16_t channel, RpcByteView bytes", "number", "uint32_t",
            "最小の長さ確認で既存IDを読む。パケット全体の検査と意味検証は受信の所有者が行う。",
            `    if (!bytes.data) {
        return 0;
    }
    const view = dataView(bytes);
    switch (channel) {
${entries.map(entry => `        case ${entry.channel.id}:
            return bytes.length >= ${entry.member.offset + entry.member.width} ? ${readTs(entry.member, "view")} : 0;`).join("\n")}
        default:
            return 0;
    }`,
            `    if (bytes.data == nullptr) {
        return 0;
    }
    switch (channel) {
${entries.map(entry => `        case ${entry.channel.id}:
            return bytes.length >= ${entry.member.offset + entry.member.width} ? ${readCpp(entry.member, "bytes")} : 0;`).join("\n")}
        default:
            return 0;
    }`, [["channel", "受信窓口。"], ["bytes", "実体のある借用入力。"]]);
    }
    const requestIds = identities.filter(entry => entry.key && metadata[entry.channel.id].reply);
    signature("assignRequestId", "channel: number, bytes: Uint8Array, id: number", "uint16_t channel, uint8_t *bytes, size_t length, uint32_t id", "void", "void",
        "要求IDが未指定の0の場合だけ生成配置へ設定する。転送途中の同一IDは保持する。",
        `    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    switch (channel) {
${requestIds.map(entry => `        case ${entry.channel.id}:
            if (bytes.length >= ${entry.key.offset + entry.key.width} && ${readTs(entry.key, "view")} === 0) {
                view.setUint${entry.key.bits}(${entry.key.offset}, id % ${2 ** entry.key.bits - 1} || 1${entry.key.width > 1 ? ", true" : ""});
            }
            break;`).join("\n")}
    }`,
        `    switch (channel) {
${requestIds.map(entry => `        case ${entry.channel.id}:
            if (length >= ${entry.key.offset + entry.key.width} && readUnsigned(bytes + ${entry.key.offset}, ${entry.key.width}) == 0) {
                writeUnsigned(bytes + ${entry.key.offset}, ${entry.key.width}, id % ${2 ** entry.key.bits - 1}u == 0 ? 1 : id % ${2 ** entry.key.bits - 1}u);
            }
            break;`).join("\n")}
    }`, [["channel", "要求窓口。"], ["bytes", "所有する要求フレーム。"], ["length", "C++領域の有効長。"], ["id", "ローカル要求番号。"]]);
    const matchesTs = [];
    const matchesCpp = [];
    for (const field of wrappers.filter(wrapper => ["Request", "Transfer"].includes(wrapper.suffix)).flatMap(wrapper => wrapper.fields)) {
        const meta = metadata[field.channel.id];
        if (!meta.reply) {
            continue;
        }
        const result = resultFields.find(result => result.name === meta.reply);
        const key = field.layout.fields.find(member => member.name === meta.key);
        const equality = [meta.key, "op", "nonce"].filter(name => name &&
            field.layout.fields.some(member => member.name === name) && result.layout.fields.some(member => member.name === name));
        const conditions = equality.map(name => `request.${name} === response.${name}`);
        for (const echo of [].concat(field.frame.equal ?? [])) {
            if (!field.layout.fields.some(member => member.name === echo.request) || !result.layout.fields.some(member => member.name === echo.response)) {
                throw new Error(`ACKの照合フィールドが不正: ${field.name}`);
            }
            conditions.push(`request.${echo.request} === response.${echo.response}`);
        }
        if (field.layout.fields.some(member => member.name === "revision") && result.layout.fields.some(member => member.name === "revision")) {
            conditions.push("(request.revision === 0 || request.revision === response.revision)");
        }
        if (field.frame.confirm) {
            const position = field.frame.position;
            const target = field.frame.tail_max ? `request.${position} + (bytes.length - ${field.layout.size}) / ${field.frame.unit ?? 1}` : "0";
            conditions.push(`response.${field.frame.confirm} === ${target}`);
        }
        if (field.frame.ready_state !== undefined) {
            const states = [].concat(field.frame.ready_state);
            conditions.push(`(${states.map(state => `response.state === ${state}`).join(" || ")})`);
            const nonzero = aggregate(result.layout.type, "reply")?.nonzero;
            if (nonzero) {
                conditions.push(`response.${nonzero} > 0`);
            }
        }
        const selectorTs = field.selector ? ` && (${field.operations.map(op => `${readTs(field.selector, "view")} === ${op}`).join(" || ")})` : "";
        const selectorCpp = field.selector ? ` && (${field.operations.map(op => `${readCpp(field.selector, "bytes")} == ${op}`).join(" || ")})` : "";
        const resultCode = result.layout.fields.find(member => member.name === "code");
        const test = conditions.join(" && ") || "true";
        matchesTs.push(`    if (channel === ${field.channel.id} && receivedChannel === ${result.channel.id} && bytes.length >= ${field.layout.size}${selectorTs}) {
        const request = read${field.layout.name}(view);
        const response = packet.data.${result.name}!;
        return ${equality.length ? `(${equality.map(name => `request.${name} === response.${name}`).join(" && ")}) && ` : ""}(${resultCode ? "response.code !== 0 || " : ""}(${test}));
    }`);
        matchesCpp.push(`    if (channel == ${field.channel.id} && receivedChannel == ${result.channel.id} && bytes.length >= ${field.layout.size}${selectorCpp}) {
        ${test.includes("request.") || equality.length ? `const ${field.layout.name} request = read${field.layout.name}(bytes.data);` : ""}
        ${test.includes("response.") || equality.length || resultCode ? `const ${result.layout.name} &response = packet.data.${result.name};` : ""}
        return ${equality.length ? `(${equality.map(name => `request.${name} == response.${name}`).join(" && ")}) && ` : ""}(${resultCode ? `${resultCode.enum ? "static_cast<uint32_t>(response.code)" : "response.code"} != 0 || ` : ""}(${test.replaceAll("===", "==")}));
    }`);
    }
    signature("matchReply", "channel: number, bytes: RpcByteView, receivedChannel: number, received: RpcByteView",
        "uint16_t channel, RpcByteView bytes, uint16_t receivedChannel, RpcByteView received", "boolean", "bool",
        "結果全体を検査し、要求ID・操作・進捗・COMMITの完了状態を照合する。",
        `    const packet = {} as m.ProtocolResult;
    if (decodeResult(receivedChannel, received, packet) !== RpcCode.Ok) {
        return false;
    }
    const view = dataView(bytes);
${matchesTs.join("\n")}
    return false;`,
        `    ProtocolResult packet;
    if (decodeResult(receivedChannel, received, packet) != RpcCode::Ok) {
        return false;
    }
${matchesCpp.join("\n")}
    return false;`, [["channel", "要求窓口。"], ["bytes", "保持中の要求。"], ["receivedChannel", "受信窓口。"], ["received", "照合する結果。"]]);
    const codes = resultFields.filter(field => field.layout.fields.some(member => member.name === "code"));
    signature("deviceCode", "channel: number, bytes: RpcByteView", "uint16_t channel, RpcByteView bytes", "number", "uint16_t",
        "検証済み結果の機器コードを取得する。",
        `    const view = dataView(bytes);
    switch (channel) {
${codes.map(field => `        case ${field.channel.id}:
            return ${readTs(field.layout.fields.find(member => member.name === "code"), "view")};`).join("\n")}
        default:
            return 0;
    }`,
        `    switch (channel) {
${codes.map(field => `        case ${field.channel.id}:
            return ${readCpp(field.layout.fields.find(member => member.name === "code"), "bytes")};`).join("\n")}
        default:
            return 0;
    }`, [["channel", "結果窓口。"], ["bytes", "matchReplyで検証済みの結果。"]]);
    const initial = [];
    for (const channel of channels.filter(channel => channel.readable || channel.notifiable)) {
        const field = fields.find(field => field.channel?.id === channel.id);
        if (!field) {
            continue;
        }
        initial.push({ channel, field });
    }
    const initialValues = field => field.layout.fields.map(member => {
        const min = member.fixed ?? member.min ?? 0;
        return { member, value: min };
    });
    signature("initialChannelValue", "channel: number, output: ProtocolBuffer", "uint16_t channel, ProtocolBuffer &output", "RpcCode", "RpcCode",
        "生成した版と固定値を持つ未開始のRead値を作る。機器やVMの状態を複製しない。",
        `    switch (channel) {
${initial.map(({ channel, field }) => `        case ${channel.id}:
            return encode${field.layout.name}({ ${initialValues(field).map(({ member, value }) => `${member.name}: ${value}`).join(", ")} }, output);`).join("\n")}
        default:
            return RpcCode.Unsupported;
    }`,
        `    switch (channel) {
${initial.map(({ channel, field }) => `        case ${channel.id}: {
            ${field.layout.name} value = {};
${initialValues(field).map(({ member, value }) => `            value.${member.name} = ${member.enum ? `static_cast<${member.enum.name}>(${value})` : value};`).join("\n")}
            return encode${field.layout.name}(value, output);
        }`).join("\n")}
        default:
            return RpcCode::Unsupported;
    }`, [["channel", "Read窓口。"], ["output", "最終領域。"]]);
    const windows = resultFields.flatMap(field => {
        const window = field.layout.fields.find(member => member.name === metadata[field.channel.id].window);
        return window ? [{ field, window }] : [];
    });
    signature("channelWindow", "channel: number, bytes: Uint8Array, maximum: number", "uint16_t channel, uint8_t *bytes, size_t length, uint32_t maximum", "void", "void",
        "既存Read値の能力フィールドへ現在のMTU上限を反映する。配置は生成定義に従う。",
        `    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    switch (channel) {
${windows.map(({ field, window }) => `        case ${field.channel.id}:
            if (bytes.length >= ${window.offset + window.width}) {
                view.setUint${window.bits}(${window.offset}, maximum, true);
            }
            break;`).join("\n")}
    }`,
        `    switch (channel) {
${windows.map(({ field, window }) => `        case ${field.channel.id}:
            if (length >= ${window.offset + window.width}) {
                writeUnsigned(bytes + ${window.offset}, ${window.width}, maximum);
            }
            break;`).join("\n")}
    }`, [["channel", "Read窓口。"], ["bytes", "コピーしたRead値。"], ["length", "C++領域の有効長。"], ["maximum", "現在の一回の転送上限。"]]);
    const invalidated = replyCases.filter(({ channel }) => !metadata[channel.id].key);
    signature("clearReplyOnWrite", "channel: number", "uint16_t channel", "number", "uint16_t",
        "既存の要求IDがない形式は書込み後に古いRead結果を失効させる。",
        `    switch (channel) {
${invalidated.map(({ channel, result }) => `        case ${channel.id}:
            return ${result.channel.id};`).join("\n")}
        default:
            return 0;
    }`,
        `    switch (channel) {
${invalidated.map(({ channel, result }) => `        case ${channel.id}:
            return ${result.channel.id};`).join("\n")}
        default:
            return 0;
    }`, [["channel", "受信したWrite窓口。"]]);
    return { ts, cpp, declarations };
}
