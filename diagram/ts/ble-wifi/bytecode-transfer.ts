/**
 * Python一括転送version=3の中心契約。バイナリversion=7だけを扱う。形式はpython/bytecode.tsを参照する。
 * control-connection.tsがキュー・期限・計測、device-connection.tsが所有権・表示・監視、
 * python-block.tsが同一生成のコードとPC一覧、ESP32のbytecode_receiver.cppが検証、main.cppが開始を担当する。
 * フレーム・Bundle・Resultの配置はwire.protoから生成し、分割反復はwire-transfer.tsを共有する。
 * 通信CRCと再送は持たず、連番・位置・確定結果と開始順序を管理する。
 * Receiptは同じ接続のprogramRevisionと長さを保持し、コードのハッシュは持たない。
 */
import { forWireChunks } from "./wire-transfer";
import * as wire from "./device-wire.generated";
import {
    bytecodeFunctionRecordLength, bytecodeHeaderLength, bytecodeMaxLength,
    bytecodeSignature, bytecodeStringRecordLength, bytecodeVersion, bytecodeTypeRecordLength
} from "../python/bytecode.js";

/** 一括転送の上限。BLEの実サイズはResultから決定する。 */
export const bytecodeTransfer = {
    version: wire.wireDefaults.TransferHeader.version, maxLength: bytecodeMaxLength,
    packetLength: wire.wireLayouts.TransferHeader.byteLength + wire.wireLimits.ProgramFrame.payload,
    headerLength: wire.wireLayouts.TransferHeader.byteLength, resultLength: wire.wireLayouts.TransferResult.byteLength,
    timeoutMs: 2500,
    begin: wire.wireValues.TransferOperation.Begin, data: wire.wireValues.TransferOperation.Data,
    commit: wire.wireValues.TransferOperation.Commit, abort: wire.wireValues.TransferOperation.Abort,
    ready: wire.wireValues.TransferState.Ready, started: wire.wireValues.TransferState.Started,
} as const;

/** 配送経路。packetLengthは現在の接続で利用できる上限。 */
export interface BytecodeChannel {
    /**
     * 現在の接続で一回に書き込める最大バイト数。
     */
    readonly packetLength: number;
    /**
     * 通常指令または転送フレームを、現在の通信経路へ書き込む。
     *
     * @param value 検証または反映する値。
     */
    write(value: Uint8Array): Promise<void>;
    /**
     * 専用の受付結果を読み取る。書込みの成功とは別に照合する。
     */
    readResult(): Promise<DataView>;
}

/** コードの保持結果。revisionはデバッグ監視の対象世代。 */
export interface BytecodeReceipt {
    /**
     * 保持コードまたは停止データ全体のバイト数。
     */
    byteLength: number;
    /**
     * ESP32が確定したプログラムを識別する世代番号。
     */
    revision: number;
}

/** 同一生成のPC一覧と検証後の開始要求。省略時は保持だけを行う。 */
export interface BytecodeDeployment {
    /**
     * 同一生成のコードに対応する行ブレークポイントの命令PC列。
     */
    breakpoints: readonly number[];
    /**
     * 同一生成の文開始・関数入口・暗黙returnに対応するステップ停止PC列。
     */
    stepPcs: readonly number[];
    /**
     * 全体検証と停止点設定の成功後にVMを開始する要求。
     */
    start: boolean;
}

/** 書込みAPI完了量。completeは最終結果確認済み、速度はB/s。 */
export interface BytecodeProgress {
    /**
     * ヘッダー・PC一覧を除いた元のバイトコード全体のバイト数。
     */
    readonly totalBytes: number;
    /**
     * 書込みAPIが完了したコード部分のバイト数。機器側の検証済み量とは区別する。
     */
    readonly sentBytes: number;
    /**
     * 転送開始から現在までのコード送信量を時間で割った速度（B/s）。
     */
    readonly bytesPerSecond: number;
    /**
     * 接続または転送の進行段階。
     */
    readonly phase: "sending" | "validating" | "complete";
}


/**
 * 転送上限・version=7ヘッダー・本体型表・文字列領域を検査する。全命令の検証は受信側で行う。
 * @param bytes 生成済みのイメージ。
 * @throws {Error} 形式・型・長さが不正な場合。
 */
export function checkBytecodeTransfer(bytes: Uint8Array): void {
    if (bytes.byteLength < bytecodeHeaderLength || bytes.byteLength > bytecodeTransfer.maxLength) {
        throw new RangeError(`バイトコード全体は${bytecodeHeaderLength}〜${bytecodeTransfer.maxLength}バイトにしてください。`);
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint16(2, true) !== bytecodeVersion) {
        throw new Error("バイトコードはversion=7だけに対応しています。");
    }
    const headerLength = bytecodeHeaderLength;
    const functionRecordLength = bytecodeFunctionRecordLength;
    const codeLength = view.getUint32(8, true);
    const stringCount = view.getUint16(16, true);
    const dataLength = view.getUint32(20, true);
    const functionCount = view.getUint16(6, true);
    const typeCount = view.getUint16(56, true);
    const typeLength = view.getUint32(60, true);
    const typeOffset = headerLength + functionCount * functionRecordLength;
    const codeOffset = typeOffset + typeLength;
    const tableOffset = codeOffset + codeLength;
    const dataOffset = tableOffset + stringCount * bytecodeStringRecordLength;
    if (view.getUint16(0, true) !== bytecodeSignature
        || view.getUint16(12, true) !== 0 || view.getUint16(14, true) !== 6
        || view.getUint16(18, true) !== 6 || view.getUint16(58, true) > view.getUint16(4, true)
        || typeLength < typeCount * bytecodeTypeRecordLength
        || codeLength < 1 || codeLength > 65536
        || bytes.byteLength !== dataOffset + dataLength) {
        throw new Error("バイトコードのヘッダーまたは長さが不正です。");
    }
    const typeIds = new Set<number>();
    let fieldOffset = typeCount * bytecodeTypeRecordLength;
    let previousId = 0;
    for (let index = 0; index < typeCount; index++) {
        const record = typeOffset + index * bytecodeTypeRecordLength;
        const id = view.getUint16(record, true);
        const bytes = view.getUint16(record + 2, true) * 4;
        const kind = view.getUint8(record + 8);
        const rank = view.getUint8(record + 9);
        if (id <= previousId || view.getUint32(record + 4, true) !== fieldOffset || bytes > typeLength - fieldOffset
            || view.getUint8(record + 11) !== 0 || view.getUint16(record + 14, true) !== 0 || kind > 3
            || (kind === 0 ? rank !== 0 : rank < 1 || rank > 4 || bytes !== 0)) {
            throw new Error("本体型表のID・配置・長さが不正です。");
        }
        typeIds.add(id);
        previousId = id;
        fieldOffset += bytes;
    }
    if (fieldOffset !== typeLength) {
        throw new Error("本体フィールド表の長さが一致しません。");
    }
    for (let index = 0; index < typeCount; index++) {
        const record = typeOffset + index * bytecodeTypeRecordLength;
        const tag = view.getUint8(record + 10);
        const id = view.getUint16(record + 12, true);
        if (view.getUint8(record + 8) === 3
            ? ![3, 7, 8].includes(tag) || (tag === 3 ? id !== 0 : id === 0) || tag === 8 && !typeIds.has(id)
            : tag !== 0 || id !== 0) {
            throw new Error("object配列の要素型・参照先が不正です。");
        }
    }
    for (let offset = typeCount * bytecodeTypeRecordLength; offset < typeLength; offset += 4) {
        const kind = view.getUint8(typeOffset + offset);
        const flags = view.getUint8(typeOffset + offset + 1);
        const id = view.getUint16(typeOffset + offset + 2, true);
        if (![1, 2, 3, 6, 7, 8].includes(kind) || (flags & ~3) !== 0 || ([7, 8].includes(kind) ? id === 0 : id !== 0)
            || kind === 8 && !typeIds.has(id)) {
            throw new Error("本体フィールドの型・権限が不正です。");
        }
    }
    for (let index = 0; index < functionCount; index++) {
        const recordOffset = headerLength + index * functionRecordLength;
        const args = view.getUint16(recordOffset + 4, true);
        const locals = view.getUint16(recordOffset + 6, true);
        const roots = view.getUint16(recordOffset + 10, true);
        if (view.getUint16(recordOffset + 8, true) === 0 || roots < args || roots > args + locals) {
            throw new Error("バイトコードの関数表の戻り値スロット数または根の数が不正です。");
        }
    }
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let expectedOffset = 0;
    for (let id = 0; id < stringCount; id++) {
        const recordOffset = tableOffset + id * bytecodeStringRecordLength;
        const offset = view.getUint32(recordOffset, true);
        const length = view.getUint32(recordOffset + 4, true);
        if (offset !== expectedOffset || offset > dataLength || length > dataLength - offset) {
            throw new Error("バイトコードの文字列表の範囲または連続性が不正です。");
        }
        try {
            decoder.decode(bytes.subarray(dataOffset + offset, dataOffset + offset + length));
        }
        catch {
            throw new Error("バイトコードの文字列データがUTF-8として不正です。");
        }
        expectedOffset += length;
    }
    if (expectedOffset !== dataLength) {
        throw new Error("バイトコードの文字列データ長が文字列表と一致しません。");
    }
}

/**
 * コードとPC一覧を同じ生成結果から一括転送する。フレームはversion=3、Bundleはversion=2。
 * 旧版は非対応。配置・操作・結果番号はwire.protoを正本とし、生成codecで読み書きする。
 * BEGIN/DATA/COMMITは同じ転送IDと単調増加する連番を使い、positionは連続バイト位置とする。
 * 本体はBundleHeader、コード、偶数位置へのパディング、行PC列、ステップPC列の順。
 * 下位通信の誤り検出に任せ、CRCと自動再送は持たない。失敗・切断はその転送を終了する。
 * ESP32は全長と受信位置、コード・全PCの妥当性を確認してから保持する。
 * 開始フラグがあればPC設定とVM初期化後にStartedを返し、なければReadyを返す。
 * Resultのrevisionとコード長をReceiptへ渡す。開始受付は実行終了を表さない。
 * BLEのframe上限はResultから取得し、Wi-Fiは生成した上限を使う。
 * 取消・停止・切断の扱いは呼出元の所有者が管理する。
 *
 * 進捗sentBytesは書込みAPI完了済みコード量（ESP32確認量ではない）。BEGIN直前から計測しコード量/秒をB/sで表示する。
 * PC・ヘッダーの量を除き時間には全送信・最終Read・キュー待ちを含む。250ms間隔、開始・検証待ち・完了は即時通知。
 * 完了速度は固定。切断・失敗・次回転送・切替で初期化し、保存・コピーしない。模擬テストは従来の指定で実行しない。
 */
export async function uploadBytecode(
    input: Uint8Array, transferId: number, channel: BytecodeChannel,
    run: <T>(operation: () => Promise<T>) => Promise<T>, check: () => void,
    onProgress?: (progress: BytecodeProgress) => void, deployment?: BytecodeDeployment
): Promise<BytecodeReceipt> {
    checkBytecodeTransfer(input);
    const bytes = input.slice();
    const list = (pcs: readonly number[], max: number): number[] => {
        const sorted = [...new Set(pcs)].sort((a, b) => a - b);
        if (sorted.length > max || sorted.some(pc => !Number.isInteger(pc) || pc < 0 || pc > 65535)) {
            throw new RangeError("デバッグ用PC一覧が範囲外です。");
        }
        return sorted;
    };
    const breakpoints = list(deployment?.breakpoints ?? [], wire.wireLimits.ProgramBundle.breakpoints);
    const stepPcs = list(deployment?.stepPcs ?? [], wire.wireLimits.ProgramBundle.points);
    const pcOffset = wire.wireLayouts.BundleHeader.byteLength + bytes.byteLength + bytes.byteLength % 2;
    const bundle = new Uint8Array(pcOffset + (breakpoints.length + stepPcs.length) * 2);
    const header = new DataView(bundle.buffer);
    wire.writeBundleHeader(header, 0, { signature: wire.wireDefaults.BundleHeader.signature, version: wire.wireDefaults.BundleHeader.version, flags: deployment?.start ? 1 : 0,
        length: bytes.byteLength, breakpoints: breakpoints.length, points: stepPcs.length });
    bundle.set(bytes, wire.wireLayouts.BundleHeader.byteLength);
    [...breakpoints, ...stepPcs].forEach((pc, index) => wire.writePc(header, pcOffset + index * wire.wireLayouts.Pc.byteLength, { value: pc }));
    const frameLength = channel.packetLength;
    if (!Number.isInteger(frameLength) || frameLength < 20 || frameLength > bytecodeTransfer.packetLength) {
        throw new Error("転送サイズが不正です。ファームウェアを更新して再接続してください。");
    }
    let sequence = 0;
    const send = async (operation: number, position: number, payload: Uint8Array = new Uint8Array()): Promise<void> => {
        const packet = wire.encodeTransferHeader({ version: bytecodeTransfer.version, op: operation, transfer: transferId,
            sequence: ++sequence, position }, payload);
        await run(async () => {
            check();
            await channel.write(packet);
            check();
        });
    };
    const startedAt = performance.now();
    let lastReportedAt = startedAt;
    const report = (sentBytes: number, phase: BytecodeProgress["phase"], force = false): void => {
        check();
        const now = performance.now();
        if (!force && now - lastReportedAt < 250) {
            return;
        }
        lastReportedAt = now;
        const elapsedMs = now - startedAt;
        onProgress?.({ totalBytes: bytes.byteLength, sentBytes,
            bytesPerSecond: elapsedMs > 0 ? sentBytes * 1000 / elapsedMs : 0, phase });
    };
    report(0, "sending", true);
    await send(bytecodeTransfer.begin, bundle.length);
    const chunkLength = frameLength - bytecodeTransfer.headerLength;
    await forWireChunks(bundle, chunkLength, check, async (chunk, offset) => {
        await send(bytecodeTransfer.data, offset, chunk);
        report(Math.max(0, Math.min(bytes.byteLength, offset + chunk.length - wire.wireLayouts.BundleHeader.byteLength)), "sending");
    });
    report(bytes.byteLength, "validating", true);
    await send(bytecodeTransfer.commit, bundle.length);
    const deadline = performance.now() + 10000;
    while (performance.now() < deadline) {
        check();
        const reply = await run(() => channel.readResult());
        check();
        const result = wire.readTransferResult(reply);
        if (reply.byteLength !== bytecodeTransfer.resultLength || result.version !== bytecodeTransfer.version) {
            throw new Error("一括転送Resultが不正です。ファームウェアを更新してください。");
        }
        if (result.transfer === transferId) {
            const code = result.code;
            if (code !== wire.wireValues.TransferCode.Ok) {
                throw new Error(`ESP32のPython転送: ${wire.wireMessages.TransferCode[code] ?? `code=${code}`}`);
            }
            const expected = deployment?.start ? bytecodeTransfer.started : bytecodeTransfer.ready;
            if (result.state === expected && result.op === bytecodeTransfer.commit) {
                if (result.received !== bundle.length || result.revision === 0) {
                    throw new Error("ESP32のPython保持結果が一致しません。");
                }
                report(bytes.byteLength, "complete", true);
                return { byteLength: bytes.byteLength, revision: result.revision };
            }
        }
        await new Promise<void>(resolve => setTimeout(resolve, 20));
    }
    throw new Error("ESP32のPython検証・開始結果がタイムアウトしました。");
}
