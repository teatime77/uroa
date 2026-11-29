/**
 * transportとrpcが共有する、通信方式に依存しない公開型の宣言。
 * Protocolは符号化・復号、ControlTransportはI/O、Rpcは要求管理を担当する。
 * Code・byte列・メソッド参照をここで一度だけ定義し、rpc側は再公開する。
 * 型付きmessageと配置は今後diagram/rpcから生成する。現在は宣言だけで実装はない。
 */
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

/** 呼出し元が準備する書込み先。Protocolは全体の領域確保を行わない。 */
export interface ProtocolBuffer {
    /** 書込み領域。capacityが0ならundefinedも可。 */
    data: Uint8Array | undefined;
    /** 書込み可能なバイト数。 */
    capacity: number;
    /** 成功時にProtocolが設定する有効長。失敗時は変更しない。 */
    length: number;
}

/** 生成したchannelとGATT／HTTP／WebSocketの対応。資格情報や接続状態は含めない。 */
export interface ProtocolChannel {
    /** ローカルのchannel番号。既存パケットへの追加フィールドではない。 */
    id: number;
    /** 当該フレームの上限。合意MTUによる制限はtransportが加える。 */
    maximum: number;
    /** 通常の操作権が必要か。falseのBLE設定窓口でもペアリング認証は必要。 */
    requiresControl: boolean;
    /** BLE特性のUUID。該当しない場合は空文字。 */
    bleUuid: string;
    /** BLE特性がReadを公開するか。端末側の動作はadapterが決める。 */
    readable: boolean;
    /** BLE特性がWriteを公開するか。 */
    writable: boolean;
    /** BLE特性がNotifyを公開するか。 */
    notifiable: boolean;
    /** HTTP窓口。該当しない場合は空文字。 */
    httpPath: string;
    /** HTTPのGET／POST。 */
    httpMethod: "GET" | "POST";
    /** 署名付きWebSocket命令のop。該当しない場合は空文字。 */
    socketOperation: string;
    /** Readで取得する場合の間隔。単位はms。期限とは別の配送間隔。 */
    pollMs: number;
}
