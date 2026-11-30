/**
 * 両端で同じ公開APIを持つ、状態を持たない通信データ変換。
 * protocol-types.tsはCodeとbyte列、ProtocolChannelを定義する。
 * 型付きmessage・codec・channelはdiagram/rpc/protocol.protoと参照先から生成する。
 * 既存形式の対応は.protoで定義し、共通の新しいヘッダーや動的フィールド探索を追加しない。
 * 接続・認証・待ち列・期限・VM操作は行わない。通信と機能側の移行は別工程で行う。
 * 復号は固定値・列挙・長さ・UTF-8・有限float・レコード全件を確認してから出力を更新する。
 * encodeは最終領域へ直接書き、容量不足はBusy。失敗時は出力を変更しない。
 * messageはkind・data・bodyを持つ。kindに対応するdataだけを使用し、bodyは借用する。
 * 固定値・単一の操作番号・本体長・配列要素数はencodeで設定し、入力の重複指定は使わない。
 * Transferは共通positionが正本。既存ヘッダーのcount/index等への単位変換も生成する。
 */
import type { ProtocolBuffer, ProtocolChannel, RpcByteView, RpcCode } from "./protocol-types";
import type { ProtocolRequest, ProtocolResult, ProtocolNotification, ProtocolTransfer, ProtocolValue } from "./protocol-messages.generated";
import * as codec from "./protocol-codec.generated";

/** .protoから生成する型付きcodecとchannel表の共通入口。入力の形式検査は復号境界で行う。 */
export class Protocol {
    /** 状態を持たない静的変換なのでインスタンスを作らない。 */
    private constructor() {
    }

    /**
     * 型付き要求を既存形式へ符号化する。
     * @param channel 生成した送信先。
     * @param request .protoから生成する要求型。機器ごとの手書きパケットは渡さない。
     * @param output 呼出し元が確保した最終フレームの領域。
     * @returns 変換結果。成功時だけoutput.lengthを設定する。
     */
    static encodeRequest(channel: number, request: ProtocolRequest, output: ProtocolBuffer): RpcCode {
        return codec.encodeRequest(channel, request, output);
    }

    /**
     * 要求を全体検査し、型付きの値へ復号する。
     * @param channel 受信した窓口。
     * @param bytes 借用する入力。接続・認証はtransport側で確認する。
     * @param request 成功時の出力。本体ビューはbytesの有効期間内だけ参照する。
     * @returns 形式検査と復号の結果。失敗時はrequestを変更しない。
     */
    static decodeRequest(channel: number, bytes: RpcByteView, request: ProtocolRequest): RpcCode {
        return codec.decodeRequest(channel, bytes, request);
    }

    /**
     * 受付結果または実行結果を宣言した形式へ符号化する。
     * @param channel 生成した結果窓口。
     * @param result 要求対応・コード・値を持つ生成型。
     * @param output 書込み先の最終フレーム。
     * @returns 変換結果。受付ACKと実行完了の意味は生成した契約で区別する。
     */
    static encodeResult(channel: number, result: ProtocolResult, output: ProtocolBuffer): RpcCode {
        return codec.encodeResult(channel, result, output);
    }

    /**
     * 結果を形式検査して復号する。実行中要求との照合はRpcが行う。
     * @param channel 受信窓口。
     * @param bytes 借用する入力。
     * @param result 成功時の出力。本体ビューは入力を借用する。
     * @returns 形式検査と復号の結果。
     */
    static decodeResult(channel: number, bytes: RpcByteView, result: ProtocolResult): RpcCode {
        return codec.decodeResult(channel, bytes, result);
    }

    /**
     * センサー・デバッグ等の通知を符号化する。
     * @param channel 生成した通知窓口。
     * @param notification 型付き通知。計測やSnapshotの作成は機能側が行う。
     * @param output 書込み先。
     * @returns 変換結果。
     */
    static encodeNotification(channel: number, notification: ProtocolNotification, output: ProtocolBuffer): RpcCode {
        return codec.encodeNotification(channel, notification, output);
    }

    /**
     * 通知全体を検査してから復号する。
     * @param channel 受信窓口。
     * @param bytes 借用する入力。
     * @param notification 成功時の型付き通知。
     * @returns 全レコードの形式検査と復号の結果。UIや機器の状態は変更しない。
     */
    static decodeNotification(channel: number, bytes: RpcByteView, notification: ProtocolNotification): RpcCode {
        return codec.decodeNotification(channel, bytes, notification);
    }

    /**
     * 開始・データ・確定・中断・チャンク選択を既存フレームへ変換する。
     * @param channel 生成した転送窓口。
     * @param transfer 型付きの段階情報。位置・全長はバイト単位。
     * @param output 書込み先。既存形式で要素単位を使う箇所は生成した対応で変換する。
     * @returns 変換結果。転送の状態や領域の所有はRpcとByteSender／ByteReceiverが持つ。
     */
    static encodeTransfer(channel: number, transfer: ProtocolTransfer, output: ProtocolBuffer): RpcCode {
        return codec.encodeTransfer(channel, transfer, output);
    }

    /**
     * 既存の転送フレームをバイト単位の段階情報へ変換する。
     * @param channel 受信窓口。
     * @param bytes 借用する入力。
     * @param transfer 成功時の段階情報。本体は入力を借用する。
     * @returns 形式検査と単位変換の結果。
     */
    static decodeTransfer(channel: number, bytes: RpcByteView, transfer: ProtocolTransfer): RpcCode {
        return codec.decodeTransfer(channel, bytes, transfer);
    }

    /**
     * Remoteのスカラー・文字列・1次元数値配列を符号化する。
     * @param value VM参照を含まない生成型。int32・float32・UTF-8・uint8／float32配列を扱う。
     * @param output 呼出し元が確保した書込み先。
     * @returns 変換結果。コード・Snapshotのbyte本体を数値配列へ包み直さない。
     */
    static encodeValue(value: ProtocolValue, output: ProtocolBuffer): RpcCode {
        return codec.encodeValue(value, output);
    }

    /**
     * Remoteの値を形式検査して復号する。VM値の確保・GCは行わない。
     * @param bytes 型タグと値を持つ借用入力。
     * @param value 成功時の生成型。文字列・配列の領域は入力を借用する。
     * @returns 形式検査と復号の結果。
     */
    static decodeValue(bytes: RpcByteView, value: ProtocolValue): RpcCode {
        return codec.decodeValue(bytes, value);
    }

    /**
     * channelの静的な形式・経路情報を取得する。
     * @param channel ローカルchannel番号。
     * @param info 成功時の生成情報。接続状態を複製しない。
     * @returns 対応する定義があればOk、未定義ならUnsupported。
     */
    static channelInfo(channel: number, info: ProtocolChannel): RpcCode {
        return codec.channelInfo(channel, info);
    }

    /**
     * 優先STOPに必要な最小条件を検査する。
     * @param channel 認証・利用条件を確認した窓口。
     * @param bytes 入力。通常要求の完全復号と区別して扱う。
     * @returns 宣言した優先STOPならtrue。機器の停止自体は行わない。
     */
    static priorityStop(channel: number, bytes: RpcByteView): boolean {
        return codec.priorityStop(channel, bytes);
    }
}
