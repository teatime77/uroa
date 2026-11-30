/**
 * UIのPromiseと共通Rpcをつなぐ接続単位の入口。
 * 送信待ち列・応答の照合・分割・期限はRpc、物理I/OはControlTransportが所有する。
 * このファイルは完了をPromiseへ渡し、表示・取消・heartbeatを扱う。独自の応答期限を作らない。
 */
import { Rpc } from "../rpc/rpc";
import { ControlTransport as Transport, TransportState } from "../transport/control-transport";
import { ProtocolChannelId as Channel } from "../protocol/protocol-constants.generated";
import type { RpcContext, RpcByteView, RpcMethod, RpcCompletion } from "../rpc/rpc-types";
import { RpcCode as Code } from "../rpc/rpc-types";
import { RpcError, RpcCode, type RpcCallOptions } from "./rpc-client";
import { createInternalControlCalls } from "./device-control.generated";
import { decodeStatusPacket as parseStatus } from "./device-rpc-codec.generated";
import { type StatusPacket } from "./device-rpc.generated";
import { parseDeviceTelemetry, type DeviceRegistration, type DeviceTelemetry } from "./device-telemetry";
import { encodeDeviceInfoRecords } from "./device-wire.generated";
import { checkBytecodeTransfer, uploadBytecode, type BytecodeDeployment, type BytecodeProgress, type BytecodeReceipt } from "./bytecode-transfer";
import type { BLEControlTransport } from "./ble-control-transport";
import type { RobotWifi } from "./robot-wifi";
import { rpcMethods } from "./device-rpc.generated";
import { encodeProvisionFrame, wireValues } from "./device-wire.generated";
import type { ProvisionInfo, WifiNetwork } from "./robot-wifi";
import { ByteReceiver } from "../rpc/byte-receiver";
import { Protocol } from "../protocol/protocol";

/** 準備済みの物理driver。接続の選択と認証は所有元が担当する。 */
export type ControlTransport = BLEControlTransport | RobotWifi;
/** 既存UIの通知分類。 */
export type ControlPacketKind = "status" | "telemetry";
/** 機能側の世代と表示を結ぶ。 */
export interface ControlCallContext {
    skip?: boolean;
    isCurrent?: () => boolean;
    accepted?: () => void;
    failed?: (error: unknown) => void;
}
/** 通信を解釈した後の機能への通知。 */
interface ControlCallbacks {
    status(data: StatusPacket): void;
    telemetry(data: DeviceTelemetry): void;
    failed(error: Error): void;
}
/** Promiseへ戻すための待機。通信の状態と期限は重複して保持しない。 */
interface Waiting {
    resolve(value: DataView): void;
    reject(error: unknown): void;
    check?: () => void;
    release(): void;
}

/** 接続中だけtickを回し、生成した機能呼出しを一つのRpcへ渡す。 */
export class ControlConnection {
    /** 生成した共有STREAM等の内部入口。 */
    readonly internalCalls = createInternalControlCalls(this);
    /** bindだけが更新する共通Rpc。呼出元は現在の接続中だけ参照する。 */
    rpc = new Rpc();
    /** 一件の物理I/Oを所有する共通transport。 */
    private io = new Transport();
    /** 現在採用している接続済みdriver。 */
    private driver?: ControlTransport;
    /** 共通Rpcを進める予約。 */
    private timer?: ReturnType<typeof setInterval>;
    /** 機器の安全停止に対応するPING送信周期。 */
    private heartbeat?: ReturnType<typeof setInterval>;
    /** 共通Rpcの完了をPromiseへ戻す対応。通信状態は持たない。 */
    private waiting = new Map<number, Waiting>();
    /** 接続終了時に解除する購読。 */
    private listeners = new Set<() => void>();
    /** 実行nonceごとのWorker配送先。 */
    private remote = new Map<number, (context: RpcContext, body: RpcByteView) => Code>();
    /** 要求IDごとの表示用進捗通知。 */
    private progress = new Map<number, (received: number, total: number) => void>();
    /** 旧GATTの終了を見届ける間だけ保持する予約。 */
    private draining = new Map<Transport, ReturnType<typeof setInterval>>();

    /** 機器所有元の表示・状態通知へ束縛する。 */
    constructor(private readonly callbacks: ControlCallbacks) {
    }

    /** 認証済みdriverを採用する。前接続の要求は新接続へ持ち越さない。 */
    bind(driver: ControlTransport): void {
        this.close();
        this.driver = driver;
        this.io = new Transport();
        this.rpc = new Rpc();
        const rpc = this.rpc;
        const transport = this.io;
        this.io.begin(driver.kind === "ble" ? { ble: driver } : { wifi: driver }, {
            received: (channel, bytes, session) => rpc.enqueue(channel, bytes, session),
            sent: (id, code, session) => rpc.sent(id, code, session),
            changed: (state, session) => {
                if (state === TransportState.Stopped) {
                    clearInterval(this.draining.get(transport));
                    this.draining.delete(transport);
                    return;
                }
                if (state !== TransportState.Ready) {
                    rpc.invalidate(session);
                    if (this.driver && this.io === transport) {
                        this.callbacks.failed(new RpcError(RpcCode.Unavailable, "機器の接続が切れました。"));
                    }
                }
            },
        });
        this.io.tick(performance.now());
        this.rpc.begin(this.io, {
            dispatch: (_rpc, context, body) => this.remote.get(context.run)?.(context, body) ?? Code.Unavailable,
            progress: (id, received, total) => this.progress.get(id)?.(received, total),
            urgentStop: Protocol.priorityStop,
        });
        this.subscribe(Channel.Status, bytes => this.callbacks.status(parseStatus(view(bytes))));
        this.subscribe(Channel.Telemetry, bytes => this.callbacks.telemetry(parseDeviceTelemetry(view(bytes))));
        this.timer = setInterval(() => this.tick(), 10);
    }

    /** Rpcの完了をPromiseへ戻す。取消条件もここで共通に確認する。 */
    private tick(): void {
        for (const [id, waiting] of this.waiting) {
            try {
                waiting.check?.();
            }
            catch {
                this.rpc.cancelRequest(id);
            }
        }
        this.rpc.tick(performance.now());
        const completion = {} as RpcCompletion;
        while (this.rpc.takeResult(completion)) {
            const waiting = this.waiting.get(completion.id);
            if (!waiting) {
                continue;
            }
            this.waiting.delete(completion.id);
            this.progress.delete(completion.id);
            waiting.release();
            if (completion.code === Code.Ok) {
                waiting.resolve(view(completion.payload));
            }
            else {
                const error = new RpcError(codeName(completion.code), `機器のRPCに失敗しました（${completion.code}/${completion.deviceCode}）。`, completion.deviceCode);
                waiting.reject(error);
                if (completion.code === Code.DeadlineExceeded || completion.code === Code.Unavailable) {
                    this.callbacks.failed(error);
                }
            }
        }
    }

    /** 所有領域をRpcへ移し、完了を待つ。 */
    request(method: RpcMethod, bytes: Uint8Array, signal?: AbortSignal, run = 0, check?: () => void,
        progress?: (received: number, total: number) => void): Promise<DataView> {
        signal?.throwIfAborted();
        check?.();
        const accepted = this.rpc.request(method, { data: bytes, length: bytes.length }, run);
        if (accepted.code !== Code.Ok) {
            return Promise.reject(new RpcError(codeName(accepted.code), "機器のRPCを開始できません。"));
        }
        return new Promise((resolve, reject) => {
            if (progress) {
                this.progress.set(accepted.id, progress);
            }
            const abort = () => this.rpc.cancelRequest(accepted.id);
            signal?.addEventListener("abort", abort, { once: true });
            this.waiting.set(accepted.id, { resolve, reject, check,
                release: () => signal?.removeEventListener("abort", abort) });
        });
    }

    /** ACKに続くDataも共通Rpcを通す。受信器の最終領域へ直接蓄積する。 */
    private selected(channel: number, bytes: Uint8Array, dataChannel: number, receiver: ByteReceiver,
        position: number, length: number, check: () => void): Promise<DataView> {
        check();
        const accepted = this.rpc.requestSelected({ service: 0, method: channel, object: 0, expectsResult: true },
            { data: bytes, length: bytes.length }, 0, receiver, dataChannel, position, length);
        if (accepted.code !== Code.Ok) {
            return Promise.reject(new RpcError(codeName(accepted.code), "データ取得要求を開始できません。"));
        }
        return new Promise((resolve, reject) => {
            this.waiting.set(accepted.id, { resolve, reject, check, release: () => {} });
        });
    }

    /**
     * 一般的な選択Readを共通uint8受信器で完成させる。機能は生成した選択要求だけを渡す。
     * データ型による期限を持たず、全チャンクで同じ転送無進捗を使う。
     */
    async download(total: number, maximum: number, chunkBytes: number, controlChannel: number, dataChannel: number,
        select: (offset: number) => Uint8Array, check: () => void): Promise<Uint8Array> {
        const receiver = new ByteReceiver();
        if (receiver.begin(total, maximum, performance.now()) !== Code.Ok) {
            throw new RangeError("受信するデータ長が範囲外です。");
        }
        while (receiver.received < total) {
            const position = receiver.received;
            const length = Math.min(chunkBytes, total - position);
            await this.selected(controlChannel, select(position), dataChannel, receiver, position, length, check);
        }
        check();
        if (receiver.commit() !== Code.Ok) {
            throw new Error("データ全体を受信できませんでした。");
        }
        const result = { data: undefined as Uint8Array | undefined, length: 0 };
        receiver.release(result);
        return result.data ?? new Uint8Array();
    }

    /** 生成した単一フレームを共通要求へ渡す。 */
    call(channel: number, bytes: Uint8Array, signal?: AbortSignal, check?: () => void): Promise<DataView> {
        return this.request({ service: 0, method: channel, object: 0, expectsResult: true }, bytes, signal, 0, check);
    }

    /** 通知の検査・Read間隔・NotifyはRpc/transportへ任せる。 */
    subscribe(channel: number, listener: (bytes: RpcByteView) => void): () => void {
        const rpc = this.rpc;
        const accepted = rpc.subscribe(channel, { receive: (_context, body) => {
            try {
                listener(body);
            }
            catch (error) {
                this.callbacks.failed(error instanceof Error ? error : new Error(String(error)));
            }
        } });
        if (accepted.code !== Code.Ok) {
            throw new RpcError(codeName(accepted.code), "通知を購読できません。");
        }
        const release = () => {
            rpc.unsubscribe(accepted.id);
            this.listeners.delete(release);
        };
        this.listeners.add(release);
        return release;
    }

    /** 実行nonceに対応するWorker配送先を登録する。 */
    bindRemote(run: number, listener: (context: RpcContext, body: RpcByteView) => Code): () => void {
        this.remote.set(run, listener);
        return () => this.remote.delete(run);
    }

    /** 設定JSONも共通uint8転送を使う。資格情報を含む送信領域は完了後に消去する。 */
    async configureWifi(data: object, signal: AbortSignal): Promise<ProvisionInfo & { pages?: number; networks?: WifiNetwork[] }> {
        const body = new TextEncoder().encode(JSON.stringify(data));
        const header = encodeProvisionFrame({ op: wireValues.ProvisionOperation.Reset });
        const bytes = new Uint8Array(header.length + body.length);
        bytes.set(header);
        bytes.set(body, header.length);
        body.fill(0);
        const method = rpcMethods["wifi.info"];
        try {
            const result = await this.request({ service: method.serviceId, method: method.methodId, object: 0,
                expectsResult: true }, bytes, signal);
            const reply = JSON.parse(new TextDecoder().decode(result));
            if (reply.error) {
                throw new Error("Wi-Fi設定に失敗しました。入力または機器の状態を確認してください。");
            }
            return reply;
        }
        finally {
            bytes.fill(0);
        }
    }

    /** 接続終了時に購読・Promise・タイマーを解放する。物理切断は所有元が担当する。 */
    close(message = "機器の接続が切れました。"): void {
        const wasBound = this.driver !== undefined;
        this.driver = undefined;
        clearInterval(this.timer);
        this.timer = undefined;
        this.stopHeartbeat();
        for (const release of [...this.listeners]) {
            release();
        }
        this.rpc.invalidate(this.io.currentSession());
        this.io.stop();
        // 開始済みGATTの終了だけ旧transportが見届ける。新しい接続とはI/Oを共有しない。
        if (wasBound) {
            const old = this.io;
            const timer = setInterval(() => old.tick(performance.now()), 10);
            this.draining.set(old, timer);
        }
        for (const waiting of this.waiting.values()) {
            waiting.release();
            waiting.reject(new RpcError(RpcCode.Unavailable, message));
        }
        this.waiting.clear();
        this.remote.clear();
        this.progress.clear();
    }

    /** 機器一覧は内容確認用の追加ACKを持たず、書込み受付までを待つ。 */
    async sendDeviceInfo(registrations: readonly DeviceRegistration[]): Promise<void> {
        const bytes = encodeDeviceInfoRecords(registrations);
        await this.request({ service: 0, method: Channel.DeviceInfo, object: 0, expectsResult: false }, bytes);
    }

    /** コードとPCを1領域へ組み、共通uint8転送へ渡す。 */
    sendBytecode(input: Uint8Array, signal?: AbortSignal, progress?: (value: BytecodeProgress) => void,
        deployment?: BytecodeDeployment): Promise<BytecodeReceipt> {
        checkBytecodeTransfer(input);
        return uploadBytecode(input, this, signal, progress, deployment);
    }

    /** 型付き生成呼出しからの通常指令。採用後に機能の状態を更新する。 */
    async exchange<Result>(encode: (sequence: number) => Uint8Array, result: (status: StatusPacket) => Result,
        context: ControlCallContext, options?: RpcCallOptions,
        _diagnostic?: { operation: string; channel: number; value: number; duration: number }): Promise<Result> {
        const check = () => {
            if (options?.isCurrent?.() === false || context.isCurrent?.() === false) {
                throw new DOMException("機器操作を取り消しました。", "AbortError");
            }
        };
        const status = await this.call(Channel.Command, encode(0), options?.signal, check);
        check();
        const value = result(parseStatus(status));
        context.accepted?.();
        return value;
    }

    /** 機器の安全停止用heartbeat。結果期限とは別の送信周期。 */
    startHeartbeat(ping: () => Promise<void>): void {
        this.stopHeartbeat();
        this.heartbeat = setInterval(() => {
            void ping().catch(error => this.callbacks.failed(error instanceof Error ? error : new Error(String(error))));
        }, 1500);
    }

    /** 設定中・切断時にheartbeatだけを停止する。 */
    stopHeartbeat(): void {
        clearInterval(this.heartbeat);
        this.heartbeat = undefined;
    }
}

/** 部分領域のoffsetを保持したまま既存の型付きcodecへ渡す。 */
export function view(bytes: RpcByteView): DataView {
    const data = bytes.data ?? new Uint8Array();
    return new DataView(data.buffer, data.byteOffset, bytes.length);
}

/** 共通番号を既存UIのエラー分類へ変換する。 */
function codeName(code: Code): RpcCode {
    const names = { [Code.Cancelled]: RpcCode.Cancelled, [Code.DeadlineExceeded]: RpcCode.DeadlineExceeded,
        [Code.Unavailable]: RpcCode.Unavailable, [Code.Unsupported]: RpcCode.Unsupported,
        [Code.InvalidArgument]: RpcCode.InvalidArgument, [Code.Busy]: RpcCode.Busy, [Code.Device]: RpcCode.Device };
    return names[code as keyof typeof names] ?? RpcCode.Internal;
}
