/** protocol.protoと参照先から自動生成。編集は生成元で行う。 */
export enum CommandOpcode {
    COMMAND_UNSPECIFIED = 0,
    ARM = 1,
    MOVE = 2,
    STOP = 3,
    STREAM = 4,
    PING = 5,
    INFO = 6,
    DISABLE = 7,
    ARM_SPEED = 8,
    SET_SPEED = 9,
    VM_START = 10,
    VM_STOP = 11,
}

export enum RemoteOperation {
    None = 0,
    Begin = 1,
    Data = 2,
    Commit = 3,
    Acknowledge = 4,
    End = 5,
    ResultBegin = 6,
    ResultData = 7,
    ResultCommit = 8,
    Select = 9,
}

export enum RpcCode {
    Ok = 0,
    Cancelled = 1,
    DeadlineExceeded = 2,
    Unavailable = 3,
    Unsupported = 4,
    InvalidArgument = 5,
    Busy = 6,
    Device = 7,
    Internal = 8,
}

export enum RemoteKind {
    Empty = 0,
    Request = 1,
    Fault = 2,
}

export enum DataType {
    None = 0,
    Uint8 = 1,
    Float32 = 2,
}

export enum ValueTag {
    None = 0,
    Integer = 1,
    Float = 2,
    String = 3,
    Array = 4,
}

export enum TransferPhase {
    None = 0,
    Begin = 1,
    Data = 2,
    Commit = 3,
    Abort = 4,
}

export enum TransferGroup {
    None = 0,
    Program = 1,
    Breakpoints = 2,
    Points = 3,
    Registry = 4,
    RemoteResult = 5,
    Wifi = 6,
}

export enum Call {
    Unspecified = 0,
    Register = 1,
    Upload = 2,
    Breakpoints = 3,
    Observe = 4,
    Execute = 5,
    WifiInfo = 6,
    WifiScan = 7,
    WifiConfigure = 8,
    WifiForget = 9,
    Registry = 10,
    Acknowledge = 11,
    End = 12,
}

export enum ProtocolChannelId {
    Unspecified = 0,
    Command = 1,
    Telemetry = 2,
    Status = 3,
    WifiConfig = 4,
    WifiResult = 5,
    DeviceInfo = 6,
    Program = 7,
    ProgramResult = 8,
    DebugControl = 9,
    DebugResult = 10,
    DebugEvent = 11,
    DebugData = 12,
    RemoteControl = 13,
    RemoteResult = 14,
    RemoteEvent = 15,
    RemoteData = 16,
}

export enum StatusCode {
    CODE_OK = 0,
    CODE_FORMAT = 1,
    CODE_RANGE = 2,
    CODE_NOT_ARMED = 3,
    CODE_HARDWARE = 4,
    CODE_BUSY = 5,
    CODE_IO_ERROR = 6,
    CODE_MODE = 7,
}

export enum TransferOperation {
    None = 0,
    Begin = 1,
    Data = 2,
    Commit = 3,
    Abort = 4,
}

export enum TransferCode {
    Ok = 0,
    Format = 1,
    Order = 2,
    Range = 3,
    Memory = 4,
    Reserved5 = 5,
    Invalid = 6,
    Timeout = 7,
    Busy = 8,
    Start = 9,
}

export enum TransferState {
    Idle = 0,
    Receiving = 1,
    Ready = 2,
    Failed = 3,
    Started = 4,
}

export enum DebugCode {
    Ok = 0,
    Format = 1,
    Order = 2,
    Range = 3,
    Memory = 4,
    Reserved5 = 5,
    Invalid = 6,
    Busy = 7,
    Stale = 8,
    Timeout = 9,
}

export enum DebugOperation {
    None = 0,
    Begin = 1,
    Data = 2,
    Commit = 3,
    Query = 4,
    Chunk = 5,
    Clear = 6,
    PointsBegin = 7,
    PointsData = 8,
    PointsCommit = 9,
    Continue = 10,
    Over = 11,
    In = 12,
    Out = 13,
}

export enum ProvisionOperation {
    Reset = 0,
    Append = 1,
    Commit = 2,
}

export enum DeviceKind {
    IMU6Axis = 0,
    IMU9Axis = 1,
    UltrasonicDistanceSensor = 2,
    Camera = 3,
    ServoMotor = 128,
}

/** 結果待ち・転送無進捗の共通期限と容量。 */
export const rpcLimits = {
    resultTimeoutMs: 10000,
    transferIdleTimeoutMs: 5000,
    pendingCalls: 32,
    remoteRequests: 8,
    remoteBindings: 32,
    arguments: 32,
    stringBytes: 1024,
    remoteBodyBytes: 8192,
    codeImageBytes: 131072,
    snapshotBytes: 262144,
    pollMs: 100,
} as const;

/** 生成したGATTサービスと窓口の上限。 */
export const protocolServiceUuid = "f3641400-00b0-4240-ba50-05ca45bf8abc";
export const channelMaximum = {"Command":10,"Telemetry":268,"Status":12,"WifiConfig":20,"WifiResult":512,"DeviceInfo":20,"Program":1024,"ProgramResult":20,"DebugControl":20,"DebugResult":20,"DebugEvent":20,"DebugData":20,"RemoteControl":1024,"RemoteResult":20,"RemoteEvent":20,"RemoteData":1024} as const;
