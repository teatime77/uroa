/**
 * 共通分割転送の種類・段階・上限・ACKを.protoから生成する。
 * runtimeはByteSender/ByteReceiverの進行だけを持ち、機能ごとの位置や操作番号を持たない。
 */
export function generateTransferPlans(root, wrappers, channels) {
    const option = (field, name) => field.options?.[`(uroa.${name})`];
    const scalar = (type, member) => type.valuesOptions?.[member] ?? {};
    const readSpec = (values, name) => Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith(`(uroa.protocol.${name}).`))
        .map(([key, value]) => [key.slice(`(uroa.protocol.${name}).`.length), value]));
    const groupEnum = root.lookupEnum("uroa.protocol.TransferGroup");
    const phaseEnum = root.lookupEnum("uroa.protocol.TransferPhase");
    const callEnum = root.lookupEnum("uroa.protocol.Call");
    const channelEnum = root.lookupEnum("uroa.protocol.Channel");
    const groups = Object.entries(groupEnum.values).filter(([, value]) => value !== 0).map(([name, id]) => ({
        name: name.slice("TransferGroup_".length), id, ...readSpec(scalar(groupEnum, name), "transfer"),
    }));
    const frames = wrappers.find(wrapper => wrapper.suffix === "Transfer").fields;
    /** フィールドの上限またはmessageの最大長を宣言から求める。固定ヘッダーは宣言順の幅の和。 */
    function maximum(reference) {
        let target = root.lookup(reference);
        if (!target) {
            const index = reference.lastIndexOf(".");
            target = root.lookupType(reference.slice(0, index)).fields[reference.slice(index + 1)];
        }
        if (target.fieldsArray) {
            return target.fieldsArray.reduce((length, field) => length + (field.resolvedType?.fieldsArray ? maximum(field.resolvedType.fullName) :
                field.type === "bytes" ? option(field, "max_length") : (field.repeated ? option(field, "max_length") : 1) * option(field, "bits", 32) / 8), 0);
        }
        if (option(target, "fixed_value") !== undefined) {
            return option(target, "fixed_value");
        }
        return option(target, "max_length") * (target.repeated ? option(target, "bits", 32) / 8 : 1);
    }
    for (const group of groups) {
        group.maximum = maximum(group.maximum) + (group.alignment ? group.alignment - 1 : 0);
        group.frames = frames.filter(frame => frame.frame.group === group.name);
        if (!Number.isSafeInteger(group.maximum) || group.maximum <= 0) {
            throw new Error(`転送上限: ${group.name}`);
        }
    }
    const tsModels = [];
    const cppModels = [];
    for (const name of ["TransferPlan", "TransferReceipt"]) {
        const type = root.lookupType(`uroa.protocol.${name}`);
        const fields = type.fieldsArray;
        tsModels.push(`/** wireへそのまま並べない、共通転送の生成モデル。 */
export class ${name} {
${fields.map(field => `    /** ${field.name}。 */
    ${field.name}: ${field.type === "bool" ? "boolean" : field.resolvedType?.name ?? "number"} = ${field.type === "bool" ? "false" : "0"};`).join("\n")}
}`);
        cppModels.push(`/**
 * @brief wireへそのまま並べない、共通転送の生成モデル。
 */
struct ${name} {
${fields.map(field => `    ${field.type === "bool" ? "bool" : field.resolvedType?.name ?? "uint32_t"} ${field.name} = ${field.type === "bool" ? "false" : field.resolvedType ? `static_cast<${field.resolvedType.name}>(0)` : "0"}; ///< ${field.name}。`).join("\n")}
};`);
    }
    const ts = [];
    const cpp = [];
    const declarations = [];
    const emit = (name, tsArgs, cppArgs, result, cppResult, tsBody, cppBody) => {
        ts.push(`/** .protoの対応から${name}を行う。 */
export function ${name}(${tsArgs}): ${result} {
${tsBody}
}`);
        declarations.push(`/**
 * @brief .protoの対応から${name}を行う。
${cppArgs.split(", ").map(arg => ` * @param ${arg.match(/(\w+)$/)[1]} 生成した転送情報。`).join("\n")}
 * @return 対応の結果。
 */
${cppResult} ${name}(${cppArgs});`);
        cpp.push(`${cppResult} ${name}(${cppArgs}) {
${cppBody}
}`);
    };
    const planTs = [];
    const planCpp = [];
    for (const group of groups) {
        for (const frame of group.frames) {
            const phase = phaseEnum.values[`TransferPhase_${frame.frame.phase}`];
            const header = frame.layout;
            if (group.key && !header.fields.some(field => field.name === group.key)) {
                throw new Error(`転送識別: ${frame.name}.${group.key}`);
            }
            const values = { group: group.id, phase, key: group.key ? `packet.data.${frame.name}${"MARK"}.${group.key}` : 0,
                maximum: group.maximum, revision: header.fields.some(field => field.name === "revision") ? `packet.data.${frame.name}MARK.revision` : 0,
                code: header.fields.some(field => field.name === "code") ? `packet.data.${frame.name}MARK.code` : 0,
                unknownLength: !!group.unknown_length, implicitPosition: !frame.frame.position,
                finalReplyOnly: !!group.final_reply_only };
            planTs.push(`        case m.ProtocolTransferKind.${frame.kind}:
            Object.assign(plan, { ${Object.entries(values).map(([name, value]) => `${name}: ${String(value).replaceAll("MARK", "!")}`).join(", ")} });
            return true;`);
            planCpp.push(`        case ProtocolTransferKind::${frame.kind}:
${Object.entries(values).map(([name, value]) => `            plan.${name} = ${["group", "phase", "code"].includes(name) ? `static_cast<${name === "group" ? "TransferGroup" : name === "phase" ? "TransferPhase" : "RpcCode"}>(${String(value).replaceAll("MARK", "")})` : String(value).replaceAll("MARK", "")};`).join("\n")}
            return true;`);
        }
    }
    emit("transferPlan", "packet: m.ProtocolTransfer, plan: m.TransferPlan", "const ProtocolTransfer &packet, TransferPlan &plan",
        "boolean", "bool", `    switch (packet.kind) {
${planTs.join("\n")}
        default:
            return false;
    }`,
        `    switch (packet.kind) {
${planCpp.join("\n")}
        default:
            return false;
    }`);
    const methodGroups = Object.entries(callEnum.valuesOptions ?? {}).flatMap(([, values]) => {
        const spec = readSpec(values, "call");
        if (!spec.group) {
            return [];
        }
        const [serviceName, methodName] = spec.rpc.split(".");
        const service = root.lookupService(`uroa.device.${serviceName}`);
        return [{ service: option(service, "service_id"), method: option(service.methods[methodName], "method_id"), group: groups.find(group => group.name === spec.group).id }];
    });
    emit("methodTransfer", "service: number, method: number", "uint16_t service, uint16_t method", "number", "uint16_t",
        `${methodGroups.map(entry => `    if (service === ${entry.service} && method === ${entry.method}) {
        return ${entry.group};
    }`).join("\n")}
    return 0;`,
        `${methodGroups.map(entry => `    if (service == ${entry.service} && method == ${entry.method}) {
        return ${entry.group};
    }`).join("\n")}
    return 0;`);
    const bounds = groups.map(group => `        case ${group.id}:
            return ${group.maximum};`).join("\n");
    emit("transferMaximum", "group: number", "uint16_t group", "number", "uint32_t", `    switch (group) {
${bounds}
        default:
            return 0;
    }`, `    switch (group) {
${bounds}
        default:
            return 0;
    }`);
    const finals = groups.map(group => `        case ${group.id}:
            return ${!!group.final_reply_only};`).join("\n");
    emit("transferFinalReplyOnly", "group: number", "uint16_t group", "boolean", "bool",
        `    switch (group) {
${finals}
        default:
            return false;
    }`,
        `    switch (group) {
${finals}
        default:
            return false;
    }`);
    for (const [name, get] of [
        ["transferHeaderLength", group => group.frames.find(frame => frame.frame.phase === "Begin").layout.size],
        ["transferChannel", group => group.frames[0].channel.id],
    ]) {
        const cases = groups.map(group => `        case ${group.id}:
            return ${get(group)};`).join("\n");
        emit(name, "group: number", "uint16_t group", "number", "uint32_t", `    switch (group) {
${cases}
        default:
            return 0;
    }`, `    switch (group) {
${cases}
        default:
            return 0;
    }`);
    }
    const chunks = groups.map(group => {
        const data = group.frames.find(frame => frame.frame.phase === "Data");
        return { group, data, unit: data.frame.unit ?? 1 };
    });
    emit("transferChunkLength", "group: number, maximum: number", "uint16_t group, uint32_t maximum", "number", "uint32_t",
        `    switch (group) {
${chunks.map(({ group, data, unit }) => `        case ${group.id}:
            return maximum > ${data.layout.size} ? Math.floor(Math.min(maximum - ${data.layout.size}, ${data.frame.tail_max}) / ${unit}) * ${unit} : 0;`).join("\n")}
        default:
            return 0;
    }`,
        `    switch (group) {
${chunks.map(({ group, data, unit }) => `        case ${group.id}:
            return maximum > ${data.layout.size} ? (maximum - ${data.layout.size} < ${data.frame.tail_max} ? maximum - ${data.layout.size} : ${data.frame.tail_max}) / ${unit} * ${unit} : 0;`).join("\n")}
        default:
            return 0;
    }`);
    const phaseTs = [];
    const phaseCpp = [];
    for (const group of groups) {
        const begin = group.frames.find(frame => frame.frame.phase === "Begin");
        for (const frame of group.frames) {
            const phase = phaseEnum.values[`TransferPhase_${frame.frame.phase}`];
            const values = frame.layout.fields.map(field => {
                const shared = begin.layout.fields.find(member => member.name === field.name);
                return { field, value: field.name === "sequence" ? "sequence" : shared &&
                    (field.name !== begin.frame.position || frame.frame.position) ? `seedValue.${field.name}` : "0" };
            });
            phaseTs.push(`        case ${group.id * 16 + phase}: {
            if (seed.length < ${begin.layout.size}) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = read${begin.layout.name}(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.${frame.kind}, data: { ${frame.name}: { ${values.map(({ field, value }) => `${field.name}: ${value}${value.startsWith("seedValue.") && field.fixed !== undefined ? "!" : ""}`).join(", ")} } }, body, position };
            return encodeTransfer(${frame.channel.id}, packet, output);
        }`);
            phaseCpp.push(`        case ${group.id * 16 + phase}: {
            if (seed.length < ${begin.layout.size}) {
                return RpcCode::InvalidArgument;
            }
            const ${begin.layout.name} seedValue = read${begin.layout.name}(seed.data);
            ProtocolTransfer packet;
            packet.kind = ProtocolTransferKind::${frame.kind};
${values.map(({ field, value }) => `            packet.data.${frame.name}.${field.name} = ${field.enum ? `static_cast<${field.enum.name}>(${value})` : value};`).join("\n")}
            packet.body = body;
            packet.position = position;
            return encodeTransfer(${frame.channel.id}, packet, output);
        }`);
        }
    }
    emit("encodeTransferPhase", "group: number, phase: number, seed: RpcByteView, position: number, body: RpcByteView, sequence: number, output: ProtocolBuffer",
        "uint16_t group, uint16_t phase, RpcByteView seed, uint32_t position, RpcByteView body, uint16_t sequence, ProtocolBuffer &output", "RpcCode", "RpcCode",
        `    switch (group * 16 + phase) {
${phaseTs.join("\n")}
        default:
            return RpcCode.Unsupported;
    }`,
        `    switch (group * 16 + phase) {
${phaseCpp.join("\n")}
        default:
            return RpcCode::Unsupported;
    }`);
    const results = wrappers.find(wrapper => wrapper.suffix === "Result").fields;
    const receiptTs = [];
    const receiptCpp = [];
    const windowsTs = [];
    const windowsCpp = [];
    for (const channel of channels) {
        const meta = readSpec(scalar(channelEnum, `Channel_${channel.name}`), "channel");
        const result = results.find(field => field.name === meta.reply);
        if (!result) {
            continue;
        }
        const dataFrame = frames.find(frame => frame.channel.id === channel.id && frame.frame.phase === "Data");
        const unit = dataFrame?.frame.unit ?? 1;
        const window = result.layout.fields.find(field => field.name === "frame");
        if (window) {
            windowsTs.push(`        case ${channel.id}:
            return dataView(bytes).getUint${window.bits}(${window.offset}, true);`);
            windowsCpp.push(`        case ${channel.id}:
            return readUnsigned(bytes.data + ${window.offset}, ${window.width});`);
        }
        const values = result.layout.fields.map(field => {
            let value = "0";
            if (field.name === meta.key) {
                value = "receipt.id";
            }
            else if (field.name === "code") {
                value = field.enum?.name === "RpcCode" ? "receipt.code" : "(receipt.code === RpcCode.Ok ? 0 : receipt.deviceCode || 1)";
            }
            else if (field.name === "state") {
                value = meta.domain_state ? "receipt.state" : "(receipt.ready ? 2 : 1)";
            }
            else if (["received", "revision"].includes(field.name)) {
                value = `receipt.${field.name}`;
            }
            else if (field.name === "nonce") {
                value = "receipt.nonce";
            }
            else if (field.name === "op") {
                value = "receipt.operation";
            }
            else if (field.name === "frame") {
                value = "receipt.window";
            }
            else if (field.name === "value") {
                value = `receipt.received / ${unit}`;
            }
            return { field, value };
        });
        receiptTs.push(`        case ${channel.id}:
            packet.kind = m.ProtocolResultKind.${result.kind};
            packet.body = ${result.layout.size === 0 ? `{ data: new TextEncoder().encode('{"error":"RPC request failed"}'), length: 30 }` : `{ data: undefined, length: 0 }`};
            packet.data = { ${result.name}: { ${values.map(({ field, value }) => `${field.name}: ${value}`).join(", ")} } };
            return encodeResult(${result.channel.id}, packet, output);`);
        receiptCpp.push(`        case ${channel.id}:
            packet.kind = ProtocolResultKind::${result.kind};
${result.layout.size === 0 ? `            packet.body.data = reinterpret_cast<const uint8_t *>("{\\\"error\\\":\\\"RPC request failed\\\"}");
            packet.body.length = 30;
` : ""}            packet.data.${result.name} = {};
${values.map(({ field, value }) => `            packet.data.${result.name}.${field.name} = ${field.enum ? `static_cast<${field.enum.name}>(${value.replaceAll("RpcCode.Ok", "RpcCode::Ok").replaceAll("===", "==").replace("receipt.deviceCode || 1", "receipt.deviceCode != 0 ? receipt.deviceCode : 1")})` : value.replaceAll("RpcCode.Ok", "RpcCode::Ok").replaceAll("===", "==").replace("receipt.deviceCode || 1", "(receipt.deviceCode != 0 ? receipt.deviceCode : 1)")};`).join("\n")}
            return encodeResult(${result.channel.id}, packet, output);`);
    }
    emit("encodeTransferReceipt", "receipt: m.TransferReceipt, output: ProtocolBuffer", "const TransferReceipt &receipt, ProtocolBuffer &output",
        "RpcCode", "RpcCode", `    const packet: m.ProtocolResult = { kind: m.ProtocolResultKind.Unspecified, data: {}, body: { data: undefined, length: 0 } };
    switch (receipt.channel) {
${receiptTs.join("\n")}
        default:
            return RpcCode.Unsupported;
    }`,
        `    ProtocolResult packet;
    switch (receipt.channel) {
${receiptCpp.join("\n")}
        default:
            return RpcCode::Unsupported;
    }`);
    emit("transferWindow", "channel: number, bytes: RpcByteView", "uint16_t channel, RpcByteView bytes", "number", "uint32_t",
        `    switch (channel) {
${windowsTs.join("\n")}
        default:
            return 0;
    }`,
        `    switch (channel) {
${windowsCpp.join("\n")}
        default:
            return 0;
    }`);
    return { tsModels, cppModels, ts, cpp, declarations };
}
