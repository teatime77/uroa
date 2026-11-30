/** protocol.protoと参照先から自動生成。編集は生成元で行う。 */


import type { RpcByteView } from "./protocol-types";

import type { CommandOpcode, RemoteOperation, RpcCode, RemoteKind, DataType, ValueTag, TransferPhase, TransferGroup, Call, ProtocolChannelId, StatusCode, TransferOperation, TransferCode, TransferState, DebugCode, DebugOperation, ProvisionOperation, DeviceKind } from "./protocol-constants.generated";



/** CommandPacketの固定領域。wire長は10バイト。 */
export interface CommandPacket {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** opcode。offset=1、1バイト。 */
    opcode: CommandOpcode;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** channel。offset=4、1バイト。 */
    channel: number;
    /** reserved。offset=5、1バイト。 */
    reserved?: number;
    /** value。offset=6、2バイト。 */
    value: number;
    /** duration。offset=8、2バイト。 */
    duration: number;
}

/** CommandPacketのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const CommandPacketLayout = {
    ByteLength: 10,
    version: 0,
    opcode: 1,
    sequence: 2,
    channel: 4,
    reserved: 5,
    value: 6,
    duration: 8,
} as const;

/** NoHeaderの固定領域。wire長は0バイト。 */
export interface NoHeader {

}

/** NoHeaderのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const NoHeaderLayout = {
    ByteLength: 0,

} as const;

/** DeviceTagの固定領域。wire長は1バイト。 */
export interface DeviceTag {
    /** deviceType。offset=0、1バイト。 */
    deviceType: number;
}

/** DeviceTagのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DeviceTagLayout = {
    ByteLength: 1,
    deviceType: 0,
} as const;

/** DeviceServoの固定領域。wire長は3バイト。 */
export interface DeviceServo {
    /** deviceType。offset=0、1バイト。 */
    deviceType: number;
    /** channel。offset=1、1バイト。 */
    channel: number;
    /** mode。offset=2、1バイト。 */
    mode: number;
}

/** DeviceServoのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DeviceServoLayout = {
    ByteLength: 3,
    deviceType: 0,
    channel: 1,
    mode: 2,
} as const;

/** DebugHeaderの固定領域。wire長は8バイト。 */
export interface DebugHeader {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: number;
    /** request。offset=2、2バイト。 */
    request: number;
    /** revision。offset=4、4バイト。 */
    revision: number;
}

/** DebugHeaderのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DebugHeaderLayout = {
    ByteLength: 8,
    version: 0,
    op: 1,
    request: 2,
    revision: 4,
} as const;

/** DebugChunkの固定領域。wire長は16バイト。 */
export interface DebugChunk {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: number;
    /** request。offset=2、2バイト。 */
    request: number;
    /** revision。offset=4、4バイト。 */
    revision: number;
    /** stopId。offset=8、4バイト。 */
    stopId: number;
    /** offset。offset=12、4バイト。 */
    offset: number;
}

/** DebugChunkのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DebugChunkLayout = {
    ByteLength: 16,
    version: 0,
    op: 1,
    request: 2,
    revision: 4,
    stopId: 8,
    offset: 12,
} as const;

/** DebugExecuteの固定領域。wire長は12バイト。 */
export interface DebugExecute {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: number;
    /** request。offset=2、2バイト。 */
    request: number;
    /** revision。offset=4、4バイト。 */
    revision: number;
    /** stopId。offset=8、4バイト。 */
    stopId: number;
}

/** DebugExecuteのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DebugExecuteLayout = {
    ByteLength: 12,
    version: 0,
    op: 1,
    request: 2,
    revision: 4,
    stopId: 8,
} as const;

/** RemoteRequestId4の固定領域。wire長は12バイト。 */
export interface RemoteRequestId4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
    /** id。offset=8、4バイト。 */
    id: number;
}

/** RemoteRequestId4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteRequestId4Layout = {
    ByteLength: 12,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
    id: 8,
} as const;

/** RemoteHeader4の固定領域。wire長は8バイト。 */
export interface RemoteHeader4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
}

/** RemoteHeader4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteHeader4Layout = {
    ByteLength: 8,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
} as const;

/** RemoteSelect4の固定領域。wire長は16バイト。 */
export interface RemoteSelect4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
    /** id。offset=8、4バイト。 */
    id: number;
    /** offset。offset=12、2バイト。 */
    offset: number;
    /** length。offset=14、2バイト。 */
    length: number;
}

/** RemoteSelect4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteSelect4Layout = {
    ByteLength: 16,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
    id: 8,
    offset: 12,
    length: 14,
} as const;

/** ProvisionFrameの固定領域。wire長は1バイト。 */
export interface ProvisionFrame {
    /** op。offset=0、1バイト。 */
    op: number;
}

/** ProvisionFrameのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const ProvisionFrameLayout = {
    ByteLength: 1,
    op: 0,
} as const;

/** StatusPacketの固定領域。wire長は12バイト。 */
export interface StatusPacket {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** code。offset=1、1バイト。 */
    code: number;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** flags。offset=4、1バイト。 */
    flags: number;
    /** channel。offset=5、1バイト。 */
    channel: number;
    /** current。offset=6、2バイト。 */
    current: number;
    /** target。offset=8、2バイト。 */
    target: number;
    /** remaining。offset=10、2バイト。 */
    remaining: number;
}

/** StatusPacketのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const StatusPacketLayout = {
    ByteLength: 12,
    version: 0,
    code: 1,
    sequence: 2,
    flags: 4,
    channel: 5,
    current: 6,
    target: 8,
    remaining: 10,
} as const;

/** TransferResultの固定領域。wire長は20バイト。 */
export interface TransferResult {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** code。offset=1、1バイト。 */
    code: number;
    /** transfer。offset=2、2バイト。 */
    transfer: number;
    /** frame。offset=4、2バイト。 */
    frame: number;
    /** op。offset=6、1バイト。 */
    op: number;
    /** state。offset=7、1バイト。 */
    state: number;
    /** received。offset=8、4バイト。 */
    received: number;
    /** revision。offset=12、4バイト。 */
    revision: number;
    /** 常に0。既存の20バイトRead枠を維持する。。offset=16、4バイト。 */
    reserved?: number;
}

/** TransferResultのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const TransferResultLayout = {
    ByteLength: 20,
    version: 0,
    code: 1,
    transfer: 2,
    frame: 4,
    op: 6,
    state: 7,
    received: 8,
    revision: 12,
    reserved: 16,
} as const;

/** DebugResultの固定領域。wire長は20バイト。 */
export interface DebugResult {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: number;
    /** request。offset=2、2バイト。 */
    request: number;
    /** code。offset=4、1バイト。 */
    code: number;
    /** state。offset=5、1バイト。 */
    state: number;
    /** reserved。offset=6、2バイト。 */
    reserved?: number;
    /** revision。offset=8、4バイト。 */
    revision: number;
    /** value。offset=12、4バイト。 */
    value: number;
    /** extra。offset=16、4バイト。 */
    extra: number;
}

/** DebugResultのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DebugResultLayout = {
    ByteLength: 20,
    version: 0,
    op: 1,
    request: 2,
    code: 4,
    state: 5,
    reserved: 6,
    revision: 8,
    value: 12,
    extra: 16,
} as const;

/** RemoteResult4の固定領域。wire長は20バイト。 */
export interface RemoteResult4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
    /** code。offset=8、1バイト。 */
    code: RpcCode;
    /** state。offset=9、1バイト。 */
    state: number;
    /** received。offset=10、2バイト。 */
    received: number;
    /** reserved。offset=12、4バイト。 */
    reserved?: number;
    /** extra。offset=16、4バイト。 */
    extra?: number;
}

/** RemoteResult4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteResult4Layout = {
    ByteLength: 20,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
    code: 8,
    state: 9,
    received: 10,
    reserved: 12,
    extra: 16,
} as const;

/** TelemetryHeaderの固定領域。wire長は8バイト。 */
export interface TelemetryHeader {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** flags。offset=1、1バイト。 */
    flags: number;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** millis。offset=4、4バイト。 */
    millis: number;
}

/** TelemetryHeaderのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const TelemetryHeaderLayout = {
    ByteLength: 8,
    version: 0,
    flags: 1,
    sequence: 2,
    millis: 4,
} as const;

/** ImuRecordの固定領域。wire長は13バイト。 */
export interface ImuRecord {
    /** deviceType。offset=0、1バイト。 */
    deviceType: number;
    /** accX。offset=1、2バイト。 */
    accX: number;
    /** accY。offset=3、2バイト。 */
    accY: number;
    /** accZ。offset=5、2バイト。 */
    accZ: number;
    /** gyroX。offset=7、2バイト。 */
    gyroX: number;
    /** gyroY。offset=9、2バイト。 */
    gyroY: number;
    /** gyroZ。offset=11、2バイト。 */
    gyroZ: number;
}

/** ImuRecordのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const ImuRecordLayout = {
    ByteLength: 13,
    deviceType: 0,
    accX: 1,
    accY: 3,
    accZ: 5,
    gyroX: 7,
    gyroY: 9,
    gyroZ: 11,
} as const;

/** DistanceRecordの固定領域。wire長は3バイト。 */
export interface DistanceRecord {
    /** deviceType。offset=0、1バイト。 */
    deviceType: number;
    /** distanceMm。offset=1、2バイト。 */
    distanceMm: number;
}

/** DistanceRecordのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DistanceRecordLayout = {
    ByteLength: 3,
    deviceType: 0,
    distanceMm: 1,
} as const;

/** DebugEventの固定領域。wire長は20バイト。 */
export interface DebugEvent {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** state。offset=1、1バイト。 */
    state: number;
    /** code。offset=2、1バイト。 */
    code: number;
    /** error。offset=3、1バイト。 */
    error: number;
    /** stopId。offset=4、4バイト。 */
    stopId: number;
    /** revision。offset=8、4バイト。 */
    revision: number;
    /** size。offset=12、4バイト。 */
    size: number;
    /** pc。offset=16、4バイト。 */
    pc: number;
}

/** DebugEventのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DebugEventLayout = {
    ByteLength: 20,
    version: 0,
    state: 1,
    code: 2,
    error: 3,
    stopId: 4,
    revision: 8,
    size: 12,
    pc: 16,
} as const;

/** RemoteEvent4の固定領域。wire長は20バイト。 */
export interface RemoteEvent4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** kind。offset=1、1バイト。 */
    kind: RemoteKind;
    /** nonce。offset=2、4バイト。 */
    nonce: number;
    /** id。offset=6、4バイト。 */
    id: number;
    /** object。offset=10、2バイト。 */
    object: number;
    /** method。offset=12、2バイト。 */
    method: number;
    /** argc。offset=14、1バイト。 */
    argc: number;
    /** flags。offset=15、1バイト。 */
    flags: number;
    /** total。offset=16、2バイト。 */
    total: number;
    /** code。offset=18、1バイト。 */
    code: RpcCode;
    /** reserved。offset=19、1バイト。 */
    reserved?: number;
}

/** RemoteEvent4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteEvent4Layout = {
    ByteLength: 20,
    version: 0,
    kind: 1,
    nonce: 2,
    id: 6,
    object: 10,
    method: 12,
    argc: 14,
    flags: 15,
    total: 16,
    code: 18,
    reserved: 19,
} as const;

/** TransferHeaderの固定領域。wire長は10バイト。 */
export interface TransferHeader {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: number;
    /** transfer。offset=2、2バイト。 */
    transfer: number;
    /** sequence。offset=4、2バイト。 */
    sequence: number;
    /** position。offset=6、4バイト。 */
    position: number;
}

/** TransferHeaderのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const TransferHeaderLayout = {
    ByteLength: 10,
    version: 0,
    op: 1,
    transfer: 2,
    sequence: 4,
    position: 6,
} as const;

/** DebugBeginの固定領域。wire長は12バイト。 */
export interface DebugBegin {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: number;
    /** request。offset=2、2バイト。 */
    request: number;
    /** revision。offset=4、4バイト。 */
    revision: number;
    /** count。offset=8、4バイト。 */
    count: number;
}

/** DebugBeginのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DebugBeginLayout = {
    ByteLength: 12,
    version: 0,
    op: 1,
    request: 2,
    revision: 4,
    count: 8,
} as const;

/** DebugDataの固定領域。wire長は12バイト。 */
export interface DebugData {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: number;
    /** request。offset=2、2バイト。 */
    request: number;
    /** revision。offset=4、4バイト。 */
    revision: number;
    /** index。offset=8、4バイト。 */
    index: number;
}

/** DebugDataのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const DebugDataLayout = {
    ByteLength: 12,
    version: 0,
    op: 1,
    request: 2,
    revision: 4,
    index: 8,
} as const;

/** RemoteBegin4の固定領域。wire長は10バイト。 */
export interface RemoteBegin4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
    /** total。offset=8、2バイト。 */
    total: number;
}

/** RemoteBegin4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteBegin4Layout = {
    ByteLength: 10,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
    total: 8,
} as const;

/** RemoteData4の固定領域。wire長は10バイト。 */
export interface RemoteData4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
    /** offset。offset=8、2バイト。 */
    offset: number;
}

/** RemoteData4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteData4Layout = {
    ByteLength: 10,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
    offset: 8,
} as const;

/** RemoteReplyBegin4の固定領域。wire長は16バイト。 */
export interface RemoteReplyBegin4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
    /** id。offset=8、4バイト。 */
    id: number;
    /** code。offset=12、1バイト。 */
    code: RpcCode;
    /** reserved。offset=13、1バイト。 */
    reserved?: number;
    /** total。offset=14、2バイト。 */
    total: number;
}

/** RemoteReplyBegin4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteReplyBegin4Layout = {
    ByteLength: 16,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
    id: 8,
    code: 12,
    reserved: 13,
    total: 14,
} as const;

/** RemoteReplyData4の固定領域。wire長は14バイト。 */
export interface RemoteReplyData4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** op。offset=1、1バイト。 */
    op: RemoteOperation;
    /** sequence。offset=2、2バイト。 */
    sequence: number;
    /** nonce。offset=4、4バイト。 */
    nonce: number;
    /** id。offset=8、4バイト。 */
    id: number;
    /** offset。offset=12、2バイト。 */
    offset: number;
}

/** RemoteReplyData4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RemoteReplyData4Layout = {
    ByteLength: 14,
    version: 0,
    op: 1,
    sequence: 2,
    nonce: 4,
    id: 8,
    offset: 12,
} as const;

/** NoneValueの固定領域。wire長は1バイト。 */
export interface NoneValue {
    /** kind。offset=0、1バイト。 */
    kind?: number;
}

/** NoneValueのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const NoneValueLayout = {
    ByteLength: 1,
    kind: 0,
} as const;

/** IntegerValueの固定領域。wire長は5バイト。 */
export interface IntegerValue {
    /** kind。offset=0、1バイト。 */
    kind?: number;
    /** value。offset=1、4バイト。 */
    value: number;
}

/** IntegerValueのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const IntegerValueLayout = {
    ByteLength: 5,
    kind: 0,
    value: 1,
} as const;

/** FloatValueの固定領域。wire長は5バイト。 */
export interface FloatValue {
    /** kind。offset=0、1バイト。 */
    kind?: number;
    /** value。offset=1、4バイト。 */
    value: number;
}

/** FloatValueのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const FloatValueLayout = {
    ByteLength: 5,
    kind: 0,
    value: 1,
} as const;

/** StringValueの固定領域。wire長は3バイト。 */
export interface StringValue {
    /** kind。offset=0、1バイト。 */
    kind?: number;
    /** length。offset=1、2バイト。 */
    length: number;
}

/** StringValueのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const StringValueLayout = {
    ByteLength: 3,
    kind: 0,
    length: 1,
} as const;

/** ArrayValueの固定領域。wire長は6バイト。 */
export interface ArrayValue {
    /** kind。offset=0、1バイト。 */
    kind?: number;
    /** dtype。offset=1、1バイト。 */
    dtype: DataType;
    /** elements。offset=2、4バイト。 */
    elements: number;
}

/** ArrayValueのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const ArrayValueLayout = {
    ByteLength: 6,
    kind: 0,
    dtype: 1,
    elements: 2,
} as const;

/** RegistryHeader4の固定領域。wire長は4バイト。 */
export interface RegistryHeader4 {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** count。offset=1、1バイト。 */
    count: number;
    /** reserved。offset=2、2バイト。 */
    reserved?: number;
}

/** RegistryHeader4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RegistryHeader4Layout = {
    ByteLength: 4,
    version: 0,
    count: 1,
    reserved: 2,
} as const;

/** RegistryRecord4の固定領域。wire長は12バイト。 */
export interface RegistryRecord4 {
    /** native。offset=0、2バイト。 */
    native: number;
    /** object。offset=2、2バイト。 */
    object: number;
    /** method。offset=4、2バイト。 */
    method: number;
    /** classId。offset=6、2バイト。 */
    classId: number;
    /** argc。offset=8、1バイト。 */
    argc: number;
    /** flags。offset=9、1バイト。 */
    flags: number;
    /** result。offset=10、1バイト。 */
    result: ValueTag;
    /** dtype。offset=11、1バイト。 */
    dtype: DataType;
}

/** RegistryRecord4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RegistryRecord4Layout = {
    ByteLength: 12,
    native: 0,
    object: 2,
    method: 4,
    classId: 6,
    argc: 8,
    flags: 9,
    result: 10,
    dtype: 11,
} as const;

/** RegistryArgument4の固定領域。wire長は2バイト。 */
export interface RegistryArgument4 {
    /** type。offset=0、1バイト。 */
    type: ValueTag;
    /** dtype。offset=1、1バイト。 */
    dtype: DataType;
}

/** RegistryArgument4のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const RegistryArgument4Layout = {
    ByteLength: 2,
    type: 0,
    dtype: 1,
} as const;

/** BundleHeaderの固定領域。wire長は20バイト。 */
export interface BundleHeader {
    /** UPR2。offset=0、4バイト。 */
    signature?: number;
    /** version。offset=4、2バイト。 */
    version?: number;
    /** flags。offset=6、2バイト。 */
    flags: number;
    /** length。offset=8、4バイト。 */
    length: number;
    /** breakpoints。offset=12、4バイト。 */
    breakpoints: number;
    /** points。offset=16、4バイト。 */
    points: number;
}

/** BundleHeaderのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const BundleHeaderLayout = {
    ByteLength: 20,
    signature: 0,
    version: 4,
    flags: 6,
    length: 8,
    breakpoints: 12,
    points: 16,
} as const;

/** SnapshotHeaderの固定領域。wire長は24バイト。 */
export interface SnapshotHeader {
    /** version。offset=0、1バイト。 */
    version?: number;
    /** reason。offset=1、1バイト。 */
    reason: number;
    /** slotBytes。offset=2、2バイト。 */
    slotBytes: number;
    /** pc。offset=4、4バイト。 */
    pc: number;
    /** bp。offset=8、4バイト。 */
    bp: number;
    /** sp。offset=12、4バイト。 */
    sp: number;
    /** globals。offset=16、4バイト。 */
    globals: number;
    /** stack。offset=20、4バイト。 */
    stack: number;
}

/** SnapshotHeaderのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const SnapshotHeaderLayout = {
    ByteLength: 24,
    version: 0,
    reason: 1,
    slotBytes: 2,
    pc: 4,
    bp: 8,
    sp: 12,
    globals: 16,
    stack: 20,
} as const;

/** SnapshotValueの固定領域。wire長は8バイト。 */
export interface SnapshotValue {
    /** tag。offset=0、1バイト。 */
    tag: number;
    /** reserved。offset=1、1バイト。 */
    reserved: number;
    /** classId。offset=2、2バイト。 */
    classId: number;
    /** payload。offset=4、4バイト。 */
    payload: number;
}

/** SnapshotValueのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const SnapshotValueLayout = {
    ByteLength: 8,
    tag: 0,
    reserved: 1,
    classId: 2,
    payload: 4,
} as const;

/** StringHeaderの固定領域。wire長は8バイト。 */
export interface StringHeader {
    /** id。offset=0、4バイト。 */
    id: number;
    /** length。offset=4、4バイト。 */
    length: number;
}

/** StringHeaderのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const StringHeaderLayout = {
    ByteLength: 8,
    id: 0,
    length: 4,
} as const;

/** Word32の固定領域。wire長は4バイト。 */
export interface Word32 {
    /** value。offset=0、4バイト。 */
    value: number;
}

/** Word32のwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const Word32Layout = {
    ByteLength: 4,
    value: 0,
} as const;

/** Pcの固定領域。wire長は2バイト。 */
export interface Pc {
    /** value。offset=0、2バイト。 */
    value: number;
}

/** Pcのwire配置。部分領域のcodecでもsizeofや手書きの幅を使わない。 */
export const PcLayout = {
    ByteLength: 2,
    value: 0,
} as const;

/** ローカルの種類。wireへ追加しない。 */
export enum ProtocolRequestKind {
    Unspecified = 0,
    Command = 1,
    Devices = 2,
    Query = 3,
    Clear = 4,
    Select = 5,
    Execute = 6,
    Acknowledge = 7,
    End = 8,
    RemoteSelect = 9,
    WifiReset = 10,
    WifiCommit = 11,
}

/** kindで選んだ固定領域と借用本体。失敗時は変更されない。 */
export interface ProtocolRequest {
    kind: ProtocolRequestKind;
    data: {
        command?: CommandPacket;
        devices?: NoHeader;
        query?: Omit<DebugHeader, "op"> & Partial<Pick<DebugHeader, "op">>;
        clear?: Omit<DebugHeader, "op"> & Partial<Pick<DebugHeader, "op">>;
        select?: Omit<DebugChunk, "op"> & Partial<Pick<DebugChunk, "op">>;
        execute?: DebugExecute;
        acknowledge?: Omit<RemoteRequestId4, "op"> & Partial<Pick<RemoteRequestId4, "op">>;
        end?: Omit<RemoteHeader4, "op"> & Partial<Pick<RemoteHeader4, "op">>;
        remoteSelect?: Omit<RemoteSelect4, "op"> & Partial<Pick<RemoteSelect4, "op">>;
        wifiReset?: Omit<ProvisionFrame, "op"> & Partial<Pick<ProvisionFrame, "op">>;
        wifiCommit?: Omit<ProvisionFrame, "op"> & Partial<Pick<ProvisionFrame, "op">>;
    };
    body: RpcByteView;
}

/** ローカルの種類。wireへ追加しない。 */
export enum ProtocolResultKind {
    Unspecified = 0,
    Status = 1,
    Program = 2,
    Debug = 3,
    Remote = 4,
    Wifi = 5,
}

/** kindで選んだ固定領域と借用本体。失敗時は変更されない。 */
export interface ProtocolResult {
    kind: ProtocolResultKind;
    data: {
        status?: StatusPacket;
        program?: TransferResult;
        debug?: DebugResult;
        remote?: RemoteResult4;
        wifi?: NoHeader;
    };
    body: RpcByteView;
}

/** ローカルの種類。wireへ追加しない。 */
export enum ProtocolNotificationKind {
    Unspecified = 0,
    Telemetry = 1,
    Status = 2,
    Debug = 3,
    Remote = 4,
}

/** kindで選んだ固定領域と借用本体。失敗時は変更されない。 */
export interface ProtocolNotification {
    kind: ProtocolNotificationKind;
    data: {
        telemetry?: TelemetryHeader;
        status?: StatusPacket;
        debug?: DebugEvent;
        remote?: RemoteEvent4;
    };
    body: RpcByteView;
}

/** ローカルの種類。wireへ追加しない。 */
export enum ProtocolTransferKind {
    Unspecified = 0,
    ProgramBegin = 1,
    ProgramData = 2,
    ProgramCommit = 3,
    ProgramAbort = 4,
    BreakpointsBegin = 5,
    BreakpointsData = 6,
    BreakpointsCommit = 7,
    PointsBegin = 8,
    PointsData = 9,
    PointsCommit = 10,
    SnapshotData = 11,
    RemoteBegin = 12,
    RemoteData = 13,
    RemoteCommit = 14,
    RemoteAbort = 15,
    ResultBegin = 16,
    ResultData = 17,
    ResultCommit = 18,
    RemoteBody = 19,
    WifiData = 20,
    WifiBegin = 21,
    WifiCommit = 22,
}

/** kindで選んだ固定領域と借用本体。失敗時は変更されない。 */
export interface ProtocolTransfer {
    kind: ProtocolTransferKind;
    data: {
        programBegin?: Omit<TransferHeader, "op" | "position"> & Partial<Pick<TransferHeader, "op" | "position">>;
        programData?: Omit<TransferHeader, "op" | "position"> & Partial<Pick<TransferHeader, "op" | "position">>;
        programCommit?: Omit<TransferHeader, "op"> & Partial<Pick<TransferHeader, "op">>;
        programAbort?: Omit<TransferHeader, "op"> & Partial<Pick<TransferHeader, "op">>;
        breakpointsBegin?: Omit<DebugBegin, "op" | "count"> & Partial<Pick<DebugBegin, "op" | "count">>;
        breakpointsData?: Omit<DebugData, "op" | "index"> & Partial<Pick<DebugData, "op" | "index">>;
        breakpointsCommit?: Omit<DebugHeader, "op"> & Partial<Pick<DebugHeader, "op">>;
        pointsBegin?: Omit<DebugBegin, "op" | "count"> & Partial<Pick<DebugBegin, "op" | "count">>;
        pointsData?: Omit<DebugData, "op" | "index"> & Partial<Pick<DebugData, "op" | "index">>;
        pointsCommit?: Omit<DebugHeader, "op"> & Partial<Pick<DebugHeader, "op">>;
        snapshotData?: NoHeader;
        remoteBegin?: Omit<RemoteBegin4, "op" | "total"> & Partial<Pick<RemoteBegin4, "op" | "total">>;
        remoteData?: Omit<RemoteData4, "op" | "offset"> & Partial<Pick<RemoteData4, "op" | "offset">>;
        remoteCommit?: Omit<RemoteHeader4, "op"> & Partial<Pick<RemoteHeader4, "op">>;
        remoteAbort?: Omit<RemoteHeader4, "op"> & Partial<Pick<RemoteHeader4, "op">>;
        resultBegin?: Omit<RemoteReplyBegin4, "op" | "total"> & Partial<Pick<RemoteReplyBegin4, "op" | "total">>;
        resultData?: Omit<RemoteReplyData4, "op" | "offset"> & Partial<Pick<RemoteReplyData4, "op" | "offset">>;
        resultCommit?: Omit<RemoteRequestId4, "op"> & Partial<Pick<RemoteRequestId4, "op">>;
        remoteBody?: NoHeader;
        wifiData?: Omit<ProvisionFrame, "op"> & Partial<Pick<ProvisionFrame, "op">>;
        wifiBegin?: Omit<ProvisionFrame, "op"> & Partial<Pick<ProvisionFrame, "op">>;
        wifiCommit?: Omit<ProvisionFrame, "op"> & Partial<Pick<ProvisionFrame, "op">>;
    };
    body: RpcByteView;
    /** 全長・位置のバイト単位の値。 */
    position: number;
}

/** ローカルの種類。wireへ追加しない。 */
export enum ProtocolValueKind {
    Unspecified = 0,
    None = 1,
    Integer = 2,
    Real = 3,
    Text = 4,
    Array = 5,
}

/** kindで選んだ固定領域と借用本体。失敗時は変更されない。 */
export interface ProtocolValue {
    kind: ProtocolValueKind;
    data: {
        none?: Omit<NoneValue, "kind"> & Partial<Pick<NoneValue, "kind">>;
        integer?: Omit<IntegerValue, "kind"> & Partial<Pick<IntegerValue, "kind">>;
        real?: Omit<FloatValue, "kind"> & Partial<Pick<FloatValue, "kind">>;
        text?: Omit<StringValue, "kind" | "length"> & Partial<Pick<StringValue, "kind" | "length">>;
        array?: Omit<ArrayValue, "kind" | "elements"> & Partial<Pick<ArrayValue, "kind" | "elements">>;
    };
    body: RpcByteView;
}

/** wireへそのまま並べない、共通転送の生成モデル。 */
export class TransferPlan {
    /** group。 */
    group: TransferGroup = 0;
    /** phase。 */
    phase: TransferPhase = 0;
    /** key。 */
    key: number = 0;
    /** maximum。 */
    maximum: number = 0;
    /** revision。 */
    revision: number = 0;
    /** code。 */
    code: RpcCode = 0;
    /** unknownLength。 */
    unknownLength: boolean = false;
    /** implicitPosition。 */
    implicitPosition: boolean = false;
    /** finalReplyOnly。 */
    finalReplyOnly: boolean = false;
}

/** wireへそのまま並べない、共通転送の生成モデル。 */
export class TransferReceipt {
    /** channel。 */
    channel: number = 0;
    /** id。 */
    id: number = 0;
    /** operation。 */
    operation: number = 0;
    /** nonce。 */
    nonce: number = 0;
    /** received。 */
    received: number = 0;
    /** revision。 */
    revision: number = 0;
    /** window。 */
    window: number = 0;
    /** code。 */
    code: RpcCode = 0;
    /** deviceCode。 */
    deviceCode: number = 0;
    /** ready。 */
    ready: boolean = false;
    /** state。 */
    state: number = 0;
}
