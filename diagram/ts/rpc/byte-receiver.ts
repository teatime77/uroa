/**
 * 両端から見たuint8列の受信器。ByteSenderと対になり、完全受信した値だけを公開する。
 * パケット復号・位置の単位変換は生成したprotocol、通信処理はRpcが担当する。
 */
import { RpcCode } from "./rpc-types";
import { RpcDeadline } from "./rpc-deadline";
import { validView } from "../protocol/protocol-codec-support";
import type { RpcByteView, RpcOwnedBytes } from "./rpc-types";

/** 所有領域または既存の固定領域へ受信する。命令・PC・Snapshotの意味検証はservicesで行う。 */
export class ByteReceiver {
    /** 領域を受信器が確保して所有しているか。 */
    private owned = false;
    /** 既存形式で全長を送らない場合だけCOMMIT時の受信量を全長とする。 */
    private unknown = false;
    /** この本体の共通転送無進捗。 */
    private deadline = new RpcDeadline();

    /** 受信領域。sealed後に機能側が参照する。更新は受信器だけが行う。 */
    data: Uint8Array | undefined;
    /** 全体のバイト数。外部は参照のみとする。 */
    total = 0;
    /** コピー済みの連続バイト数。外部は参照のみとする。 */
    received = 0;
    /** begin後、commit前。外部は参照のみとする。 */
    receiving = false;
    /** 全件受信・commit済み。機能側の採用済みという意味ではない。 */
    sealed = false;

    /** 受信領域をまだ持たない受信器を作る。 */
    constructor() {
    }

    /**
     * 受信領域を準備し、共通無進捗の計測を開始する。
     * @param total 全体のバイト数。0も扱う。
     * @param maximum 対象messageの容量上限。
     * @param now 単調増加時刻。単位はms。
     * @param storage 既存の固定領域を借用する場合に指定する。maximumバイト以上を終了まで保持する。
     * @returns 領域と長さの受付結果。省略時だけ必要な所有領域を確保する。
     */
    begin(total: number, maximum: number, now: number, storage?: Uint8Array): RpcCode {
        if (this.receiving || this.sealed) {
            return RpcCode.Busy;
        }
        if (!Number.isSafeInteger(total) || !Number.isSafeInteger(maximum) || total < 0 || maximum < total ||
            (storage !== undefined && storage.byteLength < maximum)) {
            return RpcCode.InvalidArgument;
        }
        let data: Uint8Array;
        try {
            data = storage ?? new Uint8Array(total);
        }
        catch {
            return RpcCode.Busy;
        }
        this.data = data;
        this.owned = storage === undefined;
        this.total = total;
        this.received = 0;
        this.receiving = true;
        this.sealed = false;
        this.unknown = false;
        this.deadline.beginTransfer(now);
        return RpcCode.Ok;
    }

    /**
     * 次の連続チャンクを最終領域へ一度コピーする。
     * @param offset 全体先頭からのバイト位置。
     * @param bytes 呼出し中だけ借用する受信部分。
     * @param now 単調増加時刻。単位はms。
     * @returns 順序・範囲の検査とコピーの結果。受信量が増えた場合だけ期限を更新する。
     */
    append(offset: number, bytes: RpcByteView, now: number): RpcCode {
        if (!this.receiving || !validView(bytes) || offset !== this.received || bytes.length > this.total - this.received) {
            return RpcCode.InvalidArgument;
        }
        if (bytes.length > 0) {
            this.data!.set(bytes.data!.subarray(0, bytes.length), offset);
            this.received += bytes.length;
            this.deadline.progress(this.received, now);
        }
        return RpcCode.Ok;
    }

    /** 全長を送らない既存形式を、指定上限の領域で受ける。COMMITで実長を確定する。 */
    beginUnknown(maximum: number, now: number, storage?: Uint8Array): RpcCode {
        const code = this.begin(maximum, maximum, now, storage);
        if (code === RpcCode.Ok) {
            this.unknown = true;
        }
        return code;
    }

    /**
     * 全件受信を確認して封印する。
     * @returns receivedがtotalに一致すればOk。機能側の意味検証はここで行わない。
     */
    commit(): RpcCode {
        if (this.receiving && this.unknown) {
            this.total = this.received;
        }
        if (!this.receiving || this.received !== this.total) {
            return RpcCode.InvalidArgument;
        }
        this.receiving = false;
        this.sealed = true;
        this.deadline.cancel();
        return RpcCode.Ok;
    }

    /**
     * 封印済みの所有領域をコピーせず移譲する。
     * @param bytes 成功時に所有と有効長を受け取る。失敗時は変更しない。
     * @returns 成功時はOk。未封印または固定領域借用中はInvalidArgument。
     */
    release(bytes: RpcOwnedBytes): RpcCode {
        if (!this.sealed || !this.owned) {
            return RpcCode.InvalidArgument;
        }
        bytes.data = this.data;
        bytes.length = this.total;
        this.cancel();
        return RpcCode.Ok;
    }

    /**
     * 共通無進捗5秒を超えたか判定する。
     * @param now 単調増加時刻。単位はms。
     * @returns 未封印の転送が期限切れならtrue。失敗の配送はRpcが行う。
     */
    expired(now: number): boolean {
        return this.receiving && this.deadline.expired(now);
    }

    /** 受信と保持を終了する。借用した固定領域の所有は変更しない。 */
    cancel(): void {
        this.data = undefined;
        this.total = 0;
        this.received = 0;
        this.receiving = false;
        this.sealed = false;
        this.owned = false;
        this.deadline.cancel();
    }
}
