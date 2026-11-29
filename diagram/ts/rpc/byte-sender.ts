/**
 * 両端から見たuint8列の送信器の宣言。相手がブラウザかESP32かで役割を変えない。
 * ByteReceiverと対になり、I/Oと生成した転送フレームの進行はRpcが担当する。
 */
import type { RpcByteView, RpcCode } from "./rpc-types";

/** 本体を借用し、必要な範囲だけを提供する。全体コピーや送信用ndarrayは作らない。 */
export declare class ByteSender {
    /** 全体のバイト数。更新は送信器だけが行い、外部は参照のみとする。 */
    total: number;
    /** 相手で受付が確認できた連続バイト数。選択だけでは増やさない。 */
    confirmed: number;
    /** 本体を借用中。外部は参照のみとする。 */
    active: boolean;

    /** 送信本体をまだ借用しない送信器を作る。 */
    constructor();

    /**
     * 送信本体を借用し、共通無進捗の計測を開始する。
     * @param bytes 終了・取消まで変更・解放しない本体。
     * @param maximum 対象messageの容量。コード・Snapshotにも8KiBを一律適用しない。
     * @param now 単調増加時刻。単位はms。
     * @returns 長さと領域の受付結果。通信を同期的に待たない。
     */
    begin(bytes: RpcByteView, maximum: number, now: number): RpcCode;

    /**
     * 一つの送信範囲を検査し、借用ビューを作る。
     * @param offset 全体先頭からのバイト位置。
     * @param length 生成したフレーム上限内の長さ。
     * @param bytes 成功時の部分ビュー出力。失敗時は変更しない。
     * @returns 範囲の検査結果。選択だけでは無進捗期限を延長しない。
     */
    select(offset: number, length: number, bytes: RpcByteView): RpcCode;

    /**
     * 相手が受け付けた量を記録する。
     * @param received 確認できた連続バイト数。
     * @param now 単調増加時刻。単位はms。
     * @returns 進捗の受付結果。量が増えた場合だけ期限を更新する。
     */
    progress(received: number, now: number): RpcCode;

    /**
     * 全量の受付確認後に送信を終了し、借用を解く。
     * @returns confirmedがtotalに達していればOk。機能側の検証・実行完了は意味しない。
     */
    finish(): RpcCode;

    /**
     * 共通無進捗5秒を超えたか判定する。
     * @param now 単調増加時刻。単位はms。
     * @returns 期限切れならtrue。失敗の配送はRpcが行う。
     */
    expired(now: number): boolean;

    /** 借用と送信状態を終了する。元の領域は解放しない。 */
    cancel(): void;
}
