/**
 * 機器登録情報と全件復号・検証済みの測定値をブロックへ渡す。バイト位置をブロックへ公開しない。
 * ヘッダー・値はdevice.proto、混在レコードの種別・長さ・制約はwire.protoの生成codecで全件検証する。
 * ControlConnectionが登録列の一括生成と通知復号を使い、DeviceConnectionが登録順を照合する。
 * FunctionBlock.deviceInfo/applyDeviceSampleは設定と値だけを扱い、物理単位への変換・ポート反映は各ブロックが担当する。
 */
import { type TelemetryRecordsRecord as DeviceTelemetryRecord, readTelemetryRecords, DeviceInfoRecordsLimits, wireBounds } from "./device-wire.generated";
/**
 * ESP32と共有する機器一覧の最大バイト数。
 * DeviceInfoは版番号・件数を付けず、センサー→アクチュエータの順にレコードを連結する。
 * IMU6Axis=0、IMU9Axis=1、距離=2、Camera=3は種別1バイト。
 * ServoMotor=128は種別・CH(0〜15)・mode(0角度/1速度)の3バイト。
 * 空一覧は0バイト。未使用領域の0埋めはIMUとして解釈されるため送らない。
 * BLEとWi-Fiで同じ内容を使う。配送・完了の範囲はcontrol-connection.tsのsendDeviceInfo()を参照。
 */
export const DeviceInfoMaxLength = DeviceInfoRecordsLimits.maxBytes;
/** 旧HTTP入口の値検証に使う距離の下限・上限（mm）。RPC通知は生成した復号処理で検証する。 */
export const MinDistanceMm = wireBounds.DistanceRecord.distanceMm.min_value;
export const MaxDistanceMm = wireBounds.DistanceRecord.distanceMm.max_value;
/** 型付きの機器登録情報と復号・検証済みの測定値。位置・長さは生成処理だけが扱う。 */
export type { DeviceInfoRecordsRecord as DeviceRegistration, TelemetryRecordsRecord as DeviceTelemetryRecord } from "./device-wire.generated";

/** 通知の時刻とレコード一覧。ブロックへの反映は呼出側が全件照合後に行う。 */
export interface DeviceTelemetry {
    /**
     * ESP32起動からの経過時間millisを復号した値。
     */
    readonly time: number;
    /**
     * 全件検証済みの測定値を受信順に保持する一覧。
     */
    readonly records: readonly DeviceTelemetryRecord[];
}

/**
 * 可変長のIMU・超音波距離通知を、ポートへ反映せずに全件検証する。
 * @param data 通知全体のDataView。byteOffsetを持つビューもそのまま扱う。
 * @returns ESP32のmillisと、受信順の測定値。
 */
export function parseDeviceTelemetry(data: DataView): DeviceTelemetry {
    const packet = readTelemetryRecords(data);
    return { time: packet.header.millis, records: packet.records };
}
