/**
 * 両端で同じ公開契約を持つBLE／Wi-Fi共通I/Oの宣言。
 * protocolの生成経路表を使い、ブラウザのGATT／HTTPとESP32のGATT公開／HTTPサーバーの差を内部へ分ける。
 * 受信はRpc.enqueueへ渡し、RPC待ち列・応答照合・分割再構築・再送はこの層へ作らない。
 * 実装・既存driverへの接続はまだ行わない。Promiseはdriver内で扱い、共通APIはすぐ戻る。
 */
import type { RpcByteView, RpcCode } from "../protocol/protocol-types";
import type { ControlSession, TransportCallbacks, TransportConfig, TransportOperation } from "./transport-types";
export type { ControlSession, TransportCallbacks, TransportConfig, TransportOperation } from "./transport-types";
export { ControlSource, TransportState } from "./transport-types";

/** 接続・操作権・世代を照合し、一件ずつのI/Oと受信通知を担当する。 */
export declare class ControlTransport {
    /** I/Oを開始しない共通transportを作る。 */
    constructor();

    /**
     * 準備済みdriverと通知先を束縛する。
     * @param config BLE／Wi-Fiの参照。機器選択やSSID・秘密情報の保存はここで行わない。
     * @param callbacks 稼働中保持する受信・送信終了・接続変更の通知先。
     * @returns 準備の受付結果。物理接続や相手の応答を同期的に待たない。
     */
    begin(config: TransportConfig, callbacks: TransportCallbacks): RpcCode;

    /**
     * 受信の有効化、Read取得、送信終了と接続通知を有限量だけ進める。
     * @param now 単調増加時刻。単位はms。RPCの期限はここで重複計測しない。
     */
    tick(now: number): void;

    /**
     * 現在の操作権を持つ経路と世代を取得する。
     * @returns driverの現在値から判定した識別。利用直前にisCurrentで再照合する。
     */
    currentSession(): ControlSession;

    /**
     * 接続・操作権と受信時の識別を照合する。
     * @param session 利用する接続識別。
     * @returns 現在利用できる同じ経路・世代ならtrue。
     */
    isCurrent(session: ControlSession): boolean;

    /**
     * 指定channelの利用条件と接続世代を照合する。
     * @param channel 生成した窓口。通常操作と認証済みBLE設定の利用条件を区別する。
     * @param session 利用する接続識別。
     * @returns 認証・必要な操作権・世代が有効ならtrue。設定窓口へ通常操作を迂回させない。
     */
    canUse(channel: number, session: ControlSession): boolean;

    /**
     * 生成形式と現在のMTU等から、このchannelの上限を計算する。
     * @param channel ローカルchannel。
     * @param session 利用する接続識別。
     * @returns 今回送受信できる最大バイト数。利用不能なら0。
     */
    maxPayload(channel: number, session: ControlSession): number;

    /**
     * 一件の送信またはRead用公開を登録する。
     * @param channel 生成した送信先。GATT／HTTPの動作は経路表とdriverが決める。
     * @param bytes sent通知まで借用する最終フレーム。必要以上の全体コピーは作らない。
     * @param session 送信先の現接続。
     * @returns 即時受付結果とI/O番号。同時I/Oで受付できなければBusy。未開始要求はRpcが保持する。
     */
    send(channel: number, bytes: RpcByteView, session: ControlSession): TransportOperation;

    /**
     * channelからの受信を有効化・解除する。
     * @param channel 生成した受信先。
     * @param enabled trueで開始、falseで解除。
     * @param session 対象の現接続。
     * @returns 受付結果。ブラウザではNotify／共通Read取得、ESP32では受信窓口へ接続する。
     */
    watch(channel: number, enabled: boolean, session: ControlSession): RpcCode;

    /** I/O受付とwatchの停止を要求する。参照はchangedのStopped通知まで保持する。 */
    stop(): void;
}
