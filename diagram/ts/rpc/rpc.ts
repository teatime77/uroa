/**
 * 両端で同じ公開APIを使うRPC共通基盤の宣言。実装と既存通信への接続はまだ行わない。
 * rpc-types.tsは公開型、ByteSender／ByteReceiverはバイト列、RpcDeadlineは共通期限を担当する。
 * transportの共通宣言は作成済み。生成したprotocolはcodec・配送表、servicesは機器・VM・UIを担当する。
 * Promise待ちやGATTのRead／Writeは環境別の接続内で扱い、このAPIは受付後すぐ戻る。
 */
import type { ControlSession, ControlTransport } from "../transport/control-transport";
import type { RpcBindings, RpcByteView, RpcCode, RpcCompletion, RpcContext, RpcListener, RpcMethod, RpcOwnedBytes, RpcReply, RpcRequest, RpcSubscription } from "./rpc-types";

/**
 * 要求の発行・受付・返信・通知を両側で同じ形に揃える。
 * I/Oコールバックはenqueueだけを呼び、機能配送・通知・結果処理はtickから行う。
 * 一回のtickは有限量を処理し、応答待ちでイベントループやESP32の制御ループを止めない。
 * 共通APIは最大32呼出し、Remote要求は最大8件。STOPは通常待ち列の満杯を迂回する。
 */
export declare class Rpc {
    /** I/Oを開始しない共通RPCを作る。 */
    constructor();

    /**
     * 接続と生成したサービス配送を束縛する。
     * @param transport BLE／Wi-Fiの入出力所有者。要求待ち列はRpcだけが持つ。
     * @param bindings 生成した配送と優先STOP識別。Rpcの稼働中保持する。
     * @returns 準備の受付結果。実際の通信開始・完了を同期的に待たない。
     */
    begin(transport: ControlTransport, bindings: RpcBindings): RpcCode;

    /**
     * I/Oコールバックから入力を所有領域へ一度受け付ける。
     * @param channel 生成経路表の受信先。
     * @param bytes 呼出し中だけ借用する入力。必要な量をコピーして保持する。
     * @param session 認証・操作権の確認済み接続元。識別は値として保持する。
     * @returns 受付結果。機能本体を直接実行せず、満杯ならBusy。
     */
    enqueue(channel: number, bytes: RpcByteView, session: ControlSession): RpcCode;

    /**
     * 優先STOP・配送・送受信・通知・共通期限を有限量だけ進める。
     * @param now 単調増加時刻。単位はms。ブラウザではperformance.now()を渡す。
     */
    tick(now: number): void;

    /**
     * 要求を一度登録してすぐ戻る。結果はtakeResultで取り出す。
     * @param method 固定サービスまたはPython公開メソッド。
     * @param payload 符号化済み本体。成功時だけRpcへ所有を移し、元を空にする。
     * @param run 登録・コードと対応する実行nonce。固定サービスでは0。
     * @returns 即時受付結果と要求ID。型・容量・混雑の失敗では本体を変更しない。
     */
    request(method: RpcMethod, payload: RpcOwnedBytes, run: number): RpcRequest;

    /**
     * 完了結果を一度取り出す。VM値やPromiseへの反映はservicesで行う。
     * @param completion 成功時に識別・結果・本体の所有を受け取る。結果がなければ変更しない。
     * @returns 一件取り出したらtrue。
     */
    takeResult(completion: RpcCompletion): boolean;

    /**
     * Worker等が受け付けたことを返す。実行結果とは区別する。
     * @param context 受け付けた要求の値コピー。
     * @returns 受付確認の送信登録結果。Futureの結果待ちは解除しない。
     */
    acknowledge(context: RpcContext): RpcCode;

    /**
     * 同じ要求へ実行結果を登録する。大きい本体も共通ByteSenderを使う。
     * @param context 要求識別。古い接続・終了した実行は拒否する。
     * @param result 成功時だけ本体の所有を移し、result.payloadを空にする。
     * @returns 返送の受付結果。転送完了をここで待たない。
     */
    reply(context: RpcContext, result: RpcReply): RpcCode;

    /**
     * 短い通知フレームまたはRead用データを公開する。
     * @param channel 生成した送信先。
     * @param bytes 呼出し中だけ借用し、最終フレームを公開先へコピーする。
     * @param session 接続元と世代。旧接続へは公開しない。
     * @returns 公開の受付結果。大きい本体は共通ByteSenderへ渡す。
     */
    publish(channel: number, bytes: RpcByteView, session: ControlSession): RpcCode;

    /**
     * 受信通知の購読を登録する。
     * @param channel 生成した受信先。
     * @param listener tickから呼ぶ通知先。解除まで保持する。
     * @returns 登録結果とローカル購読ID。物理STREAMの共有はservicesが担当する。
     */
    subscribe(channel: number, listener: RpcListener): RpcSubscription;

    /**
     * ローカルの通知先を解除する。
     * @param subscriptionId subscribeで受け取った非0のID。
     * @returns 解除結果。通信上の機器操作や実行済みの副作用は巻き戻さない。
     */
    unsubscribe(subscriptionId: number): RpcCode;

    /**
     * 実行の未完了要求・部分転送・新しい結果採用を終了する。
     * @param run 終了する実行nonce。
     * @param reason 失敗分類。省略時はCancelled。
     */
    cancel(run: number, reason?: RpcCode): void;

    /**
     * 旧接続の待ち・転送・購読を失効させる。
     * @param session 切断・経路切替・操作権変更の対象。未完了要求はUnavailableになる。
     */
    invalidate(session: ControlSession): void;
}
