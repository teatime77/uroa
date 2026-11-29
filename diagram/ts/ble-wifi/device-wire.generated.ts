/** wire.proto/device.protoから自動生成。手動編集せずgenerate.mjsを実行する。 */

import { RpcCode, RpcError } from "./rpc-client";

/** byteOffsetを持つビューも扱う。読み出したbytesは元バッファーを借用する。 */

export const wireLayouts = {
    "TransferHeader": {
        "byteLength": 10,
        "offset": {
            "version": 0,
            "op": 1,
            "transfer": 2,
            "sequence": 4,
            "position": 6
        }
    },
    "TransferResult": {
        "byteLength": 20,
        "offset": {
            "version": 0,
            "code": 1,
            "transfer": 2,
            "frame": 4,
            "op": 6,
            "state": 7,
            "received": 8,
            "revision": 12,
            "reserved": 16
        }
    },
    "BundleHeader": {
        "byteLength": 20,
        "offset": {
            "signature": 0,
            "version": 4,
            "flags": 6,
            "length": 8,
            "breakpoints": 12,
            "points": 16
        }
    },
    "DebugHeader": {
        "byteLength": 8,
        "offset": {
            "version": 0,
            "op": 1,
            "request": 2,
            "revision": 4
        }
    },
    "DebugChunk": {
        "byteLength": 16,
        "offset": {
            "version": 0,
            "op": 1,
            "request": 2,
            "revision": 4,
            "stopId": 8,
            "offset": 12
        }
    },
    "DebugExecute": {
        "byteLength": 12,
        "offset": {
            "version": 0,
            "op": 1,
            "request": 2,
            "revision": 4,
            "stopId": 8
        }
    },
    "DebugResult": {
        "byteLength": 20,
        "offset": {
            "version": 0,
            "op": 1,
            "request": 2,
            "code": 4,
            "state": 5,
            "reserved": 6,
            "revision": 8,
            "value": 12,
            "extra": 16
        }
    },
    "DebugEvent": {
        "byteLength": 20,
        "offset": {
            "version": 0,
            "state": 1,
            "code": 2,
            "error": 3,
            "stopId": 4,
            "revision": 8,
            "size": 12,
            "pc": 16
        }
    },
    "SnapshotHeader": {
        "byteLength": 24,
        "offset": {
            "version": 0,
            "reason": 1,
            "slotBytes": 2,
            "pc": 4,
            "bp": 8,
            "sp": 12,
            "globals": 16,
            "stack": 20
        }
    },
    "SnapshotValue": {
        "byteLength": 8,
        "offset": {
            "tag": 0,
            "reserved": 1,
            "classId": 2,
            "payload": 4
        }
    },
    "StringHeader": {
        "byteLength": 8,
        "offset": {
            "id": 0,
            "length": 4
        }
    },
    "Word32": {
        "byteLength": 4,
        "offset": {
            "value": 0
        }
    },
    "Pc": {
        "byteLength": 2,
        "offset": {
            "value": 0
        }
    },
    "RemoteHeader": {
        "byteLength": 8,
        "offset": {
            "version": 0,
            "op": 1,
            "sequence": 2,
            "nonce": 4
        }
    },
    "RemoteResult": {
        "byteLength": 20,
        "offset": {
            "version": 0,
            "op": 1,
            "sequence": 2,
            "nonce": 4,
            "code": 8,
            "state": 9,
            "received": 10,
            "reserved": 12,
            "extra": 16
        }
    },
    "RemoteEvent": {
        "byteLength": 20,
        "offset": {
            "version": 0,
            "kind": 1,
            "nonce": 2,
            "id": 6,
            "object": 10,
            "method": 12,
            "argc": 14,
            "error": 15,
            "value": 16
        }
    },
    "RegistryHeader": {
        "byteLength": 4,
        "offset": {
            "version": 0,
            "count": 1,
            "reserved": 2
        }
    },
    "RegistryRecord": {
        "byteLength": 10,
        "offset": {
            "native": 0,
            "object": 2,
            "method": 4,
            "classId": 6,
            "argc": 8,
            "reserved": 9
        }
    },
    "ProvisionFrame": {
        "byteLength": 1,
        "offset": {
            "op": 0
        }
    },
    "DeviceTag": {
        "byteLength": 1,
        "offset": {
            "deviceType": 0
        }
    },
    "DeviceServo": {
        "byteLength": 3,
        "offset": {
            "deviceType": 0,
            "channel": 1,
            "mode": 2
        }
    },
    "TelemetryHeader": {
        "byteLength": 8,
        "offset": {
            "version": 0,
            "flags": 1,
            "sequence": 2,
            "millis": 4
        }
    },
    "ImuRecord": {
        "byteLength": 13,
        "offset": {
            "deviceType": 0,
            "accX": 1,
            "accY": 3,
            "accZ": 5,
            "gyroX": 7,
            "gyroY": 9,
            "gyroZ": 11
        }
    },
    "DistanceRecord": {
        "byteLength": 3,
        "offset": {
            "deviceType": 0,
            "distanceMm": 1
        }
    }
} as const;

export const wireDefaults = {
    "TransferHeader": {
        "version": 3
    },
    "TransferResult": {
        "version": 3,
        "reserved": 0
    },
    "BundleHeader": {
        "signature": 844255317,
        "version": 2
    },
    "DebugHeader": {
        "version": 2
    },
    "DebugBegin": {
        "version": 2
    },
    "DebugData": {
        "version": 2
    },
    "DebugChunk": {
        "version": 2
    },
    "DebugExecute": {
        "version": 2
    },
    "DebugResult": {
        "version": 2,
        "reserved": 0
    },
    "DebugEvent": {
        "version": 3
    },
    "SnapshotHeader": {
        "version": 6
    },
    "RemoteHeader": {
        "version": 3
    },
    "RemoteBegin": {
        "version": 3
    },
    "RemoteData": {
        "version": 3
    },
    "RemoteAck": {
        "version": 3
    },
    "RemoteResult": {
        "version": 3,
        "reserved": 0,
        "extra": 0
    },
    "RemoteEvent": {
        "version": 3
    },
    "RegistryHeader": {
        "version": 3
    },
    "TelemetryHeader": {
        "version": 3
    }
} as const;

export const wireBounds = {
    "DebugResult": {
        "state": {
            "max_value": 5
        }
    },
    "RemoteEvent": {
        "argc": {
            "max_value": 1
        }
    },
    "DeviceServo": {
        "channel": {
            "max_value": 15
        },
        "mode": {
            "max_value": 1
        }
    },
    "DistanceRecord": {
        "distanceMm": {
            "min_value": 20,
            "max_value": 4000,
            "sentinel": 65535
        }
    }
} as const;

export const gattUuids = {
    "service": "f3641400-00b0-4240-ba50-05ca45bf8abc",
    "command": "f3641401-00b0-4240-ba50-05ca45bf8abc",
    "telemetry": "f3641402-00b0-4240-ba50-05ca45bf8abc",
    "status": "f3641403-00b0-4240-ba50-05ca45bf8abc",
    "wifiConfig": "f3641404-00b0-4240-ba50-05ca45bf8abc",
    "wifiResult": "f3641405-00b0-4240-ba50-05ca45bf8abc",
    "deviceInfo": "f3641406-00b0-4240-ba50-05ca45bf8abc",
    "bytecode": "f3641407-00b0-4240-ba50-05ca45bf8abc",
    "bytecodeResult": "f3641408-00b0-4240-ba50-05ca45bf8abc",
    "debugControl": "f3641409-00b0-4240-ba50-05ca45bf8abc",
    "debugResult": "f364140a-00b0-4240-ba50-05ca45bf8abc",
    "debugEvent": "f364140b-00b0-4240-ba50-05ca45bf8abc",
    "debugData": "f364140c-00b0-4240-ba50-05ca45bf8abc",
    "rpcControl": "f364140d-00b0-4240-ba50-05ca45bf8abc",
    "rpcResult": "f364140e-00b0-4240-ba50-05ca45bf8abc",
    "rpcEvent": "f364140f-00b0-4240-ba50-05ca45bf8abc"
} as const;

export const wireValues = {
    "TransferOperation": {
        "None": 0,
        "Begin": 1,
        "Data": 2,
        "Commit": 3,
        "Abort": 4
    },
    "TransferCode": {
        "Ok": 0,
        "Format": 1,
        "Order": 2,
        "Range": 3,
        "Memory": 4,
        "Reserved5": 5,
        "Invalid": 6,
        "Timeout": 7,
        "Busy": 8,
        "Start": 9
    },
    "TransferState": {
        "Idle": 0,
        "Receiving": 1,
        "Ready": 2,
        "Failed": 3,
        "Started": 4
    },
    "DebugCode": {
        "Ok": 0,
        "Format": 1,
        "Order": 2,
        "Range": 3,
        "Memory": 4,
        "Reserved5": 5,
        "Invalid": 6,
        "Busy": 7,
        "Stale": 8,
        "Timeout": 9
    },
    "DebugOperation": {
        "None": 0,
        "Begin": 1,
        "Data": 2,
        "Commit": 3,
        "Query": 4,
        "Chunk": 5,
        "Clear": 6,
        "PointsBegin": 7,
        "PointsData": 8,
        "PointsCommit": 9,
        "Continue": 10,
        "Over": 11,
        "In": 12,
        "Out": 13
    },
    "RemoteCode": {
        "Ok": 0,
        "Format": 1,
        "Order": 2,
        "Range": 3,
        "Busy": 4,
        "Reserved5": 5,
        "Timeout": 6
    },
    "RemoteOperation": {
        "None": 0,
        "Begin": 1,
        "Data": 2,
        "Commit": 3,
        "Ack": 4,
        "End": 5
    },
    "RemoteState": {
        "Unregistered": 0,
        "Receiving": 1,
        "Configured": 2
    },
    "RemoteKind": {
        "Empty": 0,
        "Pending": 1,
        "Fault": 2
    },
    "ProvisionOperation": {
        "Reset": 0,
        "Append": 1,
        "Commit": 2
    },
    "DeviceKind": {
        "IMU6Axis": 0,
        "IMU9Axis": 1,
        "UltrasonicDistanceSensor": 2,
        "Camera": 3,
        "ServoMotor": 128
    }
} as const;

export const wireMessages: Readonly<Record<string, Readonly<Record<number, string>>>> = {
    "TransferCode": {
        "0": "成功",
        "1": "形式不正",
        "2": "順序・位置不正",
        "3": "範囲外",
        "4": "メモリ不足",
        "5": "予約値5",
        "6": "コード・PC不正",
        "7": "受信期限切れ",
        "8": "混雑",
        "9": "開始失敗・取消"
    },
    "DebugCode": {
        "0": "成功",
        "1": "形式不正",
        "2": "順序不正",
        "3": "範囲外",
        "4": "メモリ不足",
        "5": "予約値5",
        "6": "不正なブレークポイント",
        "7": "VM実行中または通信混雑",
        "8": "プログラムまたは停止情報が失効",
        "9": "受信期限切れ"
    },
    "RemoteCode": {
        "0": "成功",
        "1": "形式不正",
        "2": "順序不正",
        "3": "範囲外",
        "4": "通信混雑・メモリ不足",
        "5": "予約値5",
        "6": "期限切れ"
    }
};

export const wireLimits = {
    "ProgramFrame": {
        "payload": 1014
    },
    "ProgramBundle": {
        "image": 131072,
        "breakpoints": 4096,
        "points": 65536
    },
    "DebugFrame": {
        "payload": 12
    },
    "RemoteFrame": {
        "payload": 12
    },
    "Registry": {
        "records": 32
    },
    "RemoteDelivery": {
        "timeoutMs": 5000,
        "pollMs": 100,
        "requests": 8
    },
    "SnapshotString": {
        "utf8": 262144
    },
    "SnapshotTransfer": {
        "maxBytes": 262144,
        "chunkBytes": 20
    },
    "SnapshotBody": {
        "values": 2048,
        "strings": 2048
    },
    "ProvisionBody": {
        "jsonUtf8": 383
    }
} as const;

/** 値の意味・タグ別制約は所有者が検査する。生ビットの解釈だけを共通化する。 */
export function wireInt32(bits: number): number {
    return bits | 0;
}
export function wireFloat32(bits: number): number {
    const view = new DataView(new ArrayBuffer(4));
    view.setUint32(0, bits, true);
    return view.getFloat32(0, true);
}
/** 生成したフィールドだけを読み書きする。可変長本体は呼出元が保持・検証する。 */
function region(view: DataView, offset: number, length: number): void {
    if (!Number.isInteger(offset) || offset < 0 || offset + length > view.byteLength) {
        throw new RpcError(RpcCode.InvalidArgument, "wire領域の長さが不正です。");
    }
}

export interface WireTransferHeader {
    version: number;
    op: number;
    transfer: number;
    sequence: number;
    position: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
function writeTransferHeader(view: DataView, offset: number, packet: WireTransferHeader): void {
    region(view, offset, 10);
    if (!Number.isInteger(packet.version) || packet.version < 0 || packet.version > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "TransferHeader.versionが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.version);
    if (!Number.isInteger(packet.op) || packet.op < 0 || packet.op > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "TransferHeader.opが整数幅の範囲外です。");
    }
    view.setUint8(offset + 1, packet.op);
    if (!Number.isInteger(packet.transfer) || packet.transfer < 0 || packet.transfer > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "TransferHeader.transferが整数幅の範囲外です。");
    }
    view.setUint16(offset + 2, packet.transfer, true);
    if (!Number.isInteger(packet.sequence) || packet.sequence < 0 || packet.sequence > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "TransferHeader.sequenceが整数幅の範囲外です。");
    }
    view.setUint16(offset + 4, packet.sequence, true);
    if (!Number.isInteger(packet.position) || packet.position < 0 || packet.position > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "TransferHeader.positionが整数幅の範囲外です。");
    }
    view.setUint32(offset + 6, packet.position, true);
}

/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encodeTransferHeader(packet: WireTransferHeader, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(10 + (tail?.byteLength ?? 0));
    writeTransferHeader(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, 10);
    }
    return bytes;
}

export interface WireTransferResult {
    version: number;
    code: number;
    transfer: number;
    frame: number;
    op: number;
    state: number;
    received: number;
    revision: number;
    reserved: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readTransferResult(view: DataView, offset = 0): WireTransferResult {
    region(view, offset, 20);
    return {
        version: view.getUint8(offset + 0),
        code: view.getUint8(offset + 1),
        transfer: view.getUint16(offset + 2, true),
        frame: view.getUint16(offset + 4, true),
        op: view.getUint8(offset + 6),
        state: view.getUint8(offset + 7),
        received: view.getUint32(offset + 8, true),
        revision: view.getUint32(offset + 12, true),
        reserved: view.getUint32(offset + 16, true),
    };
}

export interface WireBundleHeader {
    signature: number;
    version: number;
    flags: number;
    length: number;
    breakpoints: number;
    points: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
export function writeBundleHeader(view: DataView, offset: number, packet: WireBundleHeader): void {
    region(view, offset, 20);
    if (!Number.isInteger(packet.signature) || packet.signature < 0 || packet.signature > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "BundleHeader.signatureが整数幅の範囲外です。");
    }
    view.setUint32(offset + 0, packet.signature, true);
    if (!Number.isInteger(packet.version) || packet.version < 0 || packet.version > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "BundleHeader.versionが整数幅の範囲外です。");
    }
    view.setUint16(offset + 4, packet.version, true);
    if (!Number.isInteger(packet.flags) || packet.flags < 0 || packet.flags > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "BundleHeader.flagsが整数幅の範囲外です。");
    }
    view.setUint16(offset + 6, packet.flags, true);
    if (!Number.isInteger(packet.length) || packet.length < 0 || packet.length > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "BundleHeader.lengthが整数幅の範囲外です。");
    }
    view.setUint32(offset + 8, packet.length, true);
    if (!Number.isInteger(packet.breakpoints) || packet.breakpoints < 0 || packet.breakpoints > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "BundleHeader.breakpointsが整数幅の範囲外です。");
    }
    view.setUint32(offset + 12, packet.breakpoints, true);
    if (!Number.isInteger(packet.points) || packet.points < 0 || packet.points > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "BundleHeader.pointsが整数幅の範囲外です。");
    }
    view.setUint32(offset + 16, packet.points, true);
}

export interface WireDebugHeader {
    version: number;
    op: number;
    request: number;
    revision: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
function writeDebugHeader(view: DataView, offset: number, packet: WireDebugHeader): void {
    region(view, offset, 8);
    if (!Number.isInteger(packet.version) || packet.version < 0 || packet.version > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugHeader.versionが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.version);
    if (!Number.isInteger(packet.op) || packet.op < 0 || packet.op > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugHeader.opが整数幅の範囲外です。");
    }
    view.setUint8(offset + 1, packet.op);
    if (!Number.isInteger(packet.request) || packet.request < 0 || packet.request > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugHeader.requestが整数幅の範囲外です。");
    }
    view.setUint16(offset + 2, packet.request, true);
    if (!Number.isInteger(packet.revision) || packet.revision < 0 || packet.revision > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugHeader.revisionが整数幅の範囲外です。");
    }
    view.setUint32(offset + 4, packet.revision, true);
}

/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encodeDebugHeader(packet: WireDebugHeader, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(8 + (tail?.byteLength ?? 0));
    writeDebugHeader(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, 8);
    }
    return bytes;
}

export interface WireDebugChunk {
    version: number;
    op: number;
    request: number;
    revision: number;
    stopId: number;
    offset: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
function writeDebugChunk(view: DataView, offset: number, packet: WireDebugChunk): void {
    region(view, offset, 16);
    if (!Number.isInteger(packet.version) || packet.version < 0 || packet.version > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugChunk.versionが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.version);
    if (!Number.isInteger(packet.op) || packet.op < 0 || packet.op > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugChunk.opが整数幅の範囲外です。");
    }
    view.setUint8(offset + 1, packet.op);
    if (!Number.isInteger(packet.request) || packet.request < 0 || packet.request > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugChunk.requestが整数幅の範囲外です。");
    }
    view.setUint16(offset + 2, packet.request, true);
    if (!Number.isInteger(packet.revision) || packet.revision < 0 || packet.revision > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugChunk.revisionが整数幅の範囲外です。");
    }
    view.setUint32(offset + 4, packet.revision, true);
    if (!Number.isInteger(packet.stopId) || packet.stopId < 0 || packet.stopId > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugChunk.stopIdが整数幅の範囲外です。");
    }
    view.setUint32(offset + 8, packet.stopId, true);
    if (!Number.isInteger(packet.offset) || packet.offset < 0 || packet.offset > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugChunk.offsetが整数幅の範囲外です。");
    }
    view.setUint32(offset + 12, packet.offset, true);
}

/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encodeDebugChunk(packet: WireDebugChunk, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(16 + (tail?.byteLength ?? 0));
    writeDebugChunk(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, 16);
    }
    return bytes;
}

export interface WireDebugExecute {
    version: number;
    op: number;
    request: number;
    revision: number;
    stopId: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
function writeDebugExecute(view: DataView, offset: number, packet: WireDebugExecute): void {
    region(view, offset, 12);
    if (!Number.isInteger(packet.version) || packet.version < 0 || packet.version > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugExecute.versionが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.version);
    if (!Number.isInteger(packet.op) || packet.op < 0 || packet.op > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugExecute.opが整数幅の範囲外です。");
    }
    view.setUint8(offset + 1, packet.op);
    if (!Number.isInteger(packet.request) || packet.request < 0 || packet.request > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugExecute.requestが整数幅の範囲外です。");
    }
    view.setUint16(offset + 2, packet.request, true);
    if (!Number.isInteger(packet.revision) || packet.revision < 0 || packet.revision > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugExecute.revisionが整数幅の範囲外です。");
    }
    view.setUint32(offset + 4, packet.revision, true);
    if (!Number.isInteger(packet.stopId) || packet.stopId < 0 || packet.stopId > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "DebugExecute.stopIdが整数幅の範囲外です。");
    }
    view.setUint32(offset + 8, packet.stopId, true);
}

/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encodeDebugExecute(packet: WireDebugExecute, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(12 + (tail?.byteLength ?? 0));
    writeDebugExecute(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, 12);
    }
    return bytes;
}

export interface WireDebugResult {
    version: number;
    op: number;
    request: number;
    code: number;
    state: number;
    reserved: number;
    revision: number;
    value: number;
    extra: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readDebugResult(view: DataView, offset = 0): WireDebugResult {
    region(view, offset, 20);
    return {
        version: view.getUint8(offset + 0),
        op: view.getUint8(offset + 1),
        request: view.getUint16(offset + 2, true),
        code: view.getUint8(offset + 4),
        state: view.getUint8(offset + 5),
        reserved: view.getUint16(offset + 6, true),
        revision: view.getUint32(offset + 8, true),
        value: view.getUint32(offset + 12, true),
        extra: view.getUint32(offset + 16, true),
    };
}

export interface WireDebugEvent {
    version: number;
    state: number;
    code: number;
    error: number;
    stopId: number;
    revision: number;
    size: number;
    pc: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readDebugEvent(view: DataView, offset = 0): WireDebugEvent {
    region(view, offset, 20);
    return {
        version: view.getUint8(offset + 0),
        state: view.getUint8(offset + 1),
        code: view.getUint8(offset + 2),
        error: view.getUint8(offset + 3),
        stopId: view.getUint32(offset + 4, true),
        revision: view.getUint32(offset + 8, true),
        size: view.getUint32(offset + 12, true),
        pc: view.getUint32(offset + 16, true),
    };
}

export interface WireSnapshotHeader {
    version: number;
    reason: number;
    slotBytes: number;
    pc: number;
    bp: number;
    sp: number;
    globals: number;
    stack: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readSnapshotHeader(view: DataView, offset = 0): WireSnapshotHeader {
    region(view, offset, 24);
    return {
        version: view.getUint8(offset + 0),
        reason: view.getUint8(offset + 1),
        slotBytes: view.getUint16(offset + 2, true),
        pc: view.getUint32(offset + 4, true),
        bp: view.getUint32(offset + 8, true),
        sp: view.getUint32(offset + 12, true),
        globals: view.getUint32(offset + 16, true),
        stack: view.getUint32(offset + 20, true),
    };
}

export interface WireSnapshotValue {
    tag: number;
    reserved: number;
    classId: number;
    payload: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readSnapshotValue(view: DataView, offset = 0): WireSnapshotValue {
    region(view, offset, 8);
    return {
        tag: view.getUint8(offset + 0),
        reserved: view.getUint8(offset + 1),
        classId: view.getUint16(offset + 2, true),
        payload: view.getUint32(offset + 4, true),
    };
}

export interface WireStringHeader {
    id: number;
    length: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readStringHeader(view: DataView, offset = 0): WireStringHeader {
    region(view, offset, 8);
    return {
        id: view.getUint32(offset + 0, true),
        length: view.getUint32(offset + 4, true),
    };
}

export interface WireWord32 {
    value: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readWord32(view: DataView, offset = 0): WireWord32 {
    region(view, offset, 4);
    return {
        value: view.getUint32(offset + 0, true),
    };
}

/** 必要な整数幅を検査して既存領域へ書く。 */
function writeWord32(view: DataView, offset: number, packet: WireWord32): void {
    region(view, offset, 4);
    if (!Number.isInteger(packet.value) || packet.value < 0 || packet.value > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "Word32.valueが整数幅の範囲外です。");
    }
    view.setUint32(offset + 0, packet.value, true);
}

/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encodeWord32(packet: WireWord32, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(4 + (tail?.byteLength ?? 0));
    writeWord32(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, 4);
    }
    return bytes;
}

export interface WirePc {
    value: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
export function writePc(view: DataView, offset: number, packet: WirePc): void {
    region(view, offset, 2);
    if (!Number.isInteger(packet.value) || packet.value < 0 || packet.value > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "Pc.valueが整数幅の範囲外です。");
    }
    view.setUint16(offset + 0, packet.value, true);
}

export interface WireRemoteHeader {
    version: number;
    op: number;
    sequence: number;
    nonce: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
function writeRemoteHeader(view: DataView, offset: number, packet: WireRemoteHeader): void {
    region(view, offset, 8);
    if (!Number.isInteger(packet.version) || packet.version < 0 || packet.version > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "RemoteHeader.versionが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.version);
    if (!Number.isInteger(packet.op) || packet.op < 0 || packet.op > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "RemoteHeader.opが整数幅の範囲外です。");
    }
    view.setUint8(offset + 1, packet.op);
    if (!Number.isInteger(packet.sequence) || packet.sequence < 0 || packet.sequence > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "RemoteHeader.sequenceが整数幅の範囲外です。");
    }
    view.setUint16(offset + 2, packet.sequence, true);
    if (!Number.isInteger(packet.nonce) || packet.nonce < 0 || packet.nonce > 4294967295) {
        throw new RpcError(RpcCode.InvalidArgument, "RemoteHeader.nonceが整数幅の範囲外です。");
    }
    view.setUint32(offset + 4, packet.nonce, true);
}

/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encodeRemoteHeader(packet: WireRemoteHeader, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(8 + (tail?.byteLength ?? 0));
    writeRemoteHeader(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, 8);
    }
    return bytes;
}

export interface WireRemoteResult {
    version: number;
    op: number;
    sequence: number;
    nonce: number;
    code: number;
    state: number;
    received: number;
    reserved: number;
    extra: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readRemoteResult(view: DataView, offset = 0): WireRemoteResult {
    region(view, offset, 20);
    return {
        version: view.getUint8(offset + 0),
        op: view.getUint8(offset + 1),
        sequence: view.getUint16(offset + 2, true),
        nonce: view.getUint32(offset + 4, true),
        code: view.getUint8(offset + 8),
        state: view.getUint8(offset + 9),
        received: view.getUint16(offset + 10, true),
        reserved: view.getUint32(offset + 12, true),
        extra: view.getUint32(offset + 16, true),
    };
}

export interface WireRemoteEvent {
    version: number;
    kind: number;
    nonce: number;
    id: number;
    object: number;
    method: number;
    argc: number;
    error: number;
    value: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readRemoteEvent(view: DataView, offset = 0): WireRemoteEvent {
    region(view, offset, 20);
    return {
        version: view.getUint8(offset + 0),
        kind: view.getUint8(offset + 1),
        nonce: view.getUint32(offset + 2, true),
        id: view.getUint32(offset + 6, true),
        object: view.getUint16(offset + 10, true),
        method: view.getUint16(offset + 12, true),
        argc: view.getUint8(offset + 14),
        error: view.getUint8(offset + 15),
        value: view.getInt32(offset + 16, true),
    };
}

export interface WireRegistryHeader {
    version: number;
    count: number;
    reserved: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
export function writeRegistryHeader(view: DataView, offset: number, packet: WireRegistryHeader): void {
    region(view, offset, 4);
    if (!Number.isInteger(packet.version) || packet.version < 0 || packet.version > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryHeader.versionが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.version);
    if (!Number.isInteger(packet.count) || packet.count < 0 || packet.count > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryHeader.countが整数幅の範囲外です。");
    }
    view.setUint8(offset + 1, packet.count);
    if (!Number.isInteger(packet.reserved) || packet.reserved < 0 || packet.reserved > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryHeader.reservedが整数幅の範囲外です。");
    }
    view.setUint16(offset + 2, packet.reserved, true);
}

export interface WireRegistryRecord {
    native: number;
    object: number;
    method: number;
    classId: number;
    argc: number;
    reserved: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
export function writeRegistryRecord(view: DataView, offset: number, packet: WireRegistryRecord): void {
    region(view, offset, 10);
    if (!Number.isInteger(packet.native) || packet.native < 0 || packet.native > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryRecord.nativeが整数幅の範囲外です。");
    }
    view.setUint16(offset + 0, packet.native, true);
    if (!Number.isInteger(packet.object) || packet.object < 0 || packet.object > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryRecord.objectが整数幅の範囲外です。");
    }
    view.setUint16(offset + 2, packet.object, true);
    if (!Number.isInteger(packet.method) || packet.method < 0 || packet.method > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryRecord.methodが整数幅の範囲外です。");
    }
    view.setUint16(offset + 4, packet.method, true);
    if (!Number.isInteger(packet.classId) || packet.classId < 0 || packet.classId > 65535) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryRecord.classIdが整数幅の範囲外です。");
    }
    view.setUint16(offset + 6, packet.classId, true);
    if (!Number.isInteger(packet.argc) || packet.argc < 0 || packet.argc > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryRecord.argcが整数幅の範囲外です。");
    }
    view.setUint8(offset + 8, packet.argc);
    if (!Number.isInteger(packet.reserved) || packet.reserved < 0 || packet.reserved > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "RegistryRecord.reservedが整数幅の範囲外です。");
    }
    view.setUint8(offset + 9, packet.reserved);
}

export interface WireProvisionFrame {
    op: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
function writeProvisionFrame(view: DataView, offset: number, packet: WireProvisionFrame): void {
    region(view, offset, 1);
    if (!Number.isInteger(packet.op) || packet.op < 0 || packet.op > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "ProvisionFrame.opが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.op);
}

/** 固定領域と可変長本体を一度だけコピーして送信用に作る。 */
export function encodeProvisionFrame(packet: WireProvisionFrame, tail?: Uint8Array): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(1 + (tail?.byteLength ?? 0));
    writeProvisionFrame(new DataView(bytes.buffer), 0, packet);
    if (tail) {
        bytes.set(tail, 1);
    }
    return bytes;
}

export interface WireDeviceTag {
    deviceType: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
export function writeDeviceTag(view: DataView, offset: number, packet: WireDeviceTag): void {
    region(view, offset, 1);
    if (!Number.isInteger(packet.deviceType) || packet.deviceType < 0 || packet.deviceType > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DeviceTag.deviceTypeが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.deviceType);
}

export interface WireDeviceServo {
    deviceType: number;
    channel: number;
    mode: number;
}

/** 必要な整数幅を検査して既存領域へ書く。 */
export function writeDeviceServo(view: DataView, offset: number, packet: WireDeviceServo): void {
    region(view, offset, 3);
    if (!Number.isInteger(packet.deviceType) || packet.deviceType < 0 || packet.deviceType > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DeviceServo.deviceTypeが整数幅の範囲外です。");
    }
    view.setUint8(offset + 0, packet.deviceType);
    if (!Number.isInteger(packet.channel) || packet.channel < 0 || packet.channel > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DeviceServo.channelが整数幅の範囲外です。");
    }
    view.setUint8(offset + 1, packet.channel);
    if (!Number.isInteger(packet.mode) || packet.mode < 0 || packet.mode > 255) {
        throw new RpcError(RpcCode.InvalidArgument, "DeviceServo.modeが整数幅の範囲外です。");
    }
    view.setUint8(offset + 2, packet.mode);
}

export interface WireTelemetryHeader {
    version: number;
    flags: number;
    sequence: number;
    millis: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readTelemetryHeader(view: DataView, offset = 0): WireTelemetryHeader {
    region(view, offset, 8);
    return {
        version: view.getUint8(offset + 0),
        flags: view.getUint8(offset + 1),
        sequence: view.getUint16(offset + 2, true),
        millis: view.getUint32(offset + 4, true),
    };
}

export interface WireImuRecord {
    deviceType: number;
    accX: number;
    accY: number;
    accZ: number;
    gyroX: number;
    gyroY: number;
    gyroZ: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readImuRecord(view: DataView, offset = 0): WireImuRecord {
    region(view, offset, 13);
    return {
        deviceType: view.getUint8(offset + 0),
        accX: view.getInt16(offset + 1, true),
        accY: view.getInt16(offset + 3, true),
        accZ: view.getInt16(offset + 5, true),
        gyroX: view.getInt16(offset + 7, true),
        gyroY: view.getInt16(offset + 9, true),
        gyroZ: view.getInt16(offset + 11, true),
    };
}

export interface WireDistanceRecord {
    deviceType: number;
    distanceMm: number;
}

/** 部分領域を復号する。全パケットの長さ・版・状態は呼出元で検査する。 */
export function readDistanceRecord(view: DataView, offset = 0): WireDistanceRecord {
    region(view, offset, 3);
    return {
        deviceType: view.getUint8(offset + 0),
        distanceMm: view.getUint16(offset + 1, true),
    };
}

export function validDebugResult(packet: WireDebugResult): boolean {
    return (packet.state <= 5) && (packet.reserved === 0);
}

export function validRemoteEvent(packet: WireRemoteEvent): boolean {
    return (packet.argc <= 1);
}

export function validDeviceServo(packet: WireDeviceServo): boolean {
    return (packet.channel <= 15) && (packet.mode <= 1);
}

export function validTelemetryHeader(packet: WireTelemetryHeader): boolean {
    return (packet.version === 3);
}

export function validDistanceRecord(packet: WireDistanceRecord): boolean {
    return (packet.distanceMm === 65535 || (packet.distanceMm >= 20 && packet.distanceMm <= 4000));
}

export const DeviceInfoRecordsLimits = { maxRecords: 20, maxBytes: 20 } as const;

/** バイト位置を含まない、登録情報または全件検証済みの測定値。 */
export type DeviceInfoRecordsRecord = WireDeviceTag | WireDeviceServo;

/** 型付きの登録情報を上限内で一括生成する。未使用の0は送信しない。 */
export function encodeDeviceInfoRecords(records: readonly DeviceInfoRecordsRecord[]): Uint8Array {
    if (records.length > 20) {
        throw new RpcError(RpcCode.InvalidArgument, "登録件数が上限を超えています。");
    }
    const bytes = new Uint8Array(20);
    const view = new DataView(bytes.buffer);
    let offset = 0;
    for (const record of records) {
        offset = writeDeviceInfoRecordsRecord(view, offset, record);
    }
    return bytes.subarray(0, offset);
}

/** 所有者の機器情報を1レコード書く。サイズを含む構造体の直接送信は行わない。 */
function writeDeviceInfoRecordsRecord(view: DataView, offset: number, packet: DeviceInfoRecordsRecord): number {
    switch (packet.deviceType) {
        case 0: {
            const record = packet as WireDeviceTag;
            writeDeviceTag(view, offset, record);
            return offset + 1;
        }
        case 1: {
            const record = packet as WireDeviceTag;
            writeDeviceTag(view, offset, record);
            return offset + 1;
        }
        case 2: {
            const record = packet as WireDeviceTag;
            writeDeviceTag(view, offset, record);
            return offset + 1;
        }
        case 3: {
            const record = packet as WireDeviceTag;
            writeDeviceTag(view, offset, record);
            return offset + 1;
        }
        case 128: {
            const record = packet as WireDeviceServo;
            if (!validDeviceServo(record)) {
                throw new RpcError(RpcCode.InvalidArgument, "機器情報が範囲外です。");
            }
            writeDeviceServo(view, offset, record);
            return offset + 3;
        }
        default:
            throw new RpcError(RpcCode.InvalidArgument, "機器種別が不正です。");
    }
}

export const TelemetryRecordsLimits = { maxRecords: 20, maxBytes: 268 } as const;

/** 検証済みの値。未測定の予約値はundefinedへ変換する。 */
export type ImuRecordValue = WireImuRecord;

/** 検証済みの値。未測定の予約値はundefinedへ変換する。 */
export type DistanceRecordValue = Omit<WireDistanceRecord, "distanceMm"> & { distanceMm: number | undefined; };

/** バイト位置を含まない、登録情報または全件検証済みの測定値。 */
export type TelemetryRecordsRecord = ImuRecordValue | DistanceRecordValue;

export function TelemetryRecordsRecordLength(kind: number): number {
    switch (kind) {
        case 0:
            return 13;
        case 2:
            return 3;
        default:
            return 0;
    }
}

/** 全件を復号・検査し終えてから値を返す。登録順との照合・反映は所有者が行う。 */
export function readTelemetryRecords(view: DataView): { header: WireTelemetryHeader; records: readonly TelemetryRecordsRecord[] } {
    if (view.byteLength < 8 || view.byteLength > 268) {
        throw new RpcError(RpcCode.InvalidArgument, "TelemetryRecordsの長さが不正です。");
    }
    const header = readTelemetryHeader(view);
    if (!validTelemetryHeader(header)) {
        throw new RpcError(RpcCode.InvalidArgument, "レコード列の版が不正です。");
    }
    const records: TelemetryRecordsRecord[] = [];
    let offset = 8;
    while (offset < view.byteLength) {
        const kind = view.getUint8(offset);
        const length = TelemetryRecordsRecordLength(kind);
        if (records.length >= 20 || !length || offset + length > view.byteLength) {
            throw new RpcError(RpcCode.InvalidArgument, "レコード列の種別・長さ・件数が不正です。");
        }
        switch (kind) {
            case 0: {
                const record = readImuRecord(view, offset);
                const value: ImuRecordValue = record;
                records.push(value);
                break;
            }
            case 2: {
                const record = readDistanceRecord(view, offset);
                if (!validDistanceRecord(record)) {
                    throw new RpcError(RpcCode.InvalidArgument, "レコードの値が範囲外です。");
                }
                const value: DistanceRecordValue = record;
                value.distanceMm = value.distanceMm === 65535 ? undefined : value.distanceMm;
                records.push(value);
                break;
            }
        }
        offset += length;
    }
    return { header, records };
}

/** .protoの段階転送。位置はunitBytes単位、確定前の内容は機能へ反映しない。 */
export const uploadLayouts = {
    "Program": {
        "begin": 1,
        "data": 2,
        "commit": 3,
        "abort": 4,
        "headerLength": 10,
        "beginLength": 10,
        "dataLength": 10,
        "sizeOffset": 6,
        "offsetOffset": 6,
        "sizeBytes": 4,
        "offsetBytes": 4,
        "unitBytes": 1,
        "acknowledgeEach": false,
        "receiveTimeoutMs": 15000,
        "replyTimeoutMs": 10000,
        "pollIntervalMs": 20
    },
    "Breakpoints": {
        "begin": 1,
        "data": 2,
        "commit": 3,
        "abort": 6,
        "headerLength": 8,
        "beginLength": 12,
        "dataLength": 12,
        "sizeOffset": 8,
        "offsetOffset": 8,
        "sizeBytes": 4,
        "offsetBytes": 4,
        "unitBytes": 2,
        "acknowledgeEach": true,
        "receiveTimeoutMs": 5000,
        "replyTimeoutMs": 2500,
        "pollIntervalMs": 8
    },
    "Points": {
        "begin": 7,
        "data": 8,
        "commit": 9,
        "abort": 6,
        "headerLength": 8,
        "beginLength": 12,
        "dataLength": 12,
        "sizeOffset": 8,
        "offsetOffset": 8,
        "sizeBytes": 4,
        "offsetBytes": 4,
        "unitBytes": 2,
        "acknowledgeEach": true,
        "receiveTimeoutMs": 5000,
        "replyTimeoutMs": 2500,
        "pollIntervalMs": 8
    },
    "Remote": {
        "begin": 1,
        "data": 2,
        "commit": 3,
        "abort": 5,
        "headerLength": 8,
        "beginLength": 10,
        "dataLength": 10,
        "sizeOffset": 8,
        "offsetOffset": 8,
        "sizeBytes": 2,
        "offsetBytes": 2,
        "unitBytes": 1,
        "acknowledgeEach": true,
        "receiveTimeoutMs": 2500,
        "replyTimeoutMs": 2500,
        "pollIntervalMs": 10
    }
} as const;

/** 宣言した形式・対応・結果を照合する。空Event・処理途中・待機対象以外は宣言に従う。 */
export function acceptTransferResult(view: DataView, expected: Pick<WireTransferResult, "transfer" | "op" | "state"> & Partial<Pick<WireTransferResult, "received">>): WireTransferResult | undefined {
    if (view.byteLength !== 20) {
        throw new Error("通信結果の長さが不正です。");
    }
    const result = readTransferResult(view);
    if (result.version !== 3) {
        throw new Error("通信結果の形式が不正です。");
    }
    if (result.transfer !== expected.transfer) {
        return undefined;
    }
    if (result.code !== 0) {
        throw new Error(`通信結果: ${wireMessages.TransferCode[result.code] ?? `code=${result.code}`}`);
    }
    if (result.op !== expected.op || result.state !== expected.state) {
        return undefined;
    }
    if (expected.received !== undefined && result.received !== expected.received || result.revision === 0) {
        throw new Error("通信結果の確定値が一致しません。");
    }
    return result;
}
/** 宣言した形式・対応・結果を照合する。空Event・処理途中・待機対象以外は宣言に従う。 */
export function acceptDebugResult(view: DataView, expected: Pick<WireDebugResult, "request" | "op"> & Partial<Pick<WireDebugResult, "revision" | "value" | "extra">>): WireDebugResult | undefined {
    if (view.byteLength !== 20) {
        throw new Error("通信結果の長さが不正です。");
    }
    const result = readDebugResult(view);
    if (result.version !== 2 || result.state > 5 || result.reserved !== 0) {
        throw new Error("通信結果の形式が不正です。");
    }
    if (result.request !== expected.request || result.op !== expected.op) {
        return undefined;
    }
    if (result.code !== 0) {
        throw new Error(`通信結果: ${wireMessages.DebugCode[result.code] ?? `code=${result.code}`}`);
    }
    if (expected.revision !== undefined && result.revision !== expected.revision || expected.value !== undefined && result.value !== expected.value || expected.extra !== undefined && result.extra !== expected.extra) {
        throw new Error("通信結果の確定値が一致しません。");
    }
    return result;
}
/** 宣言した形式・対応・結果を照合する。空Event・処理途中・待機対象以外は宣言に従う。 */
export function acceptRemoteResult(view: DataView, expected: Pick<WireRemoteResult, "op" | "sequence" | "nonce">): WireRemoteResult | undefined {
    if (view.byteLength !== 20) {
        throw new Error("通信結果の長さが不正です。");
    }
    const result = readRemoteResult(view);
    if (result.version !== 3) {
        throw new Error("通信結果の形式が不正です。");
    }
    if (result.op !== expected.op || result.sequence !== expected.sequence || result.nonce !== expected.nonce) {
        return undefined;
    }
    if (result.code !== 0) {
        throw new Error(`通信結果: ${wireMessages.RemoteCode[result.code] ?? `code=${result.code}`}`);
    }
    return result;
}
/** 宣言した形式・対応・結果を照合する。空Event・処理途中・待機対象以外は宣言に従う。 */
export function acceptRemoteEvent(view: DataView, expected: Pick<WireRemoteEvent, "nonce"> & Partial<Pick<WireRemoteEvent, "kind">>): WireRemoteEvent | undefined {
    if (view.byteLength !== 20) {
        throw new Error("通信結果の長さが不正です。");
    }
    const result = readRemoteEvent(view);
    if (result.version !== 3 || (result.kind !== 0 && (result.argc > 1))) {
        throw new Error("通信結果の形式が不正です。");
    }
    if (result.nonce !== expected.nonce) {
        throw new Error("通信の接続または実行世代が変わりました。");
    }
    if (result.kind === 0) {
        return undefined;
    }
    if (result.error !== 0) {
        throw new Error(`通信結果: ${wireMessages.RemoteCode[result.error] ?? `code=${result.error}`}`);
    }
    if (expected.kind !== undefined && result.kind !== expected.kind || result.id === 0 || result.object === 0 || result.method === 0) {
        throw new Error("通信結果の確定値が一致しません。");
    }
    return result;
}

/** 宣言した操作・固定領域と応答の対応を組み立てる。転送bodyは共通手順から借用する。 */
export function makeDebugQuery(request: number): DebugRequest {
    const op = wireValues.DebugOperation.Query;
    return { bytes: encodeDebugHeader({ version: 2, op: op, request: request, revision: 0 }), expected: { op, request } };
}
/** 宣言した操作・固定領域と応答の対応を組み立てる。転送bodyは共通手順から借用する。 */
export function makeDebugChunk(request: number, revision: number, stopId: number, offset: number): DebugRequest {
    const op = wireValues.DebugOperation.Chunk;
    return { bytes: encodeDebugChunk({ version: 2, op: op, request: request, revision: revision, stopId: stopId, offset: offset }), expected: { op, request, revision } };
}
/** 宣言した操作・固定領域と応答の対応を組み立てる。転送bodyは共通手順から借用する。 */
export function makeDebugClear(request: number, revision: number): DebugRequest {
    const op = wireValues.DebugOperation.Clear;
    return { bytes: encodeDebugHeader({ version: 2, op: op, request: request, revision: revision }), expected: { op, request, revision } };
}
/** 宣言した操作・固定領域と応答の対応を組み立てる。転送bodyは共通手順から借用する。 */
export function makeDebugExecute(op: number, request: number, revision: number, stopId: number): DebugRequest {
    return { bytes: encodeDebugExecute({ version: 2, op: op, request: request, revision: revision, stopId: stopId }), expected: { op, request, revision } };
}
/** 宣言した操作・固定領域と応答の対応を組み立てる。転送bodyは共通手順から借用する。 */
export function makeDebugBreakpoints(op: number, request: number, revision: number, body: Uint8Array): DebugRequest {
    return { bytes: encodeDebugHeader({ version: 2, op: op, request: request, revision: revision }, body), expected: { op, request, revision } };
}
/** 宣言した操作・固定領域と応答の対応を組み立てる。転送bodyは共通手順から借用する。 */
export function makeDebugPoints(op: number, request: number, revision: number, body: Uint8Array): DebugRequest {
    return { bytes: encodeDebugHeader({ version: 2, op: op, request: request, revision: revision }, body), expected: { op, request, revision } };
}
/** 共通交換へ渡す要求。番号・世代は呼出元が採番し、確認済み応答は既存のaccept関数を使う。 */
export interface DebugRequest {
    bytes: Uint8Array;
    expected: Parameters<typeof acceptDebugResult>[1];
}
