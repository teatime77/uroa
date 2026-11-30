/**
 * 生成codecで共有する領域・UTF-8検査。機能別の番号やバイト配置は持たない。
 * protocol-codec.generated.tsだけが使用し、外部入力の検査はProtocolの境界で完結させる。
 */
import { RpcCode } from "./protocol-types";
import type { ProtocolBuffer, RpcByteView } from "./protocol-types";

/** 領域なしの空列に共用する。固定領域0バイトのcodecは読み書きしない。 */
const emptyView = new DataView(new ArrayBuffer(0));

/** 借用ビューが実際の領域に収まるか確認する。空列は領域なしでもよい。 */
export function validView(bytes: RpcByteView): boolean {
    return Number.isSafeInteger(bytes.length) && bytes.length >= 0 &&
        (bytes.length === 0 || (bytes.data !== undefined && bytes.length <= bytes.data.byteLength));
}

/** 最終領域へ書く前に容量を調べる。失敗時は内容・lengthを変更しない。 */
export function writable(output: ProtocolBuffer, length: number): RpcCode {
    if (!Number.isSafeInteger(output.capacity) || output.capacity < 0 ||
        (output.capacity > 0 && (output.data === undefined || output.capacity > output.data.byteLength))) {
        return RpcCode.InvalidArgument;
    }
    return length <= output.capacity ? RpcCode.Ok : RpcCode.Busy;
}

/** byteOffsetを保つDataView。呼出し側が長さを確認してから使用する。 */
export function dataView(bytes: RpcByteView): DataView {
    return bytes.data === undefined ? emptyView :
        new DataView(bytes.data.buffer, bytes.data.byteOffset, bytes.length);
}

/** UTF-8の不正な継続・過長表現・代理符号・範囲外コードポイントを拒否する。文字列確保はしない。 */
export function validUtf8(bytes: RpcByteView): boolean {
    const data = bytes.data;
    if (data === undefined) {
        return bytes.length === 0;
    }
    let index = 0;
    while (index < bytes.length) {
        const first = data[index++];
        if (first < 0x80) {
            continue;
        }
        let count: number;
        let point: number;
        let minimum: number;
        if (first >= 0xc2 && first <= 0xdf) {
            count = 1;
            point = first & 0x1f;
            minimum = 0x80;
        }
        else if (first >= 0xe0 && first <= 0xef) {
            count = 2;
            point = first & 0x0f;
            minimum = 0x800;
        }
        else if (first >= 0xf0 && first <= 0xf4) {
            count = 3;
            point = first & 7;
            minimum = 0x10000;
        }
        else {
            return false;
        }
        if (count > bytes.length - index) {
            return false;
        }
        for (let step = 0; step < count; step++) {
            const next = data[index++];
            if ((next & 0xc0) !== 0x80) {
                return false;
            }
            point = point * 64 + (next & 0x3f);
        }
        if (point < minimum || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) {
            return false;
        }
    }
    return true;
}

/** float32配列の非有限値を復号境界で拒否する。長さの4整除は呼出し元が確認する。 */
export function finiteArray(bytes: RpcByteView): boolean {
    const view = dataView(bytes);
    for (let offset = 0; offset < bytes.length; offset += 4) {
        if (!Number.isFinite(view.getFloat32(offset, true))) {
            return false;
        }
    }
    return true;
}
