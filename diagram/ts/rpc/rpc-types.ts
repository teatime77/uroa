/**
 * 両端で同じRpc・ByteSender・ByteReceiver・RpcDeadlineが使う公開型の宣言。
 * rpc.tsは配送、byte-sender.tsとbyte-receiver.tsはuint8列、rpc-deadline.tsは共通期限を担当する。
 * パケット配置・番号・上限は実装時にdiagram/rpcから共通生成し、VMや機器の型はここに持たない。
 * transport側の型は次の移行で作成する。現在はdeclareによる宣言だけで、実行可能な値はない。
 */
import type { ControlSession } from "../transport/control-transport";
import type { Rpc } from "./rpc";

/** Promiseの失敗とFutureのerrorへ対応付ける共通分類。既存の機器結果番号とは別に扱う。 */
export declare enum RpcCode {
    /** 成功。 */
    Ok = 0,
    /** Stopまたは利用者による取消。 */
    Cancelled = 1,
    /** 結果待ちまたは転送無進捗の期限切れ。 */
    DeadlineExceeded = 2,
    /** 接続または実行先が利用不能。 */
    Unavailable = 3,
    /** 未対応の操作または公開メソッド。 */
    Unsupported = 4,
    /** 引数の型・長さ・範囲が不正。 */
    InvalidArgument = 5,
    /** 要求数・待ち列・保持容量の上限。 */
    Busy = 6,
    /** 機器の拒否またはブラウザVMの実行失敗。 */
    Device = 7,
    /** その他の内部失敗。 */
    Internal = 8,
}

/** 生成元で一度だけ管理する完成形の共通値。データ型・経路別の期限は設けない。 */
export declare const rpcLimits: {
    /** 結果待ち。単位はms。 */
    readonly resultTimeoutMs: 10000;
    /** 転送無進捗。単位はms。 */
    readonly transferIdleTimeoutMs: 5000;
    /** ブラウザ共通APIの同時呼出し上限。 */
    readonly pendingCalls: 32;
    /** ESP32発の未完了要求上限。Futureと要求待ち列の容量を超えて受け付けない。 */
    readonly remoteRequests: 8;
    /** Pythonから生成する公開bindingの上限。 */
    readonly remoteBindings: 32;
    /** selfを含めない明示引数の上限。 */
    readonly arguments: 32;
    /** 1文字列のUTF-8バイト数上限。 */
    readonly stringBytes: 1024;
    /** Browserメソッドの引数本体または結果本体のバイト数上限。 */
    readonly remoteBodyBytes: 8192;
    /** バイトコードのコードイメージ部分のバイト数上限。PC等は含めない。 */
    readonly codeImageBytes: 131072;
    /** Snapshot全体のバイト数上限。 */
    readonly snapshotBytes: 262144;
    /** ESP32発要求の共通Read間隔。単位はms。 */
    readonly pollMs: 100;
};

/** 借用するuint8列。dataの容量のうちlengthバイトだけが有効。全体コピーはしない。 */
export interface RpcByteView {
    /** 呼出し元が有効期間を保証する領域。lengthが0ならundefinedも可。 */
    data: Uint8Array | undefined;
    /** 有効なバイト数。 */
    length: number;
}

/** 所有を移せるuint8列。成功した受渡し後は元のdataをundefined、lengthを0にする。 */
export interface RpcOwnedBytes {
    /** 所有している領域。移譲後は参照・変更しない。別名参照も使用しない。 */
    data: Uint8Array | undefined;
    /** 有効なバイト数。dataの容量以下。 */
    length: number;
}

/** 接続・実行・要求の識別の値コピー。非同期の結果返送まで保持できる。 */
export interface RpcContext {
    /** 接続元の経路。transportが持つ現在状態への参照ではない。 */
    readonly source: ControlSession["source"];
    /** この要求を受けた接続世代。 */
    readonly generation: number;
    /** 実行nonce。固定サービスでは0。 */
    readonly run: number;
    /** 実行内で再利用しない要求ID。 */
    readonly id: number;
    /** 生成経路表のローカルchannel。 */
    readonly channel: number;
}

/** 固定サービスまたはPython公開メソッドの参照。通信へ余分な共通ヘッダーは追加しない。 */
export interface RpcMethod {
    /** 生成した固定サービスの番号。 */
    readonly service: number;
    /** サービスまたは公開オブジェクト内のメソッド番号。 */
    readonly method: number;
    /** Browser公開オブジェクトの番号。固定サービスでは0。 */
    readonly object: number;
    /** trueなら受付ACK後も実行結果を待つ。 */
    readonly expectsResult: boolean;
}

/** requestの即時受付結果。処理完了やPromise／VM Futureではない。 */
export interface RpcRequest {
    /** ローカル受付の結果。 */
    readonly code: RpcCode;
    /** 成功時の非0の要求ID。失敗時は0。 */
    readonly id: number;
}

/** replyへ所有を移す実行結果。大きい結果もByteSenderへ接続し、その場で待機しない。 */
export interface RpcReply {
    /** 成功・失敗分類。 */
    code: RpcCode;
    /** 生成codecで直列化済みの値。reply成功時だけ所有を移す。 */
    payload: RpcOwnedBytes;
    /** 必要な場合だけ保持する機器番号。詳細がなければ0。 */
    deviceCode: number;
}

/** takeResultの出力先。呼出し元は参照・消費し、次の呼出し時にRpcが更新する。 */
export interface RpcCompletion {
    /** 結果が属する実行nonce。 */
    run: number;
    /** 対応する要求ID。 */
    id: number;
    /** 成功・失敗分類。 */
    code: RpcCode;
    /** 全件受信した本体。takeResult成功時に所有を受け取る。 */
    payload: RpcOwnedBytes;
    /** 元の機器番号。詳細がなければ0。 */
    deviceCode: number;
}

/** subscribeの即時受付結果。 */
export interface RpcSubscription {
    /** 購読登録の結果。 */
    readonly code: RpcCode;
    /** 成功時の非0のローカル購読ID。失敗時は0。 */
    readonly id: number;
}

/** 制御処理から同期的に呼ぶ通知先。引数の領域は呼出し中だけ借用する。 */
export interface RpcListener {
    /**
     * 現接続の検証済み通知を受ける。
     * @param context 生成した通知識別。必要なら値をコピーして保持できる。
     * @param bytes 通知本体。持ち越す場合はこの境界で必要な分だけコピーする。
     */
    receive(context: RpcContext, bytes: RpcByteView): void;
}

/** 生成した形式検査・型付き機能呼出しをRpcへ接続する。Promiseを待たず受付だけ返す。 */
export interface RpcBindings {
    /**
     * 受信を復号して機能側へ渡す。非同期の機能結果は後からrpc.replyで返す。
     * @param rpc 受付ACKと結果・通知の返送先。
     * @param context 値コピーできる要求識別。古い接続への返送はRpcが拒否する。
     * @param bytes 同期呼出し中だけ借用する受信値。
     * @returns 機能への受付結果。Worker受付と実行終了は別に扱う。
     */
    dispatch(rpc: Rpc, context: RpcContext, bytes: RpcByteView): RpcCode;
    /**
     * 満杯でも受け付ける優先STOPを生成した規則で識別する。
     * @param channel 認証・利用条件を確認した受信窓口。
     * @param bytes 同期呼出し中だけ借用する入力。
     * @returns 許可された優先STOPならtrue。
     */
    urgentStop(channel: number, bytes: RpcByteView): boolean;
}
