/**
 * .protoの接続表・照合を使う、コード・PC一覧・RPC登録の段階転送とSnapshotの分割受信・結果待ち。
 * BEGIN/DATA/COMMIT、位置・受付数の照合、失敗時の中断をここへまとめる。
 * 結果照合は生成したaccept関数、ヘッダーのID・世代・連番と検証後の開始は各所有者が扱う。
 * 受信無進捗・結果待ち・Read間隔は生成した接続表に従う。CRCと自動再送は持たない。
 * 本体は借用し、送信用の最終フレームだけを生成codecが確保する。
 */
import { uploadLayouts } from "./device-wire.generated";

/** 操作・領域の接続表。現在の転送の操作と整数幅を生成値から受け取る。 */
type UploadLayout = typeof uploadLayouts[keyof typeof uploadLayouts];

/**
 * 位置は宣言した要素単位、onProgressは送信済みバイト数。sendは操作ごとに共通待ち列を返す。
 * acknowledgeEachでは各DATAとCOMMITの受付数を照合する。コードはCOMMIT後に別の確定Resultを待つ。
 * 失敗時は部分受信を中断し、切断・取消等で送れない場合は元のエラーを返す。
 */
export async function uploadWire(bytes: Uint8Array, frameLength: number, layout: UploadLayout,
    send: (op: number, position: number, body: Uint8Array) => Promise<number | void>, check: () => void,
    progress?: (sent: number, phase: "sending" | "validating") => void): Promise<void> {
    const total = bytes.length / layout.unitBytes;
    if (!Number.isInteger(total) || total >= 2 ** (layout.sizeBytes * 8)) {
        throw new RangeError("転送全長が整数幅の範囲外です。");
    }
    const exchange = async (op: number, position: number, part: Uint8Array = new Uint8Array()): Promise<void> => {
        const prefix = op === layout.begin ? layout.beginLength : op === layout.data ? layout.dataLength : layout.headerLength;
        const offset = op === layout.begin ? layout.sizeOffset : layout.offsetOffset;
        let body = part;
        if (prefix > layout.headerLength) {
            body = new Uint8Array(prefix - layout.headerLength + part.length);
            const view = new DataView(body.buffer);
            if ((op === layout.begin ? layout.sizeBytes : layout.offsetBytes) === 2) {
                view.setUint16(offset - layout.headerLength, position, true);
            }
            else {
                view.setUint32(offset - layout.headerLength, position, true);
            }
            body.set(part, prefix - layout.headerLength);
        }
        const accepted = await send(op, position, body);
        if (layout.acknowledgeEach && op !== layout.begin && op !== layout.abort
            && accepted !== position + part.length / layout.unitBytes) {
            throw new Error("段階転送の受付件数が一致しません。");
        }
    };
    check();
    await exchange(layout.begin, total);
    try {
        await forWireChunks(bytes, frameLength - layout.dataLength, check, async (part, offset) => {
            await exchange(layout.data, offset / layout.unitBytes, part);
            progress?.(offset + part.length, "sending");
        });
        progress?.(bytes.length, "validating");
        await exchange(layout.commit, total);
    }
    catch (error) {
        await exchange(layout.abort, 0).catch(() => undefined);
        throw error;
    }
}

/**
 * Readの最新値が対象要求の結果になるまで待つ。Writeは再送せず、期限・取消は一箇所で扱う。
 * receiveがあれば位置・長さを生成したacceptで照合後、Dataを読んで最終領域へ1回コピーする。
 * 呼出元はDataのコピー完了まで同じ論理要求の待ち列を保持し、別チャンクの選択を挟まない。
 */
export async function waitWireResult<T>(read: () => Promise<DataView>, accept: (view: DataView) => T | undefined,
    check: () => void, layout: UploadLayout, receive?: { read: () => Promise<DataView>; target: Uint8Array }): Promise<T> {
    const deadline = performance.now() + layout.replyTimeoutMs;
    while (performance.now() < deadline) {
        check();
        const view = await read();
        check();
        const result = accept(view);
        if (result !== undefined) {
            if (receive) {
                const data = await receive.read();
                check();
                if (data.byteLength !== receive.target.byteLength) {
                    throw new Error("分割受信のData長が一致しません。");
                }
                receive.target.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
            }
            return result;
        }
        await new Promise<void>(resolve => setTimeout(resolve, layout.pollIntervalMs));
    }
    throw new Error("通信結果がタイムアウトしました。");
}

/** 本体または受信先の借用ビューを順に渡す。アップロード・Snapshot取得とも同じ分割を使う。 */
export async function forWireChunks(bytes: Uint8Array, length: number, check: () => void,
    send: (part: Uint8Array, offset: number) => Promise<void>): Promise<void> {
    if (!Number.isInteger(length) || length <= 0) {
        throw new RangeError("分割長が不正です。");
    }
    for (let offset = 0; offset < bytes.byteLength; offset += length) {
        check();
        await send(bytes.subarray(offset, offset + length), offset);
    }
}
