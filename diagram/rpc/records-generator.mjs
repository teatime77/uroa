/** .protoの種別付き列を型付き値へ復号・検証し、配列の一括符号化を生成する。登録確定・計測・ポート反映は持たない。 */
import { codecDirections } from "./codec-directions.mjs";
export function generateRecords(root, layouts, types) {
    const option = (item, name) => item.options?.[`(uroa.${name})`];
    const predicates = type => type.fieldsArray.flatMap(field => {
        const name = `packet.${field.name}`;
        const fixed = option(field, "fixed_value");
        const min = option(field, "min_value");
        const max = option(field, "max_value");
        const sentinel = option(field, "sentinel");
        const conditions = [];
        if (fixed !== undefined) {
            conditions.push(`${name} == ${fixed}`);
        }
        if (min !== undefined) {
            conditions.push(`${name} >= ${min}`);
        }
        if (max !== undefined) {
            conditions.push(`${name} <= ${max}`);
        }
        if (!conditions.length) {
            return [];
        }
        return [sentinel === undefined ? `(${conditions.join(" && ")})` : `(${name} == ${sentinel} || (${conditions.join(" && ")}))`];
    }).join(" && ");
    const cppH = ["namespace uroa {", "    namespace wire {"];
    const cpp = ["namespace uroa {", "    namespace wire {"];
    const ts = [];
    for (const type of types) {
        const condition = predicates(type);
        if (!condition) {
            continue;
        }
        if (codecDirections(type, "ts").size) {
            ts.push(`export function valid${type.name}(packet: Wire${type.name}): boolean {\n    return ${condition.replaceAll(" == ", " === ")};\n}`);
        }
        if (!codecDirections(type, "cpp").size) {
            continue;
        }
        cppH.push("        /**", "         * @brief 生成元の固定値・範囲・予約値を検査する。", "         * @param packet 復号した値。", "         * @return wire上の値が有効ならtrue。", "         */", `        bool valid${type.name}(const ${type.name} &packet);`);
        cpp.push(`        bool valid${type.name}(const ${type.name} &packet) {`, `            return ${condition};`, "        }");
    }
    const sets = root.lookup("uroa.wire").nestedArray.flatMap(type => {
        const entry = type.parsedOptions?.find(item => item["(uroa.record_set)"]);
        return entry ? [{ name: type.name, ts: codecDirections(type, "ts"), cpp: codecDirections(type, "cpp"), ...entry["(uroa.record_set)"] }] : [];
    });
    for (const set of sets) {
        const variants = Array.isArray(set.variants) ? set.variants : [set.variants];
        const distinct = [...new Set(variants.map(item => item.type))];
        const sentinels = name => types.find(type => type.name === name).fieldsArray.filter(field => option(field, "sentinel") !== undefined);
        if (!Number.isInteger(set.max_records) || set.max_records <= 0 || !Number.isInteger(set.max_bytes) || set.max_bytes <= 0
            || (set.header && !layouts[set.header]) || new Set(variants.map(item => item.tag)).size !== variants.length
            || variants.some(item => !layouts[item.type] || !layouts[item.type].fields.some(field => field.name === set.tag_field && field.offset === 0))) {
            throw new Error(`レコード列が不正です: ${set.name}`);
        }
        const headerLength = set.header ? layouts[set.header].byteLength : 0;
        ts.push(`export const ${set.name}Limits = { maxRecords: ${set.max_records}, maxBytes: ${set.max_bytes} } as const;`);
        if (set.ts.has("decode")) {
            for (const name of distinct) {
                const fields = sentinels(name);
                ts.push(`/** 検証済みの値。未測定の予約値はundefinedへ変換する。 */\nexport type ${name}Value = ${fields.length
                    ? `Omit<Wire${name}, ${fields.map(field => JSON.stringify(field.name)).join(" | ")}> & { ${fields.map(field => `${field.name}: number | undefined;`).join(" ")} }` : `Wire${name}`};`);
            }
        }
        ts.push(`/** バイト位置を含まない、登録情報または全件検証済みの測定値。 */\nexport type ${set.name}Record = ${distinct.map(name => set.ts.has("decode") ? `${name}Value` : `Wire${name}`).join(" | ")};`);
        if (set.ts.has("decode")) {
        ts.push(`export function ${set.name}RecordLength(kind: number): number {\n    switch (kind) {\n${variants.map(item => `        case ${item.tag}:\n            return ${layouts[item.type].byteLength};`).join("\n")}\n        default:\n            return 0;\n    }\n}`);
        ts.push(`/** 全件を復号・検査し終えてから値を返す。登録順との照合・反映は所有者が行う。 */
export function read${set.name}(view: DataView): { ${set.header ? `header: Wire${set.header}; ` : ""}records: readonly ${set.name}Record[] } {
    if (view.byteLength < ${headerLength} || view.byteLength > ${set.max_bytes}) {
        throw new RpcError(RpcCode.InvalidArgument, "${set.name}の長さが不正です。");
    }
${set.header ? `    const header = read${set.header}(view);\n    if (!valid${set.header}(header)) {\n        throw new RpcError(RpcCode.InvalidArgument, "レコード列の版が不正です。");\n    }` : ""}
    const records: ${set.name}Record[] = [];
    let offset = ${headerLength};
    while (offset < view.byteLength) {
        const kind = view.getUint8(offset);
        const length = ${set.name}RecordLength(kind);
        if (records.length >= ${set.max_records} || !length || offset + length > view.byteLength) {
            throw new RpcError(RpcCode.InvalidArgument, "レコード列の種別・長さ・件数が不正です。");
        }
        switch (kind) {
${variants.map(item => `            case ${item.tag}: {\n                const record = read${item.type}(view, offset);\n${predicates(types.find(type => type.name === item.type)) ? `                if (!valid${item.type}(record)) {\n                    throw new RpcError(RpcCode.InvalidArgument, "レコードの値が範囲外です。");\n                }\n` : ""}                const value: ${item.type}Value = record;\n${sentinels(item.type).map(field => `                value.${field.name} = value.${field.name} === ${option(field, "sentinel")} ? undefined : value.${field.name};\n`).join("")}                records.push(value);\n                break;\n            }`).join("\n")}
        }
        offset += length;
    }
    return { ${set.header ? "header, " : ""}records };
}`);
        }
        if (set.ts.has("write")) {
            ts.push(`/** 型付きの登録情報を上限内で一括生成する。未使用の0は送信しない。 */
export function encode${set.name}(records: readonly ${set.name}Record[]): Uint8Array {
    if (records.length > ${set.max_records}) {
        throw new RpcError(RpcCode.InvalidArgument, "登録件数が上限を超えています。");
    }
    const bytes = new Uint8Array(${set.max_bytes});
    const view = new DataView(bytes.buffer);
    let offset = 0;
    for (const record of records) {
        offset = write${set.name}Record(view, offset, record);
    }
    return bytes.subarray(0, offset);
}`);

            ts.push(`/** 所有者の機器情報を1レコード書く。サイズを含む構造体の直接送信は行わない。 */
function write${set.name}Record(view: DataView, offset: number, packet: ${set.name}Record): number {
    switch (packet.${set.tag_field}) {
${variants.map(item => `        case ${item.tag}: {\n            const record = packet as Wire${item.type};\n${predicates(types.find(type => type.name === item.type)) ? `            if (!valid${item.type}(record)) {\n                throw new RpcError(RpcCode.InvalidArgument, "機器情報が範囲外です。");\n            }\n` : ""}            write${item.type}(view, offset, record);\n            return offset + ${layouts[item.type].byteLength};\n        }`).join("\n")}
        default:\n            throw new RpcError(RpcCode.InvalidArgument, "機器種別が不正です。");
    }
}`);
        }
        cppH.push(`        namespace ${set.name}Limits {`, `            constexpr size_t MaxRecords = ${set.max_records}; ///< 教材の登録件数上限。`, `            constexpr size_t MaxBytes = ${set.max_bytes}; ///< 教材の列全体の上限。`, "        }",
            "        /**", "         * @brief 種別からレコード長を求める。", "         * @param kind 種別。", "         * @return 不明な種別なら0。", "         */", `        size_t ${set.name}RecordLength(uint8_t kind);`);
        cpp.push(`        size_t ${set.name}RecordLength(uint8_t kind) {`, "            switch (kind) {", ...variants.flatMap(item => [`                case ${item.tag}:`, `                    return ${item.type}Layout::ByteLength;`]), "                default:", "                    return 0;", "            }", "        }");
        if (set.cpp.has("decode")) {
            const fields = [...new Map(distinct.flatMap(name => layouts[name].fields).map(field => [field.name, field])).values()];
            const entries = set.entry_defaults ? (Array.isArray(set.entry_defaults) ? set.entry_defaults : [set.entry_defaults]) : [];
            if (set.header || fields.some(field => field.bytes) || entries.some(entry => {
                const field = fields.find(field => field.name === entry.field);
                return !field || !Number.isInteger(entry.value) || entry.value < 0 || entry.value >= 2 ** (field.length * 8);
            })) {
                throw new Error(`未対応の登録列の復号: ${set.name}`);
            }
            const signature = `bool read${set.name}(const uint8_t *data, size_t length, ${set.name}Entry *out, size_t capacity, size_t &outCount)`;
            cppH.push("        /**", "         * @brief 全レコード共通の登録値。存在しないフィールドは宣言した既定値または0。", "         */", `        struct ${set.name}Entry {`,
                ...fields.map(field => `            ${field.signed ? "int" : "uint"}${field.length * 8}_t ${field.name}; ///< 復号した登録値。`), "        };",
                "        /**", "         * @brief 登録列を復号・検証する。失敗時の途中出力は採用しない。", "         * @param data 入力。空の列はnullptrも可。", "         * @param length 入力長。", "         * @param out 所有者の一時出力領域。", "         * @param capacity 出力件数の上限。", "         * @param outCount 成功した場合だけ全件数を設定する。", "         * @return 全件が有効ならtrue。空の列も成功。", "         */", `        ${signature};`);
            cpp.push(`        ${signature} {`, `            if (length > ${set.max_bytes} || (length && !data) || (capacity && !out)) {`, "                return false;", "            }",
                "            size_t offset = 0;", "            size_t count = 0;", "            while (offset < length) {",
                `                const uint8_t kind = data[offset];`, `                const size_t bytes = ${set.name}RecordLength(kind);`,
                `                if (!bytes || bytes > length - offset || count >= capacity || count >= ${set.max_records}) {`, "                    return false;", "                }",
                `                ${set.name}Entry entry{};`, ...entries.map(entry => `                entry.${entry.field} = ${entry.value};`), "                switch (kind) {",
                ...variants.flatMap(item => [`                    case ${item.tag}: {`, `                        const auto packet = read${item.type}(data + offset);`,
                    ...(predicates(types.find(type => type.name === item.type)) ? [`                        if (!valid${item.type}(packet)) {`, "                            return false;", "                        }"] : []),
                    ...layouts[item.type].fields.map(field => `                        entry.${field.name} = packet.${field.name};`), "                        break;", "                    }"]),
                "                }", "                out[count++] = entry;", "                offset += bytes;", "            }", "            outCount = count;", "            return true;", "        }");
        }
        if (set.cpp.has("encode")) {
            cppH.push("        /**", "         * @brief 同種別の物理サンプルを共有する列の値。呼出し中だけ借用する。", "         */", `        struct ${set.name}Values {`, ...distinct.map(name => `            const ${name} &${name[0].toLowerCase() + name.slice(1)}; ///< 計測済みの値。`), "        };",
                "        /**", "         * @brief 種別列から必要長を求める。", "         * @param kinds 種別列。", "         * @param count 件数。", "         * @return 不明・オーバーフローなら0。", "         */", `        size_t ${set.name}Length(const uint8_t *kinds, size_t count);`,
                "        /**", "         * @brief 全件検証後にヘッダーとレコード列を書く。", "         * @param out 出力。", "         * @param capacity 容量。", "         * @param header ヘッダー。", "         * @param kinds 登録順の種別。", "         * @param count 件数。", "         * @param values 計測済みの値。", "         * @return 不正なら0で出力を変えない。", "         */", `        size_t write${set.name}(uint8_t *out, size_t capacity, const ${set.header} &header, const uint8_t *kinds, size_t count, const ${set.name}Values &values);`);
            cpp.push(`        size_t ${set.name}Length(const uint8_t *kinds, size_t count) {`, "            if (count && !kinds) {", "                return 0;", "            }", `            size_t length = ${headerLength};`, "            for (size_t index = 0; index < count; ++index) {", `                const size_t bytes = ${set.name}RecordLength(kinds[index]);`, "                if (!bytes || length > SIZE_MAX - bytes) {", "                    return 0;", "                }", "                length += bytes;", "            }", "            return length;", "        }",
                `        size_t write${set.name}(uint8_t *out, size_t capacity, const ${set.header} &header, const uint8_t *kinds, size_t count, const ${set.name}Values &values) {`, `            const size_t length = ${set.name}Length(kinds, count);`, `            if (!out || !length || capacity < length || !valid${set.header}(header)) {`, "                return 0;", "            }", "            for (size_t index = 0; index < count; ++index) {", "                switch (kinds[index]) {",
                ...variants.flatMap(item => [`                    case ${item.tag}:`, `                        if (values.${item.type[0].toLowerCase() + item.type.slice(1)}.${set.tag_field} != ${item.tag}${predicates(types.find(type => type.name === item.type)) ? ` || !valid${item.type}(values.${item.type[0].toLowerCase() + item.type.slice(1)})` : ""}) {`, "                            return 0;", "                        }", "                        break;"]), "                }", "            }", `            write${set.header}(out, header);`, `            size_t offset = ${headerLength};`, "            for (size_t index = 0; index < count; ++index) {", "                switch (kinds[index]) {",
                ...variants.flatMap(item => [`                    case ${item.tag}:`, `                        write${item.type}(out + offset, values.${item.type[0].toLowerCase() + item.type.slice(1)});`, "                        break;"]), "                }", `                offset += ${set.name}RecordLength(kinds[index]);`, "            }", "            return offset;", "        }");
        }
    }
    return { ts: ts.join("\n\n") + "\n", cppH: [...cppH, "    }", "}", ""].join("\n"), cpp: [...cpp, "    }", "}", ""].join("\n") };
}
