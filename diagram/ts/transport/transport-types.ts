/**
 * 両端共通の接続識別・送信受付結果・I/O通知の宣言。
 * transportはI/Oの一件の進行だけを持ち、Rpcの要求待ち列・結果待ち・転送領域を複製しない。
 * BLEの機器選択・広告やWi-Fi参加・サーバー開始は環境別のdriverで行う。
 */
import type { BLEControlTransport } from "../ble-wifi/ble-control-transport";
import type { RobotWifi } from "../ble-wifi/robot-wifi";
import type { RpcByteView, RpcCode } from "../protocol/protocol-types";

/** 同じ世代番号のBLEとWi-Fiを区別する。値は端末間へ送る追加ヘッダーではない。 */
export declare enum ControlSource {
    /** BLE接続。 */
    Ble = 0,
    /** Wi-Fiの認証済み操作接続。 */
    Wifi = 1,
}

/** 受信時にコピーする接続識別。現在状態の正本はdriverが持つ。 */
export interface ControlSession {
    /** 通信経路。 */
    source: ControlSource;
    /** 接続または操作権の世代。 */
    generation: number;
}

/** 接続状態の通知分類。認証の進行や機器操作の状態は混ぜない。 */
export declare enum TransportState {
    /** 共通I/O受付を停止した。 */
    Stopped = 0,
    /** 認証・利用条件を満たし、I/Oを受け付けられる。 */
    Ready = 1,
    /** 切断・操作権解除などで使えなくなった。 */
    Disconnected = 2,
}

/** 準備済みdriverの参照。TypeScriptとC++でdriverの具体型だけが異なる。 */
export interface TransportConfig {
    /** 接続済みGATT窓口。使用しなければundefined。 */
    readonly ble?: BLEControlTransport;
    /** 認証準備済みHTTP／WebSocket窓口。使用しなければundefined。 */
    readonly wifi?: RobotWifi;
}

/** sendの即時受付結果。相手の受信やRPC実行完了ではない。 */
export interface TransportOperation {
    /** ローカルI/O受付の結果。 */
    readonly code: RpcCode;
    /** 成功時の非0のI/O番号。失敗時は0。 */
    readonly id: number;
}

/** transportからRpcへ伝える共通I/O通知。領域の借用期間と実行場所を区別する。 */
export interface TransportCallbacks {
    /**
     * 受信フレームを渡す。機能本体は呼ばずRpc.enqueueへ接続する。
     * @param channel 生成した受信先。
     * @param bytes この呼出し中だけ借用できる受信値。
     * @param session 受信時の認証・接続識別。
     */
    received(channel: number, bytes: RpcByteView, session: ControlSession): void;
    /**
     * 一件のローカル送信処理が終わり、入力領域を解放できることを伝える。
     * tickから呼び、sendの戻りより前には同期的に呼ばない。
     * @param operationId sendで受け取ったI/O番号。
     * @param code 通信APIへの送信またはRead公開の結果。相手の処理完了ではない。
     * @param session 送信先の接続識別。
     */
    sent(operationId: number, code: RpcCode, session: ControlSession): void;
    /**
     * 接続状態・操作権の変更を伝える。
     * @param state 現在の利用状態。
     * @param session 変更対象の接続識別。Rpcが旧要求を失効させる。
     * @param code 状態変更の理由。正常な利用開始はOk。
     */
    changed(state: TransportState, session: ControlSession, code: RpcCode): void;
}
