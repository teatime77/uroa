/**
 * ESP32の距離通知をmmの数値へ変換する。未測定・失敗・切断時の出力はundefinedにする。
 * 接続状態・共有STREAMはdevice.protoから生成したRPC購読APIを使う。
 */
import type { DistanceRecordValue } from "../ble-wifi/device-wire.generated";
import { Vec2 } from "@i18n";
import { DeviceType, FunctionBlock, registerFunctionBlock } from "../block";
import { diagramDevice, type DeviceConnectionState } from "../ble-wifi/device-connection";
import { MinDistanceMm, MaxDistanceMm } from "../ble-wifi/device-telemetry";
import { PortType, theCanvas } from "../diagram_util";
import { NumberPort } from "../port";
import type { Attr } from "../ui";

/** HC-SR04の距離をmm単位の数値として出力する。測定値や接続状態は保存しない。 */
export class UltrasonicDistanceSensorBlock extends FunctionBlock {
    /**
     * 有効な距離をmm単位で渡す数値出力。無効値はundefined。
     */
    readonly outputPort = new NumberPort(this, PortType.outputPort);
    /**
     * 機器接続状態の購読を解除する関数。
     */
    private releaseState?: () => void;
    /**
     * 共有センサーSTREAMの保持要求を解放する関数。
     */
    private releaseStream?: () => void;
    /**
     * 削除済みの部品に非同期結果を反映しないための状態。
     */
    private removed = false;

    /** 出力ポートと、接続状態・共有STREAMの購読を作成する。 */
    constructor(data: Attr) {
        super(data);
        this.deviceType = DeviceType.UltrasonicDistanceSensor;
        this.ports = [this.outputPort];
        this.setBoxSize();
        if (!this.inToolbox) {
            this.releaseState = diagramDevice.rpc.subscribe("device.state", state => this.connectionChanged(state));
            this.releaseStream = diagramDevice.rpc.subscribe("sensors.stream", this);
        }
    }

    /** DeviceInfoのセンサー一覧へ登録する。 */
    isSensor(): boolean {
        return true;
    }

    /**
     * 復号・検証済みの距離をmm単位で反映する。未測定・失敗では出力を消去する。
     * @param time ESP32起動後のミリ秒。数値出力には含めない。
     * @param sample 登録順を照合済みの距離値。
     */
    applyDeviceSample(time: number, sample: DistanceRecordValue): void {
        this.applyDistance(sample.distanceMm);
    }

    /** 切断・計測停止では古い距離を出力先にも残さない。 */
    private connectionChanged(state: DeviceConnectionState): void {
        if (state.phase !== "connected" || !state.streaming) {
            this.applyDistance(undefined);
        }
        theCanvas?.requestUpdateCanvas();
    }

    /**
     * 旧HTTP入口からの距離を検証する。RPC通知の検証と重複させないため、通知はapplyDistanceへ渡す。
     * @param distanceMm 距離mm、または未取得。範囲外の値も未取得として扱う。
     */
    setDistance(distanceMm: number | undefined): void {
        const valid = distanceMm !== undefined && Number.isInteger(distanceMm) &&
            distanceMm >= MinDistanceMm && distanceMm <= MaxDistanceMm;
        this.applyDistance(valid ? distanceMm : undefined);
    }

    /** 検証済みの距離・未取得を出力する。削除済み・ツール箱のブロックへ反映しない。 */
    private applyDistance(distanceMm: number | undefined): void {
        if (this.removed || this.inToolbox) {
            return;
        }
        this.outputPort.setPortValue(distanceMm);
        theCanvas?.requestUpdateCanvas();
    }

    /** 距離の単位と接続・測定状態を表示できる大きさにする。 */
    setBoxSize(): void {
        this.boxSize = new Vec2(280, this.inToolbox ? 60 : 112);
    }

    /** 位置と外観をコピーし、測定値や接続状態を引き継がない。 */
    copy(): UltrasonicDistanceSensorBlock {
        const block = new UltrasonicDistanceSensorBlock({});
        this.copyUI(block);
        block.setBoxSize();
        return block;
    }

    /** 単位と、接続・登録・測定の状態を表示する。 */
    draw(): void {
        super.draw();
        const ctx = this.ctx;
        ctx.save();
        ctx.font = "18px sans-serif";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#17384f";
        ctx.fillText("超音波距離（mm）", this.position.x + 16, this.position.y + 14);
        if (!this.inToolbox) {
            const state = diagramDevice.state;
            let label: string;
            if (state.phase !== "connected") {
                label = "機器未接続";
            }
            else if (!diagramDevice.isSensorRegistered(this)) {
                label = "再接続して機器を登録";
            }
            else if (!state.streaming) {
                label = "計測開始中";
            }
            else if (this.outputPort.value === undefined) {
                label = "未測定／測定失敗";
            }
            else {
                label = `計測中：10 Hz (${state.transport === "wifi" ? "Wi-Fi" : "BLE"})`;
            }
            ctx.font = "14px sans-serif";
            ctx.fillText(label, this.position.x + 16, this.position.y + 42);
        }
        ctx.restore();
    }

    /** 購読・STREAM利用・出力を解除してからブロックを削除する。 */
    clearBlock(): void {
        this.removed = true;
        this.releaseStream?.();
        this.releaseState?.();
        this.releaseStream = undefined;
        this.releaseState = undefined;
        this.outputPort.setPortValue(undefined);
        super.clearBlock();
    }
}

registerFunctionBlock(UltrasonicDistanceSensorBlock.name, () => new UltrasonicDistanceSensorBlock({}));
