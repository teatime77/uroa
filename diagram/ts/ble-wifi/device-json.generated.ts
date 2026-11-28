/** transport.protoから自動生成。手動編集しない。 */

import type { BytecodeChannel } from "./bytecode-transfer";

import type { DebugChannel } from "./debug-protocol";

export interface JsonEndpointFields {
    id: string;
    name: string;
    host: string;
    ip: string;
    port: number;
    wsPort: number;
    cameraPort: number;
    camera: boolean;
}

/** フィールドを借用する。意味・型の厳密検査は従来の機器/署名の検査へ委譲する。 */
export function readEndpointFields(input: unknown): JsonEndpointFields {
    if (typeof input !== "object" || input === null) {
        throw new Error("JSON応答が不正です。");
    }
    const value = input as Record<string, unknown>;
    return {
        id: value.id as string,
        name: value.name as string,
        host: value.host as string,
        ip: value.ip as string,
        port: value.port as number,
        wsPort: value.wsPort as number,
        cameraPort: value.cameraPort as number,
        camera: value.camera as boolean,
    };
}

export interface JsonProvisionQuery {
    op: string;
    page?: number;
}

/** JSON.stringifyへ渡す宣言順のフィールドを作る。資格情報を保持・記録しない。 */
export function makeProvisionQuery(value: JsonProvisionQuery): JsonProvisionQuery {
    return {
        op: value.op,
        page: value.page,
    };
}

export interface JsonProvisionList {
    op: "list";
    page: number;
}

/** JSON.stringifyへ渡す宣言順のフィールドを作る。資格情報を保持・記録しない。 */
export function makeProvisionList(value: Omit<JsonProvisionList, "op">): JsonProvisionList {
    return {
        op: "list",
        page: value.page,
    };
}

export interface JsonProvisionConfigure {
    op: "configure";
    ssid: string;
    password: string;
}

/** JSON.stringifyへ渡す宣言順のフィールドを作る。資格情報を保持・記録しない。 */
export function makeProvisionConfigure(value: Omit<JsonProvisionConfigure, "op">): JsonProvisionConfigure {
    return {
        op: "configure",
        ssid: value.ssid,
        password: value.password,
    };
}

export interface JsonHttpClaim {
    challenge: string;
    proof: string;
}

/** JSON.stringifyへ渡す宣言順のフィールドを作る。資格情報を保持・記録しない。 */
export function makeHttpClaim(value: JsonHttpClaim): JsonHttpClaim {
    return {
        challenge: value.challenge,
        proof: value.proof,
    };
}

export interface JsonSocketClaim {
    op: "claim";
    challenge: string;
    proof: string;
    origin: string;
}

/** JSON.stringifyへ渡す宣言順のフィールドを作る。資格情報を保持・記録しない。 */
export function makeSocketClaim(value: Omit<JsonSocketClaim, "op">): JsonSocketClaim {
    return {
        op: "claim",
        challenge: value.challenge,
        proof: value.proof,
        origin: value.origin,
    };
}

export interface JsonSocketCommand {
    op: string;
    session: string;
    counter: number;
    data: string;
    mac: string;
}

/** JSON.stringifyへ渡す宣言順のフィールドを作る。資格情報を保持・記録しない。 */
export function makeSocketCommand(value: JsonSocketCommand): JsonSocketCommand {
    return {
        op: value.op,
        session: value.session,
        counter: value.counter,
        data: value.data,
        mac: value.mac,
    };
}

export interface JsonReadReply {
    session: string;
    counter: string;
    data: string;
    proof: string;
}

/** フィールドを借用する。意味・型の厳密検査は従来の機器/署名の検査へ委譲する。 */
export function readReadReply(input: unknown): JsonReadReply {
    if (typeof input !== "object" || input === null) {
        throw new Error("JSON応答が不正です。");
    }
    const value = input as Record<string, unknown>;
    return {
        session: value.session as string,
        counter: value.counter as string,
        data: value.data as string,
        proof: value.proof as string,
    };
}

export interface JsonSocketPacket {
    data: string;
    counter: number;
    proof: string;
}

/** フィールドを借用する。意味・型の厳密検査は従来の機器/署名の検査へ委譲する。 */
export function readSocketPacket(input: unknown): JsonSocketPacket {
    if (typeof input !== "object" || input === null) {
        throw new Error("JSON応答が不正です。");
    }
    const value = input as Record<string, unknown>;
    return {
        data: value.data as string,
        counter: value.counter as number,
        proof: value.proof as string,
    };
}

export interface JsonEventsReply {
    packets: readonly string[];
    session: string;
    counter: string;
    proof: string;
}

/** フィールドを借用する。意味・型の厳密検査は従来の機器/署名の検査へ委譲する。 */
export function readEventsReply(input: unknown): JsonEventsReply {
    if (typeof input !== "object" || input === null) {
        throw new Error("JSON応答が不正です。");
    }
    const value = input as Record<string, unknown>;
    return {
        packets: value.packets as readonly string[],
        session: value.session as string,
        counter: value.counter as string,
        proof: value.proof as string,
    };
}

export const provisionOps = {
    "info": "info",
    "scan": "scan",
    "list": "list",
    "configure": "configure",
    "forget": "forget"
} as const;

export const transportRoutes = {
    "Info": {
        "name": "Info",
        "op": "",
        "min_bytes": 0,
        "max_bytes": 0,
        "path": "/info",
        "verb": "GET",
        "server_method": "info"
    },
    "Claim": {
        "name": "Claim",
        "op": "",
        "min_bytes": 0,
        "max_bytes": 0,
        "path": "/claim",
        "verb": "POST",
        "server_method": "claimHTTP"
    },
    "Command": {
        "name": "Command",
        "op": "command",
        "min_bytes": 10,
        "max_bytes": 10,
        "path": "/command",
        "verb": "POST",
        "authenticated": true,
        "callback": "command",
        "required": true,
        "stack_buffer": true,
        "server_method": "controlHTTP"
    },
    "DeviceInfo": {
        "name": "DeviceInfo",
        "op": "device-info",
        "min_bytes": 0,
        "max_bytes": 20,
        "path": "/device-info",
        "verb": "POST",
        "authenticated": true,
        "callback": "deviceInfo",
        "server_method": "controlHTTP"
    },
    "Bytecode": {
        "name": "Bytecode",
        "op": "bytecode",
        "min_bytes": 10,
        "max_bytes": 1024,
        "path": "/bytecode",
        "verb": "POST",
        "authenticated": true,
        "callback": "bytecode",
        "channel": "Bytecode",
        "client_method": "write",
        "server_method": "controlHTTP"
    },
    "BytecodeResult": {
        "name": "BytecodeResult",
        "op": "",
        "min_bytes": 20,
        "max_bytes": 20,
        "path": "/bytecode-result",
        "verb": "GET",
        "authenticated": true,
        "storage": "bytecodeResult_",
        "channel": "Bytecode",
        "client_method": "readResult",
        "server_method": "controlValueHTTP"
    },
    "DebugControl": {
        "name": "DebugControl",
        "op": "debug-control",
        "min_bytes": 8,
        "max_bytes": 20,
        "path": "/debug-control",
        "verb": "POST",
        "authenticated": true,
        "callback": "debug",
        "channel": "Debug",
        "client_method": "writeControl",
        "server_method": "controlHTTP"
    },
    "DebugResult": {
        "name": "DebugResult",
        "op": "",
        "min_bytes": 20,
        "max_bytes": 20,
        "path": "/debug-result",
        "verb": "GET",
        "authenticated": true,
        "storage": "debugResult_",
        "channel": "Debug",
        "client_method": "readResult",
        "server_method": "controlValueHTTP"
    },
    "DebugEvent": {
        "name": "DebugEvent",
        "op": "",
        "min_bytes": 20,
        "max_bytes": 20,
        "path": "/debug-event",
        "verb": "GET",
        "authenticated": true,
        "storage": "debugEvent_",
        "channel": "Debug",
        "client_method": "readEvent",
        "server_method": "controlValueHTTP"
    },
    "DebugData": {
        "name": "DebugData",
        "op": "",
        "min_bytes": 1,
        "max_bytes": 20,
        "path": "/debug-data",
        "verb": "GET",
        "authenticated": true,
        "storage": "debugData_",
        "channel": "Debug",
        "client_method": "readData",
        "server_method": "controlValueHTTP"
    },
    "Events": {
        "name": "Events",
        "op": "",
        "min_bytes": 0,
        "max_bytes": 0,
        "path": "/events",
        "verb": "GET",
        "authenticated": true,
        "server_method": "eventsHTTP"
    },
    "Release": {
        "name": "Release",
        "op": "",
        "min_bytes": 0,
        "max_bytes": 0,
        "path": "/release",
        "verb": "POST",
        "authenticated": true,
        "server_method": "releaseHTTP"
    },
    "Capture": {
        "name": "Capture",
        "op": "",
        "min_bytes": 0,
        "max_bytes": 1048576,
        "path": "/capture",
        "verb": "GET",
        "authenticated": true,
        "mime": "image/jpeg",
        "camera": true,
        "server_method": "imageHTTP"
    }
} as const;

export type TransportResource = typeof transportRoutes[keyof typeof transportRoutes];

export const signedReadPaths: readonly string[] = ["/bytecode-result","/debug-result","/debug-event","/debug-data","/events"];

/** 接続世代のcheckと既存の署名付きI/Oへ生成した窓口を接続する。 */
export function createBytecodeChannel(check: () => void, write: (route: TransportResource, bytes: Uint8Array) => Promise<void>,
    read: (route: TransportResource) => Promise<DataView>): BytecodeChannel {
    return {
        packetLength: 1024,
        write: async bytes => {
            check();
            if (bytes.byteLength < 10 || bytes.byteLength > 1024) {
                throw new Error("送信サイズが窓口の範囲外です。");
            }
            await write(transportRoutes.Bytecode, bytes);
        },
        readResult: () => {
            check();
            return read(transportRoutes.BytecodeResult);
        },
    };
}

/** 接続世代のcheckと既存の署名付きI/Oへ生成した窓口を接続する。 */
export function createDebugChannel(check: () => void, write: (route: TransportResource, bytes: Uint8Array) => Promise<void>,
    read: (route: TransportResource) => Promise<DataView>): DebugChannel {
    return {

        writeControl: async bytes => {
            check();
            if (bytes.byteLength < 8 || bytes.byteLength > 20) {
                throw new Error("送信サイズが窓口の範囲外です。");
            }
            await write(transportRoutes.DebugControl, bytes);
        },
        readResult: () => {
            check();
            return read(transportRoutes.DebugResult);
        },
        readEvent: () => {
            check();
            return read(transportRoutes.DebugEvent);
        },
        readData: () => {
            check();
            return read(transportRoutes.DebugData);
        },
    };
}
