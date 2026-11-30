/**
 * 両端で同じRpc・ByteSender・ByteReceiver・RpcDeadlineが使う公開型の宣言。
 * protocolの共通Code・byte列・メソッド参照を再公開し、同じ型を別に定義しない。
 * transportは接続識別、rpc.tsは要求管理、送受信器とRpcDeadlineは本体と期限を担当する。
 * パケット配置・番号・上限はprotocolの生成物を使う。要求の進行と所有権はrpc.tsが管理する。
 */
import type { ControlSession } from "../transport/control-transport";
import type { RpcByteView, RpcCode, RpcMethod, RpcOwnedBytes } from "../protocol/protocol-types";
import type { Rpc } from "./rpc";
export { RpcCode } from "../protocol/protocol-types";
export type { RpcByteView, RpcMethod, RpcOwnedBytes } from "../protocol/protocol-types";

/** 生成元で一度だけ管理する完成形の共通値。データ型・経路別の期限は設けない。 */
export { rpcLimits } from "../protocol/protocol-constants.generated";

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
    /** 既存ヘッダーの操作番号。追加の通信フィールドではない。 */
    readonly operation?: number;
    /** 共通uint8列転送の種類と識別。固定の単発フレームでは省略する。 */
    readonly transfer?: number;
    readonly transferKey?: number;
    /** 既存Debugヘッダーのプログラム世代。 */
    readonly revision?: number;
    /** 動的Remoteの呼出し先と生成した引数個数。固定フレームでは省略する。 */
    readonly method?: RpcMethod;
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
     * 現接続・窓口を確認した通知を受ける。本体の全件復号は生成したサービス入口で一度だけ行う。
     * @param context 生成した通知識別。必要なら値をコピーして保持できる。
     * @param bytes 通知本体。持ち越す場合はこの境界で必要な分だけコピーする。
     */
    receive(context: RpcContext, bytes: RpcByteView): void;
}

/** 生成した形式検査・型付き機能呼出しをRpcへ接続する。Promiseを待たず受付だけ返す。 */
export interface RpcBindings {
    /** 相手が確認した本体のバイト数を表示へ渡す。追加の通信や期限を作らない。 */
    progress?(id: number, received: number, total: number): void;
    /** 本体領域を準備する前の機能側の受付。VM停止などの意味上の操作だけを行う。 */
    preparing?(rpc: Rpc, context: RpcContext, total: number): RpcTransferOutcome;
    /** 完全受信した本体を受け取る。引数の所有はこの呼出しで機能側へ移る。 */
    committed?(rpc: Rpc, context: RpcContext, body: RpcOwnedBytes): RpcTransferOutcome;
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

/** 完成した本体の適用結果。wire配置や転送途中の状態は持たない。 */
export interface RpcTransferOutcome {
    code: RpcCode;
    deviceCode: number;
    revision: number;
    state: number;
    response?: RpcOwnedBytes;
}
