/**
 * upload宣言と既存のwire配置から、共通転送へ渡す両側の接続表を生成する。
 * 操作番号・位置・16/32ビット幅・単位を共通ランタイムへ渡し、機能本体は生成器へ埋め込まない。
 * 結果0〜4はコード・デバッグ・RPCで共有する。RPCの4はBusy（メモリ不足を含む）へ対応する。
 */
export function generateUploads(types, layouts, values) {
    for (const code of ["Ok", "Format", "Order", "Range", "Memory"]) {
        if (values.TransferCode[code] !== values.DebugCode[code]
            || values.TransferCode[code] !== values.RemoteCode[code === "Memory" ? "Busy" : code]) {
            throw new Error(`共通転送の結果番号が一致しません: ${code}`);
        }
    }
    const uploads = {};
    for (const type of types) {
        const spec = type.parsedOptions?.find(entry => entry["(uroa.upload)"])?.["(uroa.upload)"];
        if (!spec) {
            continue;
        }
        const list = key => Array.isArray(spec[key]) ? spec[key] : [spec[key]];
        const header = layouts[type.name];
        const begin = layouts[spec.begin_packet];
        const data = layouts[spec.data_packet];
        const field = (layout, name) => layout?.fields.find(item => item.name === name);
        const size = field(begin, spec.size_field);
        const offset = field(data, spec.offset_field);
        const operations = values[spec.operations];
        if (!size || !offset || ![2, 4].includes(size.length) || size.length !== offset.length || size.signed || offset.signed
            || ["begin", "data", "commit"].some(key => list(key).length !== list("names").length)
            || ![1, 2].includes(spec.unit_bytes) || !operations || header.byteLength > data.byteLength
            || ["receive_timeout_ms", "reply_timeout_ms", "poll_interval_ms"].some(key => !Number.isInteger(spec[key]) || spec[key] <= 0)
            || begin.byteLength !== Math.max(header.byteLength, size.offset + size.length)
            || data.byteLength !== Math.max(header.byteLength, offset.offset + offset.length)
            || (size.offset < header.byteLength && size.offset !== offset.offset)) {
            throw new Error(`未対応のupload配置: ${type.name}`);
        }
        for (const [index, name] of list("names").entries()) {
            const op = key => operations[key === "abort" ? spec[key] : list(key)[index]];
            const entry = { begin: op("begin"), data: op("data"), commit: op("commit"), abort: op("abort"),
                headerLength: header.byteLength, beginLength: begin.byteLength, dataLength: data.byteLength,
                sizeOffset: size.offset, offsetOffset: offset.offset, sizeBytes: size.length, offsetBytes: offset.length, unitBytes: spec.unit_bytes,
                acknowledgeEach: spec.acknowledge_each === true, receiveTimeoutMs: spec.receive_timeout_ms,
                replyTimeoutMs: spec.reply_timeout_ms, pollIntervalMs: spec.poll_interval_ms };
            if (!/^[A-Z][A-Za-z0-9]*$/.test(name) || uploads[name]
                || Object.entries(entry).some(([key, value]) => value === undefined || typeof value === "number"
                    && (value < 0 || value > (key.endsWith("Ms") ? 0xFFFFFFFF : 255)))) {
                throw new Error(`uploadの名前または操作が不正: ${name}`);
            }
            uploads[name] = entry;
        }
    }
    const fields = Object.keys(Object.values(uploads)[0]);
    return {
        bindings: uploads,
        ts: `\n/** .protoの段階転送。位置はunitBytes単位、確定前の内容は機能へ反映しない。 */\nexport const uploadLayouts = ${JSON.stringify(uploads, null, 4)} as const;\n`,
        cppHeader: ["namespace uroa {", "    namespace wire {", "        /**", "         * @brief 共通転送の操作・領域・位置単位。値は.protoから生成する。", "         */", "        struct UploadLayout {",
            ...fields.map(name => `            ${name === "acknowledgeEach" ? "bool" : name.endsWith("Ms") ? "uint32_t" : "uint8_t"} ${name}; ///< ${name}の宣言値。`), "        };",
            ...Object.entries(uploads).map(([name, entry]) => `        constexpr UploadLayout ${name}Upload{${Object.values(entry).join(", ")}}; ///< ${name}の段階転送。`),
            "    }", "}", ""].join("\n"),
    };
}
