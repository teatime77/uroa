/**
 * Python一括転送version=3の中心契約。バイナリversion=7だけを扱う。形式はpython/bytecode.tsを参照する。
 * control-connection.tsがキュー・期限・計測、device-connection.tsが所有権・表示・監視、
 * python-block.tsが同一生成のコードとPC一覧、ESP32のbytecode_receiver.cppが検証、main.cppが開始を担当する。
 * フレーム・Bundle・Resultと転送の接続表はwire.protoから生成し、段階転送・結果待ちはwire-transfer.tsを共有する。
 * 通信CRCと再送は持たず、連番・位置・確定結果と開始順序を管理する。
 * Receiptは同じ接続のprogramRevisionと長さを保持し、コードのハッシュは持たない。
 */
import { uploadWire, waitWireResult } from "./wire-transfer";
import * as wire from "./device-wire.generated";
import { bytecodeHeaderLength, bytecodeMaxLength, bytecodeVersion } from "../python/bytecode.js";

/** 一括転送の上限。BLEの実サイズはResultから決定する。 */
export const bytecodeTransfer = {
    version: wire.wireDefaults.TransferHeader.version, maxLength: bytecodeMaxLength,
    packetLength: wire.wireLayouts.TransferHeader.byteLength + wire.wireLimits.ProgramFrame.payload,
    resultLength: wire.wireLayouts.TransferResult.byteLength,
    timeoutMs: 2500,
    commit: wire.wireValues.TransferOperation.Commit,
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
 * 共通入口ControlConnection.sendBytecode()だけで転送長・対応版を検査する。
 * 型表・関数表・文字列表・UTF-8・命令／PCの詳細検証はESP32が採用前に行う。
 * @param bytes 生成済みのイメージ。
 * @throws {Error} 長さまたは対応版が不正な場合。
 */
export function checkBytecodeTransfer(bytes: Uint8Array): void {
    if (bytes.byteLength < bytecodeHeaderLength || bytes.byteLength > bytecodeTransfer.maxLength) {
        throw new RangeError(`バイトコード全体は${bytecodeHeaderLength}〜${bytecodeTransfer.maxLength}バイトにしてください。`);
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint16(2, true) !== bytecodeVersion) {
        throw new Error("バイトコードはversion=7だけに対応しています。");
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
 * inputはControlConnectionが入口で検査・コピーして所有する不変の転送対象を借用する。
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
    const bytes = input;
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
    await uploadWire(bundle, frameLength, wire.uploadLayouts.Program, send, check, (sent, phase) => {
        report(Math.max(0, Math.min(bytes.byteLength, sent - wire.wireLayouts.BundleHeader.byteLength)), phase, phase === "validating");
    });
    return waitWireResult(() => run(() => channel.readResult()), reply => {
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
        return undefined;
    }, check, 10000, 20);
}
