/** GATTの取得・Read/Write/Notifyを共通transportへ渡すdriver。機器やRPCの意味を解釈しない。 */
import { Protocol } from "../protocol/protocol";
import type { ProtocolChannel } from "../protocol/protocol-types";
/** Web Bluetoothの通常通信に使う構造型。GATT参照は保存データへ含めない。 */
export interface ControlCharacteristic extends EventTarget {
    /**
     * 直前にReadまたはNotifyで得たGATT特性の値。
     */
    value?: DataView;
    /**
     * GATT特性の変更通知を開始し、通知元の特性を返す。
     */
    startNotifications(): Promise<ControlCharacteristic>;
    /**
     * 現在のGATT特性値を読み取る。
     */
    readValue(): Promise<DataView>;
    /**
     * GATTの受付応答を待ってバイト列を書き込む。
     *
     * @param value 検証または反映する値。
     */
    writeValueWithResponse(value: Uint8Array): Promise<void>;
}


/** 現在のGATT接続だけで使用する。物理I/Oの排他は共通ControlTransportが担当する。 */
export class BLEControlTransport {
    readonly kind = "ble";
    private channels = new Map<number, Promise<ControlCharacteristic>>();
    /** 接続所有者から現在状態とUUIDによる取得を借用する。 */
    constructor(private readonly current: () => boolean,
        private readonly load: (uuid: string) => Promise<ControlCharacteristic>) {
    }
    /** 現在の物理接続。 */
    get connected(): boolean {
        return this.current();
    }
    /** 生成された窓口の特性を一度だけ取得する。 */
    openChannel(channel: number): Promise<ControlCharacteristic> {
        const info = {} as ProtocolChannel;
        if (!this.connected || Protocol.channelInfo(channel, info) !== 0 || !info.bleUuid) {
            return Promise.reject(new Error("BLE窓口を利用できません。"));
        }
        let result = this.channels.get(channel);
        if (!result) {
            result = this.load(info.bleUuid);
            this.channels.set(channel, result);
        }
        return result;
    }
}
