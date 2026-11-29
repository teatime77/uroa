/**
 * 固定ヘッダー・値レコードを.protoの宣言順から生成する。
 * 部分領域への読み書きと固定bytesの借用を扱い、状態・所有権・転送の手順を持たない。
 * C++は未整列アクセス・動的確保を使わず、呼出元が検査した領域だけを読む。
 * ts_codec/cpp_codecで必要な方向だけを出力し、encode専用TSの中間writerは非公開とする。
 */
import { generateRecords } from "./records-generator.mjs";
import { codecDirections } from "./codec-directions.mjs";
import { generateUploads } from "./upload-generator.mjs";
import { generateWireCommands } from "./wire-commands-generator.mjs";
export function generateWire(root) {
    const option = (item, name, fallback) => item.options?.[`(uroa.${name})`] ?? fallback;
    const types = [root.lookup("uroa.wire"), root.lookup("uroa.device")].flatMap(space => space.nestedArray)
        .filter(type => option(type, "extended_codec", false));
    const layouts = {};
    const modes = Object.fromEntries(types.map(type => [type.name, {
        ts: codecDirections(type, "ts"), cpp: codecDirections(type, "cpp"),
    }]));
    for (const type of types) {
        let offset = 0;
        const fields = type.fieldsArray.map(field => {
            const bytes = field.type === "bytes";
            const length = bytes ? option(field, "fixed_length") : option(field, "bits", 32) / 8;
            if (field.repeated || !Number.isInteger(length) || length <= 0
                || (!bytes && (!["uint32", "sint32"].includes(field.type) || ![1, 2, 4].includes(length)))) {
                throw new Error(`未対応のwireフィールド: ${field.fullName}`);
            }
            const result = { name: field.name, offset, length, bytes, signed: field.type === "sint32" };
            offset += length;
            return result;
        });
        layouts[type.name] = { byteLength: offset, offset: Object.fromEntries(fields.map(field => [field.name, field.offset])), fields };
    }
    const header = "/** wire.proto/device.protoから自動生成。手動編集せずgenerate.mjsを実行する。 */";
    const defaults = Object.fromEntries(types.map(type => [type.name, Object.fromEntries(type.fieldsArray
        .filter(field => option(field, "wire_default", option(field, "fixed_value")) !== undefined)
        .map(field => [field.name, option(field, "wire_default", option(field, "fixed_value"))]))]));
    const bounds = Object.fromEntries(types.map(type => [type.name, Object.fromEntries(type.fieldsArray
        .map(field => [field.name, Object.fromEntries(["min_value", "max_value", "sentinel"].filter(name => option(field, name) !== undefined).map(name => [name, option(field, name)]))]))]));
    const uuidType = root.lookupEnum("uroa.wire.GattUuid");
    const uuids = Object.fromEntries(Object.keys(uuidType.values).map(name => [name.toLowerCase().replace(/_([a-z])/g, (_, char) => char.toUpperCase()), option({ options: uuidType.valuesOptions?.[name] }, "json_name")]));
    const values = {};
    const messages = {};
    const limits = {};
    for (const type of root.lookup("uroa.wire").nestedArray) {
        if (type.values && type !== uuidType) {
            const prefix = `${type.name}_`;
            if (Object.entries(type.values).some(([name, value]) => !name.startsWith(prefix) || value < 0 || value > 255)) {
                throw new Error(`wire列挙の名前・幅が不正: ${type.name}`);
            }
            values[type.name] = Object.fromEntries(Object.entries(type.values).map(([name, value]) => [name.slice(prefix.length), value]));
            const labels = Object.fromEntries(Object.entries(type.values).flatMap(([name, value]) => {
                const label = option({ options: type.valuesOptions?.[name] }, "result_message");
                return label === undefined ? [] : [[value, label]];
            }));
            if (Object.keys(labels).length) {
                messages[type.name] = labels;
            }
        }
        if (type.fieldsArray) {
            const fields = type.fieldsArray.filter(field => option(field, "max_length") !== undefined);
            if (fields.length) {
                limits[type.name] = Object.fromEntries(fields.map(field => [field.name, option(field, "max_length")]));
            }
        }
    }
    const ts = [header, 'import { RpcCode, RpcError } from "./rpc-client";',
        "/** byteOffsetを持つビューも扱う。読み出したbytesは元バッファーを借用する。 */",
        `export const wireLayouts = ${JSON.stringify(Object.fromEntries(Object.entries(layouts).filter(([name]) => modes[name].ts.size).map(([name, value]) => [name, { byteLength: value.byteLength, offset: value.offset }])), null, 4)} as const;`,
        `export const wireDefaults = ${JSON.stringify(Object.fromEntries(Object.entries(defaults).filter(([, value]) => Object.keys(value).length)), null, 4)} as const;`,
        `export const wireBounds = ${JSON.stringify(Object.fromEntries(Object.entries(bounds).map(([name, value]) => [name, Object.fromEntries(Object.entries(value).filter(([, rules]) => Object.keys(rules).length))]).filter(([, value]) => Object.keys(value).length)), null, 4)} as const;`,
        `export const gattUuids = ${JSON.stringify(uuids, null, 4)} as const;`,
        `export const wireValues = ${JSON.stringify(values, null, 4)} as const;`,
        `export const wireMessages: Readonly<Record<string, Readonly<Record<number, string>>>> = ${JSON.stringify(messages, null, 4)};`,
        `export const wireLimits = ${JSON.stringify(limits, null, 4)} as const;`,
        `/** 値の意味・タグ別制約は所有者が検査する。生ビットの解釈だけを共通化する。 */
export function wireInt32(bits: number): number {
    return bits | 0;
}
export function wireFloat32(bits: number): number {
    const view = new DataView(new ArrayBuffer(4));
    view.setUint32(0, bits, true);
    return view.getFloat32(0, true);
}
/** 生成したフィールドだけを読み書きする。可変長本体は呼出元が保持・検証する。 */
function region(view: DataView, offset: number, length: number): void {
    if (!Number.isInteger(offset) || offset < 0 || offset + length > view.byteLength) {
        throw new RpcError(RpcCode.InvalidArgument, "wire領域の長さが不正です。");
    }
}`,
        ...Object.entries(layouts).filter(([name]) => modes[name].ts.size).flatMap(([name, layout]) => [
            ...(modes[name].ts.size ? [`export interface Wire${name} {\n${layout.fields.map(field => `    ${field.name}: ${field.bytes ? "Uint8Array" : "number"};`).join("\n")}\n}`] : []),
            ...(modes[name].ts.has("decode") ? [`/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function read${name}(view: DataView, offset = 0): Wire${name} {
    region(view, offset, ${layout.byteLength});
    return {
${layout.fields.map(field => `        ${field.name}: ${field.bytes
        ? `new Uint8Array(view.buffer, view.byteOffset + offset + ${field.offset}, ${field.length})`
        : `view.get${field.signed ? "Int" : "Uint"}${field.length * 8}(offset + ${field.offset}${field.length > 1 ? ", true" : ""})`},`).join("\n")}
    };
}`] : []),
            ...(modes[name].ts.has("write") || modes[name].ts.has("encode") ? [`/** 必要な整数幅を検査して既存領域へ書く。 */
${modes[name].ts.has("write") ? "export " : ""}function write${name}(view: DataView, offset: number, packet: Wire${name}): void {
    region(view, offset, ${layout.byteLength});
${layout.fields.flatMap(field => field.bytes ? [
    `    if (packet.${field.name}.byteLength !== ${field.length}) {`,
    `        throw new RpcError(RpcCode.InvalidArgument, "${name}.${field.name}の長さが不正です。");`, "    }",
    `    new Uint8Array(view.buffer, view.byteOffset + offset + ${field.offset}, ${field.length}).set(packet.${field.name});`]
    : [`    if (!Number.isInteger(packet.${field.name}) || packet.${field.name} < ${field.signed ? -(2 ** (field.length * 8 - 1)) : 0} || packet.${field.name} > ${2 ** (field.length * 8 - (field.signed ? 1 : 0)) - 1}) {`,
        `        throw new RpcError(RpcCode.InvalidArgument, "${name}.${field.name}が整数幅の範囲外です。");`, "    }",
        `    view.set${field.signed ? "Int" : "Uint"}${field.length * 8}(offset + ${field.offset}, packet.${field.name}${field.length > 1 ? ", true" : ""});`]).join("\n")}
}`] : []),
            ...(modes[name].ts.has("encode") ? [`/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encode${name}(packet: Wire${name}, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(${layout.byteLength} + (tail?.byteLength ?? 0));
    write${name}(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, ${layout.byteLength});
    }
    return bytes;
}`] : [])]), ""].join("\n\n");
    const cppHeader = ["/**", " * @file uroa_wire.generated.h", " * @brief .protoの部分領域codec。手動編集しない。", " */", "#pragma once", "#include <stddef.h>", "#include <stdint.h>",
        "namespace uroa {", "    namespace wire {", "        namespace GattUuidValues {",
        ...Object.entries(uuids).map(([name, value]) => `            constexpr char ${name}[] = ${JSON.stringify(value)}; ///< 既存GATT UUID。`), "        }",
        ...Object.entries(values).flatMap(([name, entries]) => [
            `        namespace ${name} {`, "            /**", "             * @brief 既存通信の番号。生バイトの値はcodecが保持し、意味は所有者が検査する。", "             */", "            enum Value : uint8_t {",
            ...Object.entries(entries).map(([label, value]) => `                ${label} = ${value},`), "            };", "        }",
        ]),
        ...Object.entries(limits).flatMap(([name, fields]) => [`        namespace ${name}Limits {`,
            ...Object.entries(fields).map(([field, value]) => `            constexpr size_t ${field[0].toUpperCase() + field.slice(1)} = ${value}; ///< .protoの最大長・件数。`), "        }"]),
        ...Object.entries(layouts).filter(([name]) => modes[name].cpp.size).flatMap(([name, layout]) => [
            "        /**", `         * @brief ${name}の既存wire配置。`, "         */", `        struct ${name}Layout {`,
            `            static constexpr size_t ByteLength = ${layout.byteLength}; ///< 固定領域の長さ。`,
            ...layout.fields.flatMap(field => [`            static constexpr size_t ${field.name} = ${field.offset}; ///< フィールド位置。`,
                ...(defaults[name][field.name] === undefined ? [] : [`            static constexpr uint32_t ${field.name}Default = ${defaults[name][field.name]}; ///< 宣言した既定値。`]),
                ...Object.entries(bounds[name][field.name]).map(([rule, value]) => `            static constexpr uint32_t ${field.name}${rule === "min_value" ? "Min" : rule === "max_value" ? "Max" : "Sentinel"} = ${value}; ///< 宣言した範囲・予約値。`)]), "        };",
            ...(modes[name].cpp.size ? ["        /**", "         * @brief 復号値。bytesは受信バッファーを借用し、直接構造体を送らない。", "         */", `        struct ${name} {`,
                ...layout.fields.map(field => `            ${field.bytes ? "const uint8_t *" : `${field.signed ? "int" : "uint"}${field.length * 8}_t `}${field.name}; ///< wire上の値。`), "        };"] : []),
            ...(modes[name].cpp.has("decode") ? ["        /**", "         * @brief 検査済み領域を復号する。", `         * @param data ${layout.byteLength}バイト以上の領域。`, "         * @return bytesはdataと同じ寿命の借用。", "         */",
                `        ${name} read${name}(const uint8_t *data);`] : []),
            ...(modes[name].cpp.has("encode") ? ["        /**", "         * @brief 固定長の値を書き込む。", `         * @param out ${layout.byteLength}バイト以上の出力領域。`, "         * @param packet 幅とbytesの寿命を保証した値。", "         */",
                `        void write${name}(uint8_t *out, const ${name} &packet);`] : []), ""]), "    }", "}", ""].join("\n");
    const cpp = ["/**", " * @file uroa_wire.generated.cpp", " * @brief .protoの宣言順・little endianの部分領域codec。手動編集しない。", " */",
        '#include "uroa_wire.generated.h"', "#include <string.h>", "namespace uroa {", "    namespace wire {",
        ...Object.entries(layouts).flatMap(([name, layout]) => [
            ...(modes[name].cpp.has("decode") ? ["        /**", "         * @brief 検査済み固定領域を復号する。", "         * @param data 入力領域。", "         * @return 値と借用bytes。", "         */",
            `        ${name} read${name}(const uint8_t *data) {`, `            ${name} packet{};`,
            ...layout.fields.flatMap(field => {
                if (field.bytes) {
                    return [`            packet.${field.name} = data + ${field.offset};`];
                }
                const expression = Array.from({ length: field.length }, (_, index) =>
                    `(static_cast<uint32_t>(data[${field.offset + index}])${index ? ` << ${8 * index}` : ""})`).join(" | ");
                return [`            const uint32_t ${field.name}Value = ${expression};`,
                    `            packet.${field.name} = ${field.signed ? `static_cast<int${field.length * 8}_t>(${field.name}Value >= ${2 ** (field.length * 8 - 1)}u ? static_cast<int64_t>(${field.name}Value) - ${2 ** (field.length * 8)}LL : ${field.name}Value)` : `static_cast<uint${field.length * 8}_t>(${field.name}Value)`};`];
            }), "            return packet;", "        }"] : []),
            ...(modes[name].cpp.has("encode") ? ["        /**", "         * @brief 固定領域を書く。", "         * @param out 出力領域。", "         * @param packet 検証済みの値。", "         */",
            `        void write${name}(uint8_t *out, const ${name} &packet) {`,
            ...layout.fields.flatMap(field => field.bytes ? [`            memcpy(out + ${field.offset}, packet.${field.name}, ${field.length});`]
                : [`            const uint32_t ${field.name}Value = static_cast<uint32_t>(packet.${field.name});`,
                    ...Array.from({ length: field.length }, (_, index) => `            out[${field.offset + index}] = static_cast<uint8_t>(${field.name}Value${index ? ` >> ${8 * index}` : ""});`)]),
            "        }"] : []), ""]), "    }", "}", ""].join("\n");
    const records = generateRecords(root, layouts, types);
    const uploads = generateUploads(types, layouts, values);
    const replies = generateReplies(types, layouts, defaults, option, values);
    const commands = generateWireCommands(root, layouts, defaults, modes, values, uploads.bindings);
    return { ts: ts + records.ts + uploads.ts + replies.ts + commands.ts,
        cppHeader: cppHeader + records.cppH + uploads.cppHeader + replies.cppHeader, cpp: cpp + records.cpp + replies.cpp,
        serverHeader: commands.serverHeader, serverCpp: commands.serverCpp };
}

/** 宣言した対応キー・完了条件から照合を生成し、返信の定数を機能側へ重複記述しない。 */
function generateReplies(types, layouts, defaults, option, values) {
    const ts = [];
    const cppHeader = ["namespace uroa {", "    namespace wire {"];
    const cpp = ["namespace uroa {", "    namespace wire {"];
    for (const type of types) {
        const spec = type.parsedOptions?.find(entry => entry["(uroa.reply)"])?.["(uroa.reply)"];
        if (!spec) {
            continue;
        }
        const name = type.name;
        const layout = layouts[name];
        const list = key => spec[key] === undefined ? [] : Array.isArray(spec[key]) ? spec[key] : [spec[key]];
        const resultEnum = option(type, "result_enum");
        const resultField = spec.result_field ?? "code";
        if (!values[resultEnum] || values[resultEnum].Ok !== 0 || ["correlate", "wait", "confirm", "nonzero"].some(key =>
            list(key).some(field => !layout.fields.some(item => item.name === field && !item.bytes)))
            || [resultField, ...(spec.empty_field ? [spec.empty_field] : [])].some(field => !layout.fields.some(item => item.name === field && !item.bytes))) {
            throw new Error(`replyのフィールドまたは結果enumが不正: ${name}`);
        }
        const pick = fields => `Pick<Wire${name}, ${fields.map(field => JSON.stringify(field)).join(" | ")}>`;
        const different = (fields, optional = false) => fields.map(field => `${optional ? `expected.${field} !== undefined && ` : ""}result.${field} !== expected.${field}`).join(" || ");
        const constraints = type.fieldsArray.flatMap(field => {
            const fixed = option(field, "fixed_value");
            const max = option(field, "max_value");
            return [...(fixed === undefined ? [] : [`result.${field.name} !== ${fixed}`]), ...(max === undefined ? [] : [`result.${field.name} > ${max}`])];
        });
        const invalid = [`result.version !== ${defaults[name].version}`, ...(!spec.empty_field ? constraints
            : constraints.length ? [`(result.${spec.empty_field} !== 0 && (${constraints.join(" || ")}))`] : [])];
        ts.push("/** 宣言した形式・対応・結果を照合する。空Event・処理途中・待機対象以外は宣言に従う。 */",
            `export function accept${name}(view: DataView, expected: ${pick([...list("correlate"), ...list("wait")])}${list("confirm").length ? ` & Partial<${pick(list("confirm"))}>` : ""}): Wire${name} | undefined {`,
            `    if (view.byteLength !== ${layout.byteLength}) {`, '        throw new Error("通信結果の長さが不正です。");', "    }",
            `    const result = read${name}(view);`, `    if (${invalid.join(" || ")}) {`, '        throw new Error("通信結果の形式が不正です。");', "    }",
            `    if (${different(list("correlate"))}) {`, spec.reject_mismatch ? '        throw new Error("通信の接続または実行世代が変わりました。");' : "        return undefined;", "    }",
            ...(spec.empty_field ? [`    if (result.${spec.empty_field} === 0) {`, "        return undefined;", "    }"] : []),
            `    if (result.${resultField} !== 0) {`, `        throw new Error(\`通信結果: \${wireMessages.${resultEnum}[result.${resultField}] ?? \`code=\${result.${resultField}}\`}\`);`, "    }",
            ...(list("wait").length ? [`    if (${different(list("wait"))}) {`, "        return undefined;", "    }"] : []),
            ...(list("confirm").length || list("nonzero").length ? [`    if (${[different(list("confirm"), true), ...list("nonzero").map(field => `result.${field} === 0`)].filter(Boolean).join(" || ")}) {`, '        throw new Error("通信結果の確定値が一致しません。");', "    }"] : []),
            "    return result;", "}");
        const inputs = layout.fields.filter(field => defaults[name][field.name] === undefined);
        const args = inputs.map(field => `${field.signed ? "int" : "uint"}${field.length * 8}_t ${field.name}`);
        const signature = `${name} make${name}(${args.join(", ")})`;
        const docs = ["        /**", `         * @brief ${name}の返信を作る。版・予約領域は生成定義で埋め、未開始の値は省略時0。`,
            ...inputs.map(field => `         * @param ${field.name} 機能側が確定した値。`), "         * @return 符号化する返信。", "         */"];
        cppHeader.push(...docs, `        ${name} make${name}(${args.map(arg => `${arg} = 0`).join(", ")});`);
        cpp.push(...docs, `        ${signature} {`, `            return {${layout.fields.map(field => defaults[name][field.name] ?? field.name).join(", ")}};`, "        }");
    }
    return { ts: "\n" + ts.join("\n") + "\n", cppHeader: cppHeader.concat("    }", "}", "").join("\n"),
        cpp: cpp.concat("    }", "}", "").join("\n") };
}
