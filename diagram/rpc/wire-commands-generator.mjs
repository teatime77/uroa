/**
 * wireのservice/rpcから要求組立てと静的なサーバー振分けを生成する。
 * 固定要求は既存codec、PC転送は既存upload接続表を使う。実装文字列・仮想関数・状態機械は持たない。
 * 所有者のbegin/currentProgramが要求番号・世代を確認し、各メソッドは型付きの引数だけを受け取る。
 */
export function generateWireCommands(root, layouts, defaults, modes, values, uploads) {
    const aggregate = (item, name) => item.parsedOptions?.find(entry => entry[`(uroa.${name})`])?.[`(uroa.${name})`];
    const list = value => value === undefined ? [] : Array.isArray(value) ? value : [value];
    const ts = [];
    const cpp = [];
    const cppHeader = ["#include <uroa_wire.generated.h>"];
    for (const service of root.lookup("uroa.wire").nestedArray.filter(item => aggregate(item, "wire_service"))) {
        const definition = aggregate(service, "wire_service");
        const header = layouts[definition.header];
        const operations = values[definition.operations];
        if (!/^[A-Z][A-Za-z0-9_]*$/.test(definition.owner ?? "") || !/^[a-z][a-z0-9_]*\.h$/.test(definition.owner_include ?? "")
            || !header || !operations || !modes[definition.header].cpp.has("decode") || defaults[definition.header].version === undefined) {
            throw new Error(`wire serviceのヘッダーが不正: ${service.name}`);
        }
        const seen = new Set();
        let response;
        const cases = [];
        for (const method of service.methodsArray) {
            const spec = aggregate(method, "wire_call");
            const upload = uploads[spec?.upload];
            const names = upload ? [upload.begin, upload.data, upload.commit].map(value => Object.keys(operations).find(name => operations[name] === value)) : list(spec?.operations);
            const input = service.parent.lookupType(method.requestType);
            const packet = upload ? header : layouts[input.name];
            const reply = service.parent.lookupType(method.responseType);
            const binding = aggregate(reply, "reply");
            const code = reply.options?.["(uroa.result_enum)"];
            if (!spec || !packet || packet.byteLength < header.byteLength || !binding || !code || names.length === 0 || response && response !== reply.name
                || names.some(name => operations[name] === undefined || seen.has(name))
                || !modes[upload ? definition.header : input.name]?.ts.has("encode")
                || !upload && (!modes[input.name]?.cpp.has("decode") || packet.fields.slice(0, header.fields.length).some((field, index) =>
                    field.name !== header.fields[index].name || field.offset !== header.fields[index].offset || field.length !== header.fields[index].length))
                || spec.program && header.offset.revision === undefined
                || upload && (input.fields.header?.type !== definition.header || input.fields.payload?.type !== "bytes")) {
                throw new Error(`wire rpcの型・操作が不正: ${method.fullName}`);
            }
            response = reply.name;
            names.forEach(name => seen.add(name));
            const extra = packet.fields.filter(field => !header.fields.some(item => item.name === field.name));
            if (extra.some(field => field.bytes) || !upload && names.some((name, index) => operations[name] !== operations[names[0]] + index)) {
                throw new Error(`wire rpcの引数・操作順が未対応: ${method.fullName}`);
            }
            const context = header.fields.filter(field => !["version", "op"].includes(field.name) && (spec.program || field.name !== "revision"));
            const params = [...(names.length > 1 ? ["op: number"] : []), ...context.concat(extra).map(field => `${field.name}: number`), ...(upload ? ["body: Uint8Array"] : [])];
            const expected = header.fields.filter(field => list(binding.correlate).includes(field.name)
                || list(binding.confirm).includes(field.name) && (spec.program || field.name !== "revision")).map(field => field.name);
            const fields = packet.fields.map(field => `${field.name}: ${field.name === "op" ? "op" : !spec.program && field.name === "revision" ? 0 : defaults[upload ? definition.header : input.name][field.name] ?? field.name}`);
            ts.push("/** 宣言した操作・固定領域と応答の対応を組み立てる。転送bodyは共通手順から借用する。 */",
                `export function make${service.name}${method.name}(${params.join(", ")}): ${service.name}Request {`,
                ...(names.length === 1 ? [`    const op = wireValues.${definition.operations}.${names[0]};`] : []),
                `    return { bytes: encode${upload ? definition.header : input.name}({ ${fields.join(", ")} }${upload ? ", body" : ""}), expected: { ${expected.join(", ")} } };`, "}");
            const prefix = `            case ${definition.operations}::`;
            const body = [...names.map(name => `${prefix}${name}:`), "            {",
                ...(spec.program ? ["                if (!owner.currentProgram(header.revision)) {", "                    return;", "                }"] : []),
                ...(!upload ? [`                if (length != ${input.name}Layout::ByteLength${!spec.program && header.offset.revision !== undefined ? " || header.revision != 0" : ""}) {`,
                    `                    owner.reply(${code}::Format);`, "                    return;", "                }"] : []),
                ...(extra.length ? [`                const auto packet = read${input.name}(data);`] : []),
                `                owner.${upload ? "upload" : method.name[0].toLowerCase() + method.name.slice(1)}(${upload ? `${spec.upload}Upload, data, length` : [...(names.length > 1 ? [`header.op - ${definition.operations}::${names[0]}`] : []), ...extra.map(field => `packet.${field.name}`)].join(", ")});`,
                "                return;", "            }"];
            cases.push(...body);
        }
        ts.push(`/** 共通交換へ渡す要求。番号・世代は呼出元が採番し、確認済み応答は既存のaccept関数を使う。 */`,
            `export interface ${service.name}Request {`, "    bytes: Uint8Array;", `    expected: Parameters<typeof accept${response}>[1];`, "}");
        const docs = ["            /**", "             * @brief loop()で所有者の受付を確認し、要求を機能本体へ渡す。",
            `             * @param data ${header.byteLength}バイト以上の検査済みコピー。`, "             * @param length コピーの有効長。",
            "             * @param owner その要求を処理する所有者。", "             */"];
        cppHeader.push(`class ${definition.owner};`, "namespace uroa {", "    namespace wire {", "        /**",
            "         * @brief service/rpcの形式検査と型付き振分け。所有者の状態・キューは保持しない。", "         */",
            `        struct ${service.name}Server {`, ...docs, `            static void dispatch(const uint8_t *data, size_t length, ${definition.owner} &owner);`,
            "        };", "    }", "}");
        const resultCode = root.lookupType(`uroa.wire.${response}`).options["(uroa.result_enum)"];
        cpp.push(`#include "${definition.owner_include}"`, "namespace uroa {", "    namespace wire {",
            "        /**", `         * @copydoc ${service.name}Server::dispatch`, "         */",
            `        void ${service.name}Server::dispatch(const uint8_t *data, size_t length, ${definition.owner} &owner) {`,
            `            if (data == nullptr || length < ${definition.header}Layout::ByteLength) {`, "                return;", "            }",
            `            const auto header = read${definition.header}(data);`, "            if (!owner.begin(header)) {", "                return;", "            }",
            `            if (header.version != ${definition.header}Layout::versionDefault) {`, `                owner.reply(${resultCode}::Format);`, "                return;", "            }",
            "            switch (header.op) {", ...cases.map(line => `    ${line}`), "                default:", `                    owner.reply(${resultCode}::Format);`,
            "                    return;", "            }", "        }", "    }", "}");
    }
    return { ts: "\n" + ts.join("\n") + "\n", serverHeader: cppHeader.concat("").join("\n"), serverCpp: cpp.concat("").join("\n") };
}
