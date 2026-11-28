/** .protoの生成方向を検査する。未指定は生成せず、TSのwriteは既存領域への書込みだけを表す。 */
export function codecDirections(type, language) {
    const value = type.options?.[`(uroa.${language}_codec)`] ?? "";
    const directions = value ? value.split(",") : [];
    const allowed = language === "ts" ? ["encode", "decode", "write"] : ["encode", "decode"];
    if (new Set(directions).size !== directions.length || directions.some(direction => !allowed.includes(direction))) {
        throw new Error(`未対応のcodec方向: ${type.fullName} ${language}=${value}`);
    }
    return new Set(directions);
}
