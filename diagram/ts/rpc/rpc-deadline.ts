/** 両端で同じ2種類の期限を計測する。I/Oや機能処理は行わない。 */
import { rpcLimits } from "./rpc-types";
/**
 * 結果待ち10秒と転送無進捗5秒の計測。値・経路ごとの期限は増やさない。
 * デバッグ停止中も実時間で進む。Worker受付ACKは結果待ちを延長しない。
 */
export class RpcDeadline {
    /** 現在計測している共通期限の種類。 */
    private mode: "none" | "result" | "transfer" = "none";
    /** 最後に計測を開始・進行した時刻。 */
    private started = 0;
    /** 期限の延長に使った連続受信量。 */
    private received = 0;

    /** 計測していない期限を作る。 */
    constructor() {
    }

    /**
     * 結果待ちを開始する。ローカル待ち列中や分割本体転送中には呼ばない。
     * @param now performance.now()に基づく単調増加時刻。単位はms。
     */
    waitResult(now: number): void {
        this.mode = "result";
        this.started = now;
        this.received = 0;
    }
    /**
     * 結果待ちを終了し、最初のデータから転送無進捗を計測する。
     * @param now 単調増加時刻。単位はms。
     */
    beginTransfer(now: number): void {
        this.mode = "transfer";
        this.started = now;
        this.received = 0;
    }
    /**
     * 新たに受信・受付した量が増えた場合だけ無進捗の起点を進める。
     * @param received 確定した連続バイト数。同じ量の通知では延長しない。
     * @param now 単調増加時刻。単位はms。
     */
    progress(received: number, now: number): void {
        if (this.mode === "transfer" && received > this.received) {
            this.received = received;
            this.started = now;
        }
    }
    /**
     * 現在計測している共通期限を超えたか判定する。
     * @param now 単調増加時刻。単位はms。
     * @returns 期限切れならtrue。失敗の配送・領域解放は所有者が行う。
     */
    expired(now: number): boolean {
        return this.mode !== "none" && now - this.started >=
            (this.mode === "result" ? rpcLimits.resultTimeoutMs : rpcLimits.transferIdleTimeoutMs);
    }
    /** 計測を終了する。結果が確定した要求を再開しない。 */
    cancel(): void {
        this.mode = "none";
    }
}
