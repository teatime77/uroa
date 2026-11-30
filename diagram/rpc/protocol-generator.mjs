/**
 * protocol.protoから両端で同じ型・固定長codec・フレーム振分け・channel表を生成する。
 * protobufjsは生成時だけ使用する。実行時のフィールド探索・機能ハンドラーは生成しない。
 * 旧生成器とは別のRootを使い、移行までprotocol-legacyの成果物を変えない。
 */
import { createRequire } from "node:module";
import { resolve } from "node:path";
import protobuf from "protobufjs";
import { generateRpcRouting } from "./rpc-routing-generator.mjs";
import { generateTransferPlans } from "./transfer-plan-generator.mjs";

/** 単純な独自オプションを読む。 */
function option(item, name, fallback) {
    return item.options?.[`(uroa.${name})`] ?? fallback;
}

/** aggregateはprotobufjsの構文解析結果から読み、独自の.protoパーサーを作らない。 */
function aggregate(item, name) {
    return (item.parsedOptions ?? []).find(value => Object.hasOwn(value, `(uroa.${name})`))?.[`(uroa.${name})`];
}

/** 未対応の定義を黙って生成しない。 */
function requireCondition(condition, detail) {
    if (!condition) {
        throw new Error(`Protocol: ${detail}`);
    }
}

/** enum・識別子の先頭だけを大文字にする。 */
function pascal(name) {
    return name[0].toUpperCase() + name.slice(1);
}

/** 単一指定と繰返し指定を同じ配列として扱う。 */
function list(value) {
    return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

/** 出力を4スペースで1段下げる。 */
function indent(text) {
    return text.split("\n").map(line => line === "" ? "" : `    ${line}`).join("\n");
}

/** Doxygenの各タグを独立行に置く。生成関数も公開契約の説明を持つ。 */
function doc(brief, params = [], result) {
    return ["/**", ` * @brief ${brief}`, ...params.map(([name, text]) => ` * @param ${name} ${text}`),
        ...(result ? [` * @return ${result}`] : []), " */"].join("\n");
}

/** 完成形Protocolの成果物を返す。書込みと--checkは呼出し側がまとめて行う。 */
export function generateProtocol(directory, esp32) {
    const root = new protobuf.Root();
    const originalResolve = root.resolvePath;
    const require = createRequire(import.meta.url);
    root.resolvePath = (origin, target) => target.startsWith("google/protobuf/")
        ? require.resolve(`protobufjs/${target}`) : originalResolve(origin, target);
    root.loadSync(resolve(directory, "protocol.proto"), { alternateCommentMode: true }).resolveAll();
    const schema = root.lookup("uroa.protocol");
    const wrappers = ["Request", "Result", "Notification", "Transfer", "Value"].map(name => {
        const type = schema.lookupType(`Protocol${name}`);
        return { name: type.name, suffix: name, fields: type.fieldsArray.map(field => ({
            name: field.name, kind: pascal(field.name), id: field.id, type: field.resolvedType,
            frame: aggregate(field, "protocol.frame"),
        })) };
    });
    const channelEnum = schema.lookupEnum("Channel");
    const uuidEnum = root.lookupEnum("uroa.wire.GattUuid");
    const http = root.lookupService("uroa.network.Http");
    const channels = Object.entries(channelEnum.values).filter(([, id]) => id !== 0).map(([name, id]) => {
        const prefix = "(uroa.protocol.channel).";
        const spec = Object.fromEntries(Object.entries(channelEnum.valuesOptions[name] ?? {})
            .filter(([key]) => key.startsWith(prefix)).map(([key, value]) => [key.slice(prefix.length), value]));
        const route = spec.route ? aggregate(http.methods[spec.route], "route") : {};
        requireCondition(route !== undefined, `channel ${name} の経路がない`);
        const uuid = uuidEnum.valuesOptions?.[spec.uuid]?.["(uroa.json_name)"] ?? spec.uuid;
        requireCondition(typeof uuid === "string" && /^[0-9a-f-]{36}$/.test(uuid), `UUID ${name}`);
        requireCondition(Number.isInteger(spec.maximum ?? route.max_bytes) && (spec.maximum ?? route.max_bytes) > 0,
            `最大長 ${name}`);
        return { name: name.slice("Channel_".length), id, maximum: spec.maximum ?? route.max_bytes,
            requiresControl: !spec.provision, bleUuid: uuid, readable: !!spec.readable,
            writable: !!spec.writable, notifiable: !!spec.notifiable, httpPath: spec.path ?? route.path ?? "",
            httpMethod: spec.verb ?? route.verb ?? "GET", socketOperation: spec.socket ?? route.op ?? "",
            pollMs: spec.poll_ms ?? 0, latest: !!spec.latest };
    });
    const recordSets = new Map();
    const types = new Map();
    const enumTypes = new Map();
    /** 固定領域だけを収集し、複合・可変フィールドの取りこぼしを拒否する。 */
    function addType(type) {
        if (types.has(type.name)) {
            requireCondition(types.get(type.name).type === type, `同名の型 ${type.name}`);
            return types.get(type.name);
        }
        let size = 0;
        const fields = type.fieldsArray.map(field => {
            requireCondition(!field.repeated && !field.map && !(field.resolvedType instanceof protobuf.Type), `固定領域 ${field.fullName}`);
            requireCondition(["uint32", "sint32", "float"].includes(field.type) || field.resolvedType instanceof protobuf.Enum,
                `未対応の型 ${field.fullName}: ${field.type}`);
            const bits = option(field, "bits", 32);
            requireCondition([8, 16, 32].includes(bits) && (field.type !== "float" || bits === 32), `幅 ${field.fullName}`);
            if (field.resolvedType instanceof protobuf.Enum) {
                enumTypes.set(field.resolvedType.name, field.resolvedType);
            }
            const fixed = option(field, "fixed_value", ["version", "signature", "reserved", "extra"].includes(field.name)
                ? option(field, "wire_default", undefined) : undefined);
            const entry = { name: field.name, bits, offset: size, width: bits / 8, fixed,
                signed: field.type === "sint32", floating: field.type === "float", enum: field.resolvedType,
                min: option(field, "min_value", undefined), max: option(field, "max_value", undefined),
                sentinel: option(field, "sentinel", undefined), comment: field.comment?.split("\n")[0] ?? field.name };
            size += entry.width;
            return entry;
        });
        const layout = { type, name: type.name, fields, size };
        types.set(type.name, layout);
        return layout;
    }
    for (const wrapper of wrappers) {
        for (const field of wrapper.fields) {
            requireCondition(field.frame, `frame未指定 ${wrapper.name}.${field.name}`);
            field.layout = addType(field.type);
            field.operations = list(field.frame.operations);
            field.channel = channels.find(value => value.name === field.frame.channel);
            requireCondition(wrapper.suffix === "Value" || field.channel, `channel ${wrapper.name}.${field.name}`);
            if (field.frame.selector) {
                field.selector = field.layout.fields.find(value => value.name === field.frame.selector);
                requireCondition(field.selector && field.operations.length > 0, `selector ${field.name}`);
                requireCondition(field.selector.width === 1 && field.operations.every(value => Number.isInteger(value) && value >= 0 && value <= 255),
                    `selectorは1バイト ${field.name}`);
            }
            if (field.frame.records) {
                const set = aggregate(root.lookupType(`uroa.wire.${field.frame.records}`), "record_set");
                requireCondition(set, `record_set ${field.name}`);
                const variants = list(set.variants).map(variant => {
                    const type = root.lookup(`uroa.wire.${variant.type}`) ?? root.lookup(`uroa.device.${variant.type}`);
                    requireCondition(type instanceof protobuf.Type, `record ${variant.type}`);
                    return { tag: variant.tag, layout: addType(type) };
                });
                const record = { ...set, variants };
                recordSets.set(field.frame.records, record);
                field.records = record;
            }
            for (const key of ["position", "length", "elements"]) {
                if (field.frame[key]) {
                    requireCondition(field.layout.fields.some(value => value.name === field.frame[key]), `${field.name}.${key}`);
                }
            }
            requireCondition(!field.channel || field.layout.size + (field.records ? field.records.max_bytes - field.layout.size : field.frame.tail_max ?? 0) <= field.channel.maximum,
                `channelの最大長を超える ${field.name}`);
        }
    }
    for (const name of ["RegistryHeader4", "RegistryRecord4", "RegistryArgument4"]) {
        addType(schema.lookupType(name));
    }
    for (const name of ["BundleHeader", "SnapshotHeader", "SnapshotValue", "StringHeader", "Word32", "Pc"]) {
        addType(root.lookupType(`uroa.wire.${name}`));
    }
    for (const type of schema.nestedArray.filter(value => value instanceof protobuf.Enum)) {
        enumTypes.set(type.name, type);
    }
    // Execute等で呼出し側が選ぶ操作と既存結果番号も、同じ.protoから参照できるようにする。
    for (const namespace of ["uroa.device", "uroa.wire"]) {
        for (const type of root.lookup(namespace).nestedArray.filter(value => value instanceof protobuf.Enum)) {
            if (!type.name.startsWith("Remote") && type.name !== "GattUuid") {
                enumTypes.set(type.name, type);
            }
        }
    }
    const layouts = [...types.values()];
    const enums = [...enumTypes.values()];
    const enumName = type => type.name === "Channel" ? "ProtocolChannelId" : type.name;
    const enumEntries = type => Object.entries(type.values).map(([name, value]) =>
        [name.startsWith(`${type.name}_`) ? name.slice(type.name.length + 1) : name, value]);
    const limits = schema.lookupType("Limits").fieldsArray.map(field => [field.name, option(field, "fixed_value")]);
    const bannerTs = "/** protocol.protoと参照先から自動生成。編集は生成元で行う。 */\n";
    const bannerCpp = name => `${doc("protocol.protoと参照先から自動生成。編集は生成元で行う。") .replace(" * @brief", ` * @file ${name}
 * @brief`)}
`;
    let tsConstants = bannerTs + enums.map(type => `export enum ${enumName(type)} {
${enumEntries(type).map(([name, value]) => `    ${name} = ${value},`).join("\n")}
}`).join("\n\n") +
        `

/** 結果待ち・転送無進捗の共通期限と容量。 */
export const rpcLimits = {
${limits.map(([name, value]) => `    ${name}: ${value},`).join("\n")}
} as const;
`;
    let cppConstants = bannerCpp("protocol_constants.generated.h") + "#pragma once\n#include <stdint.h>\n\nnamespace uroa {\n" +
        indent(enums.map(type => `${doc(`${type.name}の番号。`)}
enum class ${enumName(type)} : ${Math.max(...Object.values(type.values)) <= 255 ? "uint8_t" : "uint32_t"} {
${enumEntries(type).map(([name, value]) => `    ${name} = ${value}, ///< ${name}。`).join("\n")}
};`).join("\n\n") +
        `

${doc("共通の期限と容量。型別・経路別に期限を増やさない。" )}
struct RpcLimits {
${limits.map(([name, value]) => `    static constexpr uint32_t ${pascal(name)} = ${value}; ///< ${name}。`).join("\n")}
};`) + "\n}\n";
    const serviceUuid = uuidEnum.valuesOptions.SERVICE["(uroa.json_name)"];
    tsConstants += `\n/** 生成したGATTサービスと窓口の上限。 */\nexport const protocolServiceUuid = ${JSON.stringify(serviceUuid)};\nexport const channelMaximum = ${JSON.stringify(Object.fromEntries(channels.map(channel => [channel.name, channel.maximum])))} as const;\n`;
    cppConstants = cppConstants.slice(0, cppConstants.lastIndexOf("}")) + indent(`${doc("生成したGATTサービスのUUID。")}
constexpr char ProtocolServiceUuid[] = ${JSON.stringify(serviceUuid)};

${doc("生成窓口の最大長と配列の上限。")}
struct ProtocolChannelLimits {
${channels.map(channel => `    static constexpr uint32_t ${channel.name} = ${channel.maximum}; ///< ${channel.name}の最大バイト数。`).join("\n")}
    static constexpr uint16_t Count = ${Math.max(...channels.map(channel => channel.id)) + 1}; ///< 0を含む配列の要素数。
    static constexpr uint32_t MaximumFrame = ${Math.max(...channels.map(channel => channel.maximum))}; ///< 全窓口の最大フレーム。
    static constexpr uint32_t EventMaximum = ${Math.max(...channels.filter(channel => channel.httpPath === "/events").map(channel => channel.maximum))}; ///< イベントフレームの最大長。
};`) + "\n}\n";
    const tsType = field => field.enum ? enumName(field.enum) : "number";
    const cppType = field => field.enum ? enumName(field.enum) : field.floating ? "float" : `${field.signed ? "int" : "uint"}${field.bits}_t`;
    /** kindから決まる値・共通position・本体長を呼出し元へ重複指定させない。 */
    function frameType(field) {
        const automatic = [...new Set([...(field.operations.length === 1 ? [field.selector.name] : []),
            field.frame.position, field.frame.length, field.frame.elements].filter(Boolean))];
        if (automatic.length === 0) {
            return field.layout.name;
        }
        const keys = automatic.map(name => JSON.stringify(name)).join(" | ");
        return `Omit<${field.layout.name}, ${keys}> & Partial<Pick<${field.layout.name}, ${keys}>>`;
    }
    let tsModels = [bannerTs, 'import type { RpcByteView } from "./protocol-types";',
        `import type { ${enums.map(enumName).join(", ")} } from "./protocol-constants.generated";`, "",
        ...layouts.map(layout => `/** ${layout.name}の固定領域。wire長は${layout.size}バイト。 */
export interface ${layout.name} {
${layout.fields.map(field => `    /** ${field.comment}。offset=${field.offset}、${field.width}バイト。 */
    ${field.name}${field.fixed !== undefined ? "?" : ""}: ${tsType(field)};`).join("\n")}
}

/** ${layout.name}のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const ${layout.name}Layout = {
    ByteLength: ${layout.size},
${layout.fields.map(field => `    ${field.name}: ${field.offset},`).join("\n")}
} as const;`),
        ...wrappers.map(wrapper => `/** ローカルの種類。wireへ追加しない。 */
export enum ${wrapper.name}Kind {
    Unspecified = 0,
${wrapper.fields.map(field => `    ${field.kind} = ${field.id},`).join("\n")}
}

/** kindで選んだ固定領域と借用本体。失敗時は変更されない。 */
export interface ${wrapper.name} {
    kind: ${wrapper.name}Kind;
    data: {
${wrapper.fields.map(field => `        ${field.name}?: ${frameType(field)};`).join("\n")}
    };
    body: RpcByteView;${wrapper.suffix === "Transfer" ? "\n    /** 全長・位置のバイト単位の値。 */\n    position: number;" : ""}
}`), ""].join("\n\n");
    let cppModels = bannerCpp("protocol_messages.generated.h") + '#pragma once\n#include "protocol_types.h"\n\nnamespace uroa {\n' +
        indent([...layouts.map(layout => `${doc(`${layout.name}の固定領域。wire長${layout.size}バイト。sizeofで通信しない。`)}
struct ${layout.name} {
${layout.fields.length ? layout.fields.map(field => `    ${cppType(field)} ${field.name}; ///< offset=${field.offset}、${field.width}バイト。${field.comment}。`).join("\n") : "    uint8_t unused; ///< wireには出力しない。"}
};

${doc(`${layout.name}のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。`)}
struct ${layout.name}Layout {
    static constexpr size_t ByteLength = ${layout.size}; ///< パディングを含まない通信長。
${layout.fields.map(field => `    static constexpr size_t ${field.name} = ${field.offset}; ///< フィールドのバイト位置。`).join("\n")}
};`),
            ...wrappers.map(wrapper => `${doc("ローカルの種類。wireへ追加しない。" )}
enum class ${wrapper.name}Kind : uint8_t {
    Unspecified = 0, ///< 未設定。
${wrapper.fields.map(field => `    ${field.kind} = ${field.id}, ///< ${field.name}。`).join("\n")}
};

${doc("固定領域のunionと借用本体。kindが有効なメンバーを決める。" )}
struct ${wrapper.name} {
    ${wrapper.name}Kind kind = ${wrapper.name}Kind::Unspecified; ///< 有効な種類。
    ${doc("固定領域。PODなので追加の動的領域を持たない。" ).split("\n").join("\n    ")}
    union Data {
${wrapper.fields.map(field => `        ${field.layout.name} ${field.name}; ///< ${field.name}の固定領域。`).join("\n")}
    } data = {}; ///< kindが選ぶメンバー。
    RpcByteView body; ///< 入力または呼出し元の本体を借用。${wrapper.suffix === "Transfer" ? "\n    uint32_t position = 0; ///< 全長・位置のバイト単位の値。" : ""}
};`)].join("\n\n")) + "\n}\n";

    /** 型の範囲・固定値・列挙・教材の値域から検査式を作る。 */
    function validFields(layout, cpp) {
        return layout.fields.flatMap(field => {
            const access = `value.${field.name}${!cpp && field.fixed !== undefined ? "!" : ""}`;
            if (field.floating) {
                return [`${cpp ? "std::isfinite" : "Number.isFinite"}(${access})${cpp ? "" : ` && Math.abs(${access}) <= 3.4028234663852886e38`}`];
            }
            const raw = field.enum && cpp ? `static_cast<uint32_t>(${access})` : access;
            const checks = cpp ? [] : [`Number.isInteger(${raw})`, `${raw} >= ${field.signed ? -(2 ** (field.bits - 1)) : 0}`, `${raw} <= ${field.signed ? 2 ** (field.bits - 1) - 1 : 2 ** field.bits - 1}`];
            if (field.fixed !== undefined) {
                checks.push(`${raw} ==${cpp ? "" : "="} ${field.fixed}`);
            }
            if (field.enum) {
                checks.push(`(${Object.values(field.enum.values).map(value => `${raw} ==${cpp ? "" : "="} ${value}`).join(" || ")})`);
            }
            const bounds = [field.min === undefined ? undefined : `${raw} >= ${field.min}`, field.max === undefined ? undefined : `${raw} <= ${field.max}`].filter(Boolean);
            if (bounds.length) {
                checks.push(field.sentinel === undefined ? `(${bounds.join(" && ")})` : `(${raw} ==${cpp ? "" : "="} ${field.sentinel} || (${bounds.join(" && ")}))`);
            }
            return checks;
        }).join(" &&\n        ") || "true";
    }
    const ts = [bannerTs, 'import { RpcCode, ProtocolChannelId } from "./protocol-constants.generated";',
        'import type { ProtocolBuffer, ProtocolChannel, RpcByteView } from "./protocol-types";',
        'import * as m from "./protocol-messages.generated";',
        'import { validView, writable, dataView, validUtf8, finiteArray } from "./protocol-codec-support";', ""];
    const cppPreamble = [bannerCpp("protocol_codec.generated.cpp"), '#include "protocol_codec.generated.h"',
        '#include "protocol_codec_support.h"', "#include <cstring>", "#include <cmath>", ""].join("\n");
    const cpp = ["using namespace protocol_detail;"];
    const declarations = [];
    /** 固定領域codec。内部のread/writeは長さ確認済み、公開のdecode/encodeは原子的に更新する。 */
    for (const layout of layouts) {
        const name = layout.name;
        const fields = layout.fields;
        const method = field => field.floating ? "Float32" : `${field.signed ? "Int" : "Uint"}${field.bits}`;
        ts.push(`function read${name}(view: DataView): m.${name} {
    return {
${fields.map(field => `        ${field.name}: view.get${method(field)}(${field.offset}${field.width > 1 ? ", true" : ""}),`).join("\n")}
    };
}`);
        ts.push(`function valid${name}(value: m.${name}): boolean {
    return ${validFields(layout, false)};
}`);
        ts.push(`function write${name}(view: DataView, value: m.${name}): void {
${fields.map(field => `    view.set${method(field)}(${field.offset}, value.${field.name}${field.fixed !== undefined ? "!" : ""}${field.width > 1 ? ", true" : ""});`).join("\n")}
}`);
        cpp.push(`${doc(`${name}を長さ確認済みの領域から読む。`, [["data", "入力位置。"]], "固定領域の値。" )}
static ${name} read${name}(const uint8_t *data) {
    ${name} value = {};
${fields.map(field => `    value.${field.name} = ${field.enum ? `static_cast<${cppType(field)}>(` : ""}${field.floating ? `readFloat(data + ${field.offset})` : `read${field.signed ? "Signed" : "Unsigned"}(data + ${field.offset}, ${field.width})`}${field.enum ? ")" : ""};`).join("\n")}
${fields.length ? "" : "    (void)data;\n"}    return value;
}`);
        cpp.push(`${doc(`${name}の固定値・列挙・値域を検査する。`, [["value", "検査する値。"]], "有効ならtrue。" )}
static bool valid${name}(const ${name} &value) {
${validFields(layout, true) === "true" ? "    (void)value;\n" : ""}    return ${validFields(layout, true)};
}`);
        cpp.push(`${doc(`${name}を検査済みの最終領域へ書く。`, [["data", "書込み先。"], ["value", "固定領域。"]])}
static void write${name}(uint8_t *data, const ${name} &value) {
${fields.map(field => field.floating ? `    writeFloat(data + ${field.offset}, value.${field.name});` : `    writeUnsigned(data + ${field.offset}, ${field.width}, static_cast<uint32_t>(value.${field.name}));`).join("\n")}
${fields.length ? "" : "    (void)data;\n    (void)value;\n"}}`);
        const defaults = fields.filter(field => field.fixed !== undefined);
        const tsNormalize = defaults.map(field => `${field.name}: ${field.fixed}`).join(", ");
        const cppNormalize = defaults.map(field => `    value.${field.name} = ${field.fixed};`).join("\n");
        ts.push(`/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encode${name}(input: m.${name}, output: ProtocolBuffer): RpcCode {
    const value = { ...input${tsNormalize ? `, ${tsNormalize}` : ""} };
    if (!valid${name}(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, ${layout.size});
    if (code !== RpcCode.Ok) {
        return code;
    }
    write${name}(dataView({ data: output.data, length: ${layout.size} }), value);
    output.length = ${layout.size};
    return RpcCode.Ok;
}`);
        ts.push(`/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decode${name}(bytes: RpcByteView, output: m.${name}): RpcCode {
    if (!validView(bytes) || bytes.length !== ${layout.size}) {
        return RpcCode.InvalidArgument;
    }
    const value = read${name}(dataView(bytes));
    if (!valid${name}(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}`);
        declarations.push(`${doc("固定領域だけを符号化する。", [["input", "値。固定値は生成定義から設定する。"], ["output", "呼出し元の領域。"]], "変換結果。成功時だけlengthを更新する。" )}
RpcCode encode${name}(const ${name} &input, ProtocolBuffer &output);`, `${doc("固定領域だけを復号する。", [["bytes", "借用する入力。"], ["output", "成功時の出力。"]], "変換結果。失敗時は出力を変更しない。" )}
RpcCode decode${name}(RpcByteView bytes, ${name} &output);`);
        cpp.push(`RpcCode encode${name}(const ${name} &input, ProtocolBuffer &output) {
    ${name} value = input;
${cppNormalize}
    if (!valid${name}(value)) {
        return RpcCode::InvalidArgument;
    }
    const RpcCode code = writable(output, ${layout.size});
    if (code != RpcCode::Ok) {
        return code;
    }
    write${name}(output.data, value);
    output.length = ${layout.size};
    return RpcCode::Ok;
}`);
        cpp.push(`RpcCode decode${name}(RpcByteView bytes, ${name} &output) {
    if (!validView(bytes) || bytes.length != ${layout.size}) {
        return RpcCode::InvalidArgument;
    }
    const ${name} value = read${name}(bytes.data);
    if (!valid${name}(value)) {
        return RpcCode::InvalidArgument;
    }
    output = value;
    return RpcCode::Ok;
}`);
    }
    /** 種別付き列は全件を検査し、途中までの反映を防ぐ。領域の所有は移さない。 */
    for (const [name, set] of recordSets) {
        const cases = set.variants.map(variant => {
            const layout = variant.layout;
            const tagField = layout.fields.find(field => field.name === set.tag_field);
            requireCondition(tagField?.offset === 0 && tagField.width === 1, `レコード種別の位置 ${name}`);
            return [variant, layout];
        });
        ts.push(`function valid${name}(body: RpcByteView): boolean {
    const view = dataView(body);
    let offset = 0;
    let count = 0;
    while (offset < body.length) {
        if (++count > ${set.max_records}) {
            return false;
        }
        switch (view.getUint8(offset)) {
${cases.map(([variant, layout]) => `            case ${variant.tag}: {
                if (${layout.size} > body.length - offset || !valid${layout.name}(read${layout.name}(new DataView(view.buffer, view.byteOffset + offset, ${layout.size})))) {
                    return false;
                }
                offset += ${layout.size};
                break;
            }`).join("\n")}
            default:
                return false;
        }
    }
    return true;
}`);
        cpp.push(`${doc("種別付きレコード列の全件を検査する。", [["body", "長さ検査済みの借用本体。"]], "全件が有効ならtrue。" )}
static bool valid${name}(RpcByteView body) {
    size_t offset = 0;
    size_t count = 0;
    while (offset < body.length) {
        if (++count > ${set.max_records}) {
            return false;
        }
        switch (body.data[offset]) {
${cases.map(([variant, layout]) => `            case ${variant.tag}: {
                if (${layout.size} > body.length - offset || !valid${layout.name}(read${layout.name}(body.data + offset))) {
                    return false;
                }
                offset += ${layout.size};
                break;
            }`).join("\n")}
            default:
                return false;
        }
    }
    return true;
}`);
    }

    /** 本体・位置・要素数の条件を生成する。固定値は正規化済みのheaderを検査する。 */
    function frameConditions(field, cpp, encoding) {
        const frame = field.frame;
        const eq = cpp ? "==" : "===";
        const conditions = [`valid${field.layout.name}(header)`];
        const max = field.records ? field.records.max_bytes - field.layout.size : frame.tail_max ?? 0;
        if (frame.tail_min > 0) {
            conditions.push(`body.length >= ${frame.tail_min}`);
        }
        conditions.push(`body.length <= ${max}`);
        if (frame.unit > 1 && max > 0) {
            conditions.push(`body.length % ${frame.unit} ${eq} 0`);
        }
        if (field.selector) {
            const selector = cpp && field.selector.enum ? `static_cast<uint32_t>(header.${field.selector.name})` : `header.${field.selector.name}`;
            conditions.push(`(${field.operations.map(op => `${selector} ${eq} ${op}`).join(" || ")})`);
        }
        if (frame.position) {
            if (encoding) {
                conditions.push(`${cpp ? "" : "Number.isInteger(input.position) && "}input.position % ${frame.unit ?? 1} ${eq} 0`);
                if (!cpp) {
                    conditions.push("input.position >= 0", "input.position <= 4294967295");
                }
            }
            else if ((frame.unit ?? 1) > 1) {
                conditions.push(`header.${frame.position} <= ${Math.floor(4294967295 / (frame.unit ?? 1))}`);
            }
        }
        if (frame.length) {
            conditions.push(`header.${frame.length} ${eq} body.length`);
        }
        if (frame.elements) {
            const dtype = cpp ? "static_cast<uint32_t>(header.dtype)" : "header.dtype";
            conditions.push(`((${dtype} ${eq} 1 && header.${frame.elements} ${eq} body.length) || (${dtype} ${eq} 2 && body.length % 4 ${eq} 0 && header.${frame.elements} ${eq} body.length / 4 && finiteArray(body)))`);
        }
        if (frame.utf8) {
            conditions.push("validUtf8(body)");
        }
        if (field.records) {
            conditions.push(`valid${frame.records}(body)`);
        }
        return conditions.join(" &&\n                    ");
    }

    /** wrapperごとに明示的なkind/channel/selector分岐を作る。ランタイムのメタデータ探索はしない。 */
    for (const wrapper of wrappers) {
        const name = wrapper.name;
        const value = wrapper.suffix === "Value";
        const tsArgs = value ? "" : "channel: number, ";
        const cppArgs = value ? "" : "uint16_t channel, ";
        declarations.push(`${doc("型付きフレームを符号化する。詳細はProtocolの公開入口を参照する。", [...(value ? [] : [["channel", "ローカル窓口。"]]), ["input", "型付き固定領域と借用本体。"], ["output", "最終領域。"]], "変換結果。" )}
RpcCode encode${wrapper.suffix}(${cppArgs}const ${name} &input, ProtocolBuffer &output);`,
            `${doc("フレームを全体検査して復号する。", [...(value ? [] : [["channel", "受信窓口。"]]), ["bytes", "借用入力。"], ["output", "成功時だけ更新する型付き出力。"]], "変換結果。" )}
RpcCode decode${wrapper.suffix}(${cppArgs}RpcByteView bytes, ${name} &output);`);
        const tsEncode = [];
        const cppEncode = [];
        const tsDecode = [];
        const cppDecode = [];
        for (const field of wrapper.fields) {
            const layout = field.layout;
            const frame = field.frame;
            const normalMap = new Map(layout.fields.filter(item => item.fixed !== undefined).map(item => [item.name, item.fixed]));
            if (field.operations.length === 1) {
                normalMap.set(field.selector.name, field.operations[0]);
            }
            const normal = [...normalMap];
            const tsNormal = [...normal.map(([key, number]) => `${key}: ${number}`), ...(frame.position ? [`${frame.position}: input.position / ${frame.unit ?? 1}`] : []), ...(frame.length ? [`${frame.length}: body.length`] : []), ...(frame.elements ? [`${frame.elements}: body.length / (source.dtype === 2 ? 4 : 1)`] : [])];
            const cppNormal = [...normal.map(([key, number]) => {
                const member = layout.fields.find(item => item.name === key);
                return `header.${key} = ${member.enum ? `static_cast<${cppType(member)}>(${number})` : number};`;
            }), ...(frame.position ? [`if (input.position / ${frame.unit ?? 1} > ${2 ** layout.fields.find(item => item.name === frame.position).bits - 1}u) {
    return RpcCode::InvalidArgument;
}`, `header.${frame.position} = input.position / ${frame.unit ?? 1};`] : []), ...(frame.length ? [`header.${frame.length} = body.length;`] : []), ...(frame.elements ? [`header.${frame.elements} = body.length / (static_cast<uint32_t>(header.dtype) == 2 ? 4 : 1);`] : [])];
            tsEncode.push(`        case m.${name}Kind.${field.kind}: {
            ${field.channel ? `if (channel !== ProtocolChannelId.${field.channel.name}) {
                return RpcCode.InvalidArgument;
            }
            ` : ""}const source = input.data.${field.name};
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source${tsNormal.length ? `, ${tsNormal.join(", ")}` : ""} };
            if (!(${frameConditions(field, false, true)})) {
                return RpcCode.InvalidArgument;
            }
            const length = ${layout.size} + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), ${layout.size});
            }
            write${layout.name}(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }`);
            cppEncode.push(`        case ${name}Kind::${field.kind}: {
${field.channel ? `            if (channel != static_cast<uint16_t>(ProtocolChannelId::${field.channel.name})) {
                return RpcCode::InvalidArgument;
            }
` : ""}            ${layout.name} header = input.data.${field.name};
${indent(indent(indent(cppNormal.join("\n"))))}
            if (!(${frameConditions(field, true, true)})) {
                return RpcCode::InvalidArgument;
            }
            const size_t length = ${layout.size} + body.length;
            const RpcCode code = writable(output, length);
            if (code != RpcCode::Ok) {
                return code;
            }
            if (body.length > 0) {
                memmove(output.data + ${layout.size}, body.data, body.length);
            }
            write${layout.name}(output.data, header);
            output.length = length;
            return RpcCode::Ok;
        }`);
            const tsMatch = [field.channel ? `channel === ProtocolChannelId.${field.channel.name}` : undefined,
                field.selector ? `(bytes.length > ${field.selector.offset} && (${field.operations.map(op => `view.getUint8(${field.selector.offset}) === ${op}`).join(" || ")}))` : undefined].filter(Boolean).join(" && ") || "true";
            const cppMatch = [field.channel ? `channel == static_cast<uint16_t>(ProtocolChannelId::${field.channel.name})` : undefined,
                field.selector ? `(bytes.length > ${field.selector.offset} && (${field.operations.map(op => `bytes.data[${field.selector.offset}] == ${op}`).join(" || ")}))` : undefined].filter(Boolean).join(" && ") || "true";
            tsDecode.push(`    if (${tsMatch}) {
        if (bytes.length < ${layout.size}) {
            return RpcCode.InvalidArgument;
        }
        const header = read${layout.name}(view);
        const body = { data: bytes.data?.subarray(${layout.size}, bytes.length), length: bytes.length - ${layout.size} };
        if (!(${frameConditions(field, false, false)})) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.${name}Kind.${field.kind};
        output.data = { ${field.name}: header };
        output.body = body;${wrapper.suffix === "Transfer" ? `
        output.position = ${frame.position ? `header.${frame.position} * ${frame.unit ?? 1}` : 0};` : ""}
        return RpcCode.Ok;
    }`);
            cppDecode.push(`    if (${cppMatch}) {
        ${layout.size ? `if (bytes.length < ${layout.size}) {
            return RpcCode::InvalidArgument;
        }
        ` : ""}const ${layout.name} header = read${layout.name}(bytes.data);
        RpcByteView body;
        body.data = bytes.data == nullptr ? nullptr : bytes.data + ${layout.size};
        body.length = bytes.length - ${layout.size};
        if (!(${frameConditions(field, true, false)})) {
            return RpcCode::InvalidArgument;
        }
        ${name} result;
        result.kind = ${name}Kind::${field.kind};
        result.data.${field.name} = header;
        result.body = body;${wrapper.suffix === "Transfer" ? `
        result.position = ${frame.position ? `header.${frame.position} * ${frame.unit ?? 1}` : 0};` : ""}
        output = result;
        return RpcCode::Ok;
    }`);
        }
        const tsKnown = [...new Set(wrapper.fields.filter(field => field.channel).map(field => `channel === ProtocolChannelId.${field.channel.name}`))].join(" || ");
        const cppKnown = [...new Set(wrapper.fields.filter(field => field.channel).map(field => `channel == static_cast<uint16_t>(ProtocolChannelId::${field.channel.name})`))].join(" || ");
        ts.push(`/** 型付きフレームを最終領域へ符号化する。失敗時は出力を変更しない。 */
export function encode${wrapper.suffix}(${tsArgs}input: m.${name}, output: ProtocolBuffer): RpcCode {
${value ? "" : `    if (!(${tsKnown})) {
        return RpcCode.Unsupported;
    }
`}    const body = input.body;
    if (!validView(body)) {
        return RpcCode.InvalidArgument;
    }
    switch (input.kind) {
${tsEncode.join("\n")}
        default:
            return RpcCode.InvalidArgument;
    }
}`);
        ts.push(`/** 全体を検査してから出力を更新し、本体は入力から借用する。 */
export function decode${wrapper.suffix}(${tsArgs}bytes: RpcByteView, output: m.${name}): RpcCode {
${value ? "" : `    if (!(${tsKnown})) {
        return RpcCode.Unsupported;
    }
`}    if (!validView(bytes)) {
        return RpcCode.InvalidArgument;
    }
    const view = dataView(bytes);
${tsDecode.join("\n")}
    return RpcCode.InvalidArgument;
}`);
        cpp.push(`RpcCode encode${wrapper.suffix}(${cppArgs}const ${name} &input, ProtocolBuffer &output) {
${value ? "" : `    if (!(${cppKnown})) {
        return RpcCode::Unsupported;
    }
`}    const RpcByteView body = input.body;
    if (!validView(body)) {
        return RpcCode::InvalidArgument;
    }
    switch (input.kind) {
${cppEncode.join("\n")}
        default:
            return RpcCode::InvalidArgument;
    }
}`);
        cpp.push(`RpcCode decode${wrapper.suffix}(${cppArgs}RpcByteView bytes, ${name} &output) {
${value ? "" : `    if (!(${cppKnown})) {
        return RpcCode::Unsupported;
    }
`}    if (!validView(bytes)) {
        return RpcCode::InvalidArgument;
    }
${cppDecode.join("\n")}
    return RpcCode::InvalidArgument;
}`);
    }
    // 既存/eventsはStatusとTelemetryを同じ配列で返す。版だけで配送先を識別し、完全検査はRpc境界で行う。
    const events = wrappers.find(wrapper => wrapper.suffix === "Notification").fields
        .filter(field => field.channel.httpPath === "/events");
    const eventChecks = events.map(field => {
        const version = field.layout.fields.find(member => member.name === "version");
        requireCondition(version?.fixed !== undefined, `eventsの版 ${field.name}`);
        return { field, version };
    });
    ts.push(`/** 既存/eventsの混在フレームを生成定義の版から配送する。全体検査は行わない。 */
export function eventChannel(bytes: RpcByteView): number {
${eventChecks.map(({ field, version }) => `    if (bytes.data && bytes.length > ${version.offset} && bytes.data[${version.offset}] === ${version.fixed}) {
        return ${field.channel.id};
    }`).join("\n")}
    return 0;
}`);
    declarations.push(`${doc("既存/eventsの配送先だけを生成定義の版から識別する。", [["bytes", "借用入力。"]], "窓口番号。未対応は0。")}
uint16_t eventChannel(RpcByteView bytes);`);
    cpp.push(`uint16_t eventChannel(RpcByteView bytes) {
${eventChecks.map(({ field, version }) => `    if (bytes.data != nullptr && bytes.length > ${version.offset} && bytes.data[${version.offset}] == ${version.fixed}) {
        return ${field.channel.id};
    }`).join("\n")}
    return 0;
}`);
    declarations.push(`${doc("channelの静的な配送情報を取得する。", [["channel", "窓口番号。"], ["output", "成功時の出力。"]], "未定義ならUnsupported。" )}
RpcCode channelInfo(uint16_t channel, ProtocolChannel &output);`,
        `${doc("認証後に優先STOPの最小条件だけを確認する。", [["channel", "受信窓口。"], ["bytes", "借用入力。"]], "優先STOPならtrue。" )}
bool priorityStop(uint16_t channel, RpcByteView bytes);`);
    ts.push(`/** channelの静的な配送情報。接続状態や認証情報を含めない。 */
export function channelInfo(channel: number, output: ProtocolChannel): RpcCode {
    switch (channel) {
${channels.map(channel => `        case ${channel.id}:
            Object.assign(output, ${JSON.stringify(Object.fromEntries(Object.entries(channel).filter(([key]) => key !== "name")))});
            return RpcCode.Ok;`).join("\n")}
        default:
            return RpcCode.Unsupported;
    }
}`);
    cpp.push(`RpcCode channelInfo(uint16_t channel, ProtocolChannel &output) {
    ProtocolChannel value;
    switch (channel) {
${channels.map(channel => `        case ${channel.id}:
${Object.entries(channel).filter(([key]) => key !== "name").map(([key, value]) => `            value.${key} = ${JSON.stringify(value)};`).join("\n")}
            break;`).join("\n")}
        default:
            return RpcCode::Unsupported;
    }
    output = value;
    return RpcCode::Ok;
}`);
    const command = types.get("CommandPacket");
    const version = command.fields.find(field => field.name === "version");
    const opcode = command.fields.find(field => field.name === "opcode");
    const stops = root.lookup("uroa.device").nestedArray.filter(type => type instanceof protobuf.Service)
        .flatMap(service => service.methodsArray).filter(method => option(method, "priority", false))
        .flatMap(method => list(aggregate(method, "command")?.cases)).map(entry => opcode.enum.values[entry.opcode]);
    requireCondition(stops.length > 0 && stops.every(Number.isInteger), "優先STOPがない");
    ts.push(`/** 通常要求の完全復号から独立した優先停止の判定。 */
export function priorityStop(channel: number, bytes: RpcByteView): boolean {
    return channel === ProtocolChannelId.Command && validView(bytes) && bytes.length === ${command.size} &&
        bytes.data![${version.offset}] === ${version.fixed} && (${[...new Set(stops)].map(op => `bytes.data![${opcode.offset}] === ${op}`).join(" || ")});
}`);
    cpp.push(`bool priorityStop(uint16_t channel, RpcByteView bytes) {
    return channel == static_cast<uint16_t>(ProtocolChannelId::Command) && validView(bytes) && bytes.length == ${command.size} &&
        bytes.data[${version.offset}] == ${version.fixed} && (${[...new Set(stops)].map(op => `bytes.data[${opcode.offset}] == ${op}`).join(" || ")});
}`);
    const routing = generateRpcRouting(root, wrappers, channels);
    ts.push(...routing.ts);
    cpp.push(...routing.cpp);
    declarations.push(...routing.declarations);
    const transfers = generateTransferPlans(root, wrappers, channels);
    tsModels += transfers.tsModels.join("\n\n") + "\n";
    cppModels = cppModels.slice(0, cppModels.lastIndexOf("}")) + indent(transfers.cppModels.join("\n\n")) + "\n}\n";
    ts.push(...transfers.ts);
    cpp.push(...transfers.cpp);
    declarations.push(...transfers.declarations);
    const cppHeader = bannerCpp("protocol_codec.generated.h") + '#pragma once\n#include "protocol_messages.generated.h"\n\nnamespace uroa {\n    namespace protocol_codec {\n' + indent(indent(declarations.join("\n\n"))) + "\n    }\n}\n";
    const outputs = [
        [resolve(directory, "../ts/protocol/protocol-constants.generated.ts"), tsConstants],
        [resolve(directory, "../ts/protocol/protocol-messages.generated.ts"), tsModels],
        [resolve(directory, "../ts/protocol/protocol-codec.generated.ts"), ts.join("\n\n") + "\n"],
    ];
    if (esp32) {
        outputs.push([resolve(directory, "../../../esp32/lib/protocol/include/protocol_constants.generated.h"), cppConstants],
            [resolve(directory, "../../../esp32/lib/protocol/include/protocol_messages.generated.h"), cppModels],
            [resolve(directory, "../../../esp32/lib/protocol/include/protocol_codec.generated.h"), cppHeader],
            [resolve(directory, "../../../esp32/lib/protocol/src/protocol_codec.generated.cpp"), cppPreamble + "\nnamespace uroa {\n    namespace protocol_codec {\n" + indent(indent(cpp.join("\n\n"))) + "\n    }\n}\n"]);
    }
    return outputs;
}
