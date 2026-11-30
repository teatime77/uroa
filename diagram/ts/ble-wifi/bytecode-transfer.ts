/**
 * コード・行PC・ステップPCを含むバンドルの作成と進捗表示。
 * 配置はwire.protoの生成codec、分割・応答待ち・期限はrpc/Rpcが担当する。
 * ESP32のProgramServiceが命令とPCを検証し、サービスが開始指定を適用する。
 */
import * as wire from "./device-wire.generated";
import { rpcMethods } from "./device-rpc.generated";
import { bytecodeHeaderLength, bytecodeMaxLength, bytecodeVersion } from "../python/bytecode.js";
import type { ControlConnection } from "./control-connection";
import * as codec from "../protocol/protocol-codec.generated";
/** 一括転送の上限。BLEの実サイズはResultから決定する。 */
export const bytecodeTransfer = {
    version: wire.wireDefaults.TransferHeader.version, maxLength: bytecodeMaxLength,
    packetLength: wire.wireLayouts.TransferHeader.byteLength + wire.wireLimits.ProgramFrame.payload,
} as const;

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
     * 相手が受け付けたコード部分のバイト数。命令の意味検証とは区別する。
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
 * バンドルを1領域へ組み、分割・進捗ACK・確定は共通Rpcへ任せる。
 * 進捗は相手が受け付けたコード部分の量。開始結果はVM初期化までを表す。
 */
export async function uploadBytecode(input: Uint8Array, connection: ControlConnection, signal?: AbortSignal,
    progress?: (value: BytecodeProgress) => void, deployment?: BytecodeDeployment): Promise<BytecodeReceipt> {
    const list = (pcs: readonly number[], maximum: number) => {
        const result = [...new Set(pcs)].sort((a, b) => a - b);
        if (result.length > maximum || result.some(pc => !Number.isInteger(pc) || pc < 0 || pc > 65535)) {
            throw new RangeError("デバッグ用PC一覧が範囲外です。");
        }
        return result;
    };
    const breakpoints = list(deployment?.breakpoints ?? [], wire.wireLimits.ProgramBundle.breakpoints);
    const points = list(deployment?.stepPcs ?? [], wire.wireLimits.ProgramBundle.points);
    const beginLength = wire.wireLayouts.TransferHeader.byteLength;
    const pcOffset = wire.wireLayouts.BundleHeader.byteLength + input.length + input.length % 2;
    const total = pcOffset + (breakpoints.length + points.length) * wire.wireLayouts.Pc.byteLength;
    const bytes = new Uint8Array(beginLength + total);
    const view = new DataView(bytes.buffer);
    codec.encodeTransferHeader({ version: wire.wireDefaults.TransferHeader.version,
        op: wire.wireValues.TransferOperation.Begin, transfer: 0, sequence: 0, position: total },
        { data: bytes, capacity: beginLength, length: 0 });
    wire.writeBundleHeader(view, beginLength, { signature: wire.wireDefaults.BundleHeader.signature,
        version: wire.wireDefaults.BundleHeader.version, flags: deployment?.start ? 1 : 0,
        length: input.length, breakpoints: breakpoints.length, points: points.length });
    bytes.set(input, beginLength + wire.wireLayouts.BundleHeader.byteLength);
    [...breakpoints, ...points].forEach((pc, index) => wire.writePc(view,
        beginLength + pcOffset + index * wire.wireLayouts.Pc.byteLength, { value: pc }));
    const started = performance.now();
    let last = started;
    const report = (received: number, phase: BytecodeProgress["phase"], force = false) => {
        const now = performance.now();
        if (!force && now - last < 250) {
            return;
        }
        last = now;
        const sentBytes = Math.max(0, Math.min(input.length, received - wire.wireLayouts.BundleHeader.byteLength));
        progress?.({ totalBytes: input.length, sentBytes, phase,
            bytesPerSecond: now > started ? sentBytes * 1000 / (now - started) : 0 });
    };
    report(0, "sending", true);
    const method = rpcMethods["program.upload"];
    const result = await connection.request({ service: method.serviceId, method: method.methodId,
        object: 0, expectsResult: true }, bytes, signal, 0, undefined,
        (received, whole) => report(received, received === whole ? "validating" : "sending", received === whole));
    report(total, "complete", true);
    return { byteLength: input.length, revision: wire.readTransferResult(result).revision };
}
