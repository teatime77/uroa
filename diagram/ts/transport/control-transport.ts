/**
 * 両端共通の接続識別と一件のI/O。生成した経路表からGATT／HTTPを選ぶ。
 * ブラウザーでは取得・Read/Write・Notify開始を直列化し、送信終了と受信をtickからRpcへ渡す。
 * 機器選択・認証と物理接続はdriverが担当する。RPCの待ち列・照合・期限を重複して持たない。
 */
import { RpcCode } from "../protocol/protocol-types";
import { Protocol } from "../protocol/protocol";
import * as codec from "../protocol/protocol-codec.generated";
import type { ProtocolChannel } from "../protocol/protocol-types";
import { ControlSource, TransportState } from "./transport-types";
import type { RpcByteView } from "../protocol/protocol-types";
import type { ControlSession, TransportCallbacks, TransportConfig, TransportOperation } from "./transport-types";
export type { ControlSession, TransportCallbacks, TransportConfig, TransportOperation } from "./transport-types";
export { ControlSource, TransportState } from "./transport-types";

/** 接続・操作権・世代を照合し、一件ずつのI/Oと受信通知を担当する。 */
export class ControlTransport {
    /** 準備済みdriverの参照。停止まで保持する。 */
    private config: TransportConfig | undefined;
    /** RpcへのI/O通知先。 */
    private callbacks: TransportCallbacks | undefined;
    /** 現在の経路と世代の値。 */
    private session: ControlSession = { source: ControlSource.Ble, generation: 0 };
    /** この経路がI/Oを受け付けられるか。 */
    private ready = false;
    /** 開始済みI/Oの終了を待っているか。 */
    private stopping = false;
    /** 物理I/Oに失敗して再接続が必要か。 */
    private failed = false;
    /** ローカルI/Oの採番。相手へは送らない。 */
    private nextId = 0;
    /** driverが借用中の一件。 */
    private io: { id: number; session: ControlSession; code?: RpcCode } | undefined;
    /** 窓口ごとのNotify解除と次のRead時刻。RPC期限とは分ける。 */
    private watches = new Map<number, { session: ControlSession; next: number; dispose?: () => void }>();

    /** I/Oを開始しない共通transportを作る。 */
    constructor() {
    }

    /**
     * 準備済みdriverと通知先を束縛する。
     * @param config BLE／Wi-Fiの参照。機器選択やSSID・秘密情報の保存はここで行わない。
     * @param callbacks 稼働中保持する受信・送信終了・接続変更の通知先。
     * @returns 準備の受付結果。物理接続や相手の応答を同期的に待たない。
     */
    begin(config: TransportConfig, callbacks: TransportCallbacks): RpcCode {
        if (this.config || this.io) {
            return RpcCode.Busy;
        }
        this.config = config;
        this.callbacks = callbacks;
        this.stopping = false;
        this.failed = false;
        this.session = { source: ControlSource.Ble, generation: this.session.generation + 1 };
        return RpcCode.Ok;
    }

    /**
     * 受信の有効化、Read取得、送信終了と接続通知を有限量だけ進める。
     * I/O完了の周回は次のReadを始めず、Rpcに送信の順番を渡す。
     * Readに取得周期以上かかっても送信を塞がず、読み取り先も順番に回す。
     * @param now 単調増加時刻。単位はms。RPCの期限はここで重複計測しない。
     */
    tick(now: number): void {
        if (!this.config || !this.callbacks) {
            return;
        }
        const operation = this.io;
        const completed = operation?.code !== undefined;
        if (completed) {
            this.io = undefined;
            if (operation.id !== 0) {
                this.callbacks.sent(operation.id, operation.code!, operation.session);
            }
        }
        if (this.stopping) {
            if (!this.io) {
                const callbacks = this.callbacks;
                this.ready = false;
                this.config = undefined;
                this.callbacks = undefined;
                callbacks.changed(TransportState.Stopped, { ...this.session }, RpcCode.Cancelled);
            }
            return;
        }
        const source = this.config.wifi?.connected ? ControlSource.Wifi : ControlSource.Ble;
        const connected = !this.failed && !!(source === ControlSource.Wifi ? this.config.wifi : this.config.ble)?.connected;
        if (connected !== this.ready || source !== this.session.source) {
            if (this.ready) {
                this.callbacks.changed(TransportState.Disconnected, { ...this.session }, RpcCode.Unavailable);
            }
            this.clearWatches();
            this.ready = connected;
            this.session = { source, generation: this.session.generation + 1 };
            if (connected) {
                this.callbacks.changed(TransportState.Ready, { ...this.session }, RpcCode.Ok);
            }
        }
        if (!this.ready || this.io || completed) {
            return;
        }
        for (const [channel, watch] of this.watches) {
            if (now < watch.next || !this.isCurrent(watch.session)) {
                continue;
            }
            const info = {} as ProtocolChannel;
            Protocol.channelInfo(channel, info);
            watch.next = now + (info.pollMs || 100);
            const operation = { id: 0, session: watch.session };
            this.io = operation;
            // 遅いReadでも、この窓口だけを繰り返さず、次の窓口へ順番を渡す。
            this.watches.delete(channel);
            this.watches.set(channel, watch);
            this.perform(operation, async () => {
                if (watch.session.source === ControlSource.Wifi) {
                    if (info.httpPath === "/events") {
                        if (!watch.dispose) {
                            watch.dispose = this.config!.wifi!.subscribePackets(data => {
                                if (data && this.watches.get(channel) === watch && this.isCurrent(watch.session) &&
                                    codec.eventChannel({ data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength), length: data.byteLength }) === channel) {
                                    this.receive(channel, data, watch.session);
                                }
                            });
                        }
                    }
                    else {
                        const data = await this.config!.wifi!.readChannel(info);
                        if (this.watches.get(channel) === watch) {
                            this.receive(channel, data, watch.session);
                        }
                    }
                }
                else {
                    const target = await this.config!.ble!.openChannel(channel);
                    if (this.watches.get(channel) !== watch || !this.isCurrent(watch.session)) {
                        return;
                    }
                    if (info.notifiable && !watch.dispose) {
                        const listener = () => {
                            if (target.value && this.watches.get(channel) === watch) {
                                this.receive(channel, target.value, watch.session);
                            }
                        };
                        target.addEventListener("characteristicvaluechanged", listener);
                        watch.dispose = () => target.removeEventListener("characteristicvaluechanged", listener);
                        await target.startNotifications();
                    }
                    // 最新センサー通知は再生しない。Readの初期値や旧登録列を新しいSTREAMへ混ぜない。
                    if (info.readable && !info.latest) {
                        const data = await target.readValue();
                        if (this.watches.get(channel) === watch) {
                            this.receive(channel, data, watch.session);
                        }
                    }
                }
            });
            break;
        }
    }

    /**
     * 現在の操作権を持つ経路と世代を取得する。
     * @returns driverの現在値から判定した識別。利用直前にisCurrentで再照合する。
     */
    currentSession(): ControlSession {
        return { ...this.session };
    }

    /**
     * 接続・操作権と受信時の識別を照合する。
     * @param session 利用する接続識別。
     * @returns 現在利用できる同じ経路・世代ならtrue。
     */
    isCurrent(session: ControlSession): boolean {
        const driver = session.source === ControlSource.Wifi ? this.config?.wifi : this.config?.ble;
        return this.ready && !this.stopping && !this.failed && !!driver?.connected &&
            session.source === this.session.source && session.generation === this.session.generation;
    }

    /**
     * 指定channelの利用条件と接続世代を照合する。
     * @param channel 生成した窓口。通常操作と認証済みBLE設定の利用条件を区別する。
     * @param session 利用する接続識別。
     * @returns 認証・必要な操作権・世代が有効ならtrue。設定窓口へ通常操作を迂回させない。
     */
    canUse(channel: number, session: ControlSession): boolean {
        const info = {} as ProtocolChannel;
        return Protocol.channelInfo(channel, info) === RpcCode.Ok && this.isCurrent(session) &&
            (session.source === ControlSource.Ble || info.httpPath.length > 0);
    }

    /**
     * 生成形式と現在のMTU等から、このchannelの上限を計算する。
     * @param channel ローカルchannel。
     * @param session 利用する接続識別。
     * @returns 今回送受信できる最大バイト数。利用不能なら0。
     */
    maxPayload(channel: number, session: ControlSession): number {
        const info = {} as ProtocolChannel;
        if (!this.canUse(channel, session) || Protocol.channelInfo(channel, info) !== RpcCode.Ok) {
            return 0;
        }
        return session.source === ControlSource.Ble ? Math.min(info.maximum, 244) : info.maximum;
    }

    /**
     * 一件の送信またはRead用公開を登録する。
     * @param channel 生成した送信先。GATT／HTTPの動作は経路表とdriverが決める。
     * @param bytes sent通知まで借用する最終フレーム。必要以上の全体コピーは作らない。
     * @param session 送信先の現接続。
     * @returns 即時受付結果とI/O番号。同時I/Oで受付できなければBusy。未開始要求はRpcが保持する。
     */
    send(channel: number, bytes: RpcByteView, session: ControlSession): TransportOperation {
        if (!this.canUse(channel, session)) {
            return { code: RpcCode.Unavailable, id: 0 };
        }
        if (this.io) {
            return { code: RpcCode.Busy, id: 0 };
        }
        if (!Number.isInteger(bytes.length) || bytes.length < 0 || bytes.length > this.maxPayload(channel, session) ||
            (bytes.length > 0 && (!bytes.data || bytes.length > bytes.data.byteLength))) {
            return { code: RpcCode.InvalidArgument, id: 0 };
        }
        const info = {} as ProtocolChannel;
        Protocol.channelInfo(channel, info);
        if (!info.writable) {
            return { code: RpcCode.Unsupported, id: 0 };
        }
        const operation = { id: ++this.nextId, session: { ...session } };
        this.io = operation;
        const data = bytes.data?.subarray(0, bytes.length) ?? new Uint8Array(0);
        this.perform(operation, async () => {
            if (!this.isCurrent(session)) {
                throw new Error("Connection changed");
            }
            if (session.source === ControlSource.Ble) {
                const target = await this.config!.ble!.openChannel(channel);
                if (!this.isCurrent(session)) {
                    throw new Error("Connection changed");
                }
                await target.writeValueWithResponse(data);
            }
            else {
                await this.config!.wifi!.writeChannel(info, data);
            }
        });
        return { code: RpcCode.Ok, id: operation.id };
    }

    /**
     * channelからの受信を有効化・解除する。
     * @param channel 生成した受信先。
     * @param enabled trueで開始、falseで解除。
     * @param session 対象の現接続。
     * @returns 受付結果。ブラウザではNotify／共通Read取得、ESP32では受信窓口へ接続する。
     */
    watch(channel: number, enabled: boolean, session: ControlSession): RpcCode {
        if (!enabled) {
            this.watches.get(channel)?.dispose?.();
            this.watches.delete(channel);
            return RpcCode.Ok;
        }
        if (!this.canUse(channel, session)) {
            return RpcCode.Unavailable;
        }
        const info = {} as ProtocolChannel;
        Protocol.channelInfo(channel, info);
        if (!info.readable && !info.notifiable) {
            return RpcCode.Unsupported;
        }
        if (!this.watches.has(channel)) {
            this.watches.set(channel, { session: { ...session }, next: 0 });
        }
        else {
            // 新しい要求の直後は定期Readの時刻を待たず、一度取得する。
            this.watches.get(channel)!.next = 0;
        }
        return RpcCode.Ok;
    }

    /** I/O受付とwatchの停止を要求する。参照はchangedのStopped通知まで保持する。 */
    stop(): void {
        this.stopping = true;
        this.clearWatches();
    }

    private clearWatches(): void {
        for (const watch of this.watches.values()) {
            watch.dispose?.();
        }
        this.watches.clear();
    }

    private receive(channel: number, value: DataView, session: ControlSession): void {
        if (this.isCurrent(session)) {
            this.callbacks?.received(channel, { data: new Uint8Array(value.buffer, value.byteOffset, value.byteLength), length: value.byteLength }, { ...session });
        }
    }

    private perform(operation: { id: number; code?: RpcCode }, work: () => Promise<void>): void {
        void work().then(() => {
            operation.code = RpcCode.Ok;
        }, () => {
            operation.code = RpcCode.Unavailable;
            this.failed = true;
        });
    }
}
