/** protocol.protoと参照先から自動生成。編集は生成元で行う。 */


import { RpcCode, ProtocolChannelId } from "./protocol-constants.generated";

import type { ProtocolBuffer, ProtocolChannel, RpcByteView } from "./protocol-types";

import * as m from "./protocol-messages.generated";

import { validView, writable, dataView, validUtf8, finiteArray } from "./protocol-codec-support";



function readCommandPacket(view: DataView): m.CommandPacket {
    return {
        version: view.getUint8(0),
        opcode: view.getUint8(1),
        sequence: view.getUint16(2, true),
        channel: view.getUint8(4),
        reserved: view.getUint8(5),
        value: view.getUint16(6, true),
        duration: view.getUint16(8, true),
    };
}

function validCommandPacket(value: m.CommandPacket): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 1 &&
        Number.isInteger(value.opcode) &&
        value.opcode >= 0 &&
        value.opcode <= 255 &&
        (value.opcode === 0 || value.opcode === 1 || value.opcode === 2 || value.opcode === 3 || value.opcode === 4 || value.opcode === 5 || value.opcode === 6 || value.opcode === 7 || value.opcode === 8 || value.opcode === 9 || value.opcode === 10 || value.opcode === 11) &&
        (value.opcode >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.channel) &&
        value.channel >= 0 &&
        value.channel <= 255 &&
        Number.isInteger(value.reserved!) &&
        value.reserved! >= 0 &&
        value.reserved! <= 255 &&
        value.reserved! === 0 &&
        Number.isInteger(value.value) &&
        value.value >= 0 &&
        value.value <= 65535 &&
        Number.isInteger(value.duration) &&
        value.duration >= 0 &&
        value.duration <= 65535;
}

function writeCommandPacket(view: DataView, value: m.CommandPacket): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.opcode);
    view.setUint16(2, value.sequence, true);
    view.setUint8(4, value.channel);
    view.setUint8(5, value.reserved!);
    view.setUint16(6, value.value, true);
    view.setUint16(8, value.duration, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeCommandPacket(input: m.CommandPacket, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 1, reserved: 0 };
    if (!validCommandPacket(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 10);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeCommandPacket(dataView({ data: output.data, length: 10 }), value);
    output.length = 10;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeCommandPacket(bytes: RpcByteView, output: m.CommandPacket): RpcCode {
    if (!validView(bytes) || bytes.length !== 10) {
        return RpcCode.InvalidArgument;
    }
    const value = readCommandPacket(dataView(bytes));
    if (!validCommandPacket(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readNoHeader(view: DataView): m.NoHeader {
    return {

    };
}

function validNoHeader(value: m.NoHeader): boolean {
    return true;
}

function writeNoHeader(view: DataView, value: m.NoHeader): void {

}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeNoHeader(input: m.NoHeader, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validNoHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 0);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeNoHeader(dataView({ data: output.data, length: 0 }), value);
    output.length = 0;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeNoHeader(bytes: RpcByteView, output: m.NoHeader): RpcCode {
    if (!validView(bytes) || bytes.length !== 0) {
        return RpcCode.InvalidArgument;
    }
    const value = readNoHeader(dataView(bytes));
    if (!validNoHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDeviceTag(view: DataView): m.DeviceTag {
    return {
        deviceType: view.getUint8(0),
    };
}

function validDeviceTag(value: m.DeviceTag): boolean {
    return Number.isInteger(value.deviceType) &&
        value.deviceType >= 0 &&
        value.deviceType <= 255;
}

function writeDeviceTag(view: DataView, value: m.DeviceTag): void {
    view.setUint8(0, value.deviceType);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDeviceTag(input: m.DeviceTag, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validDeviceTag(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 1);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDeviceTag(dataView({ data: output.data, length: 1 }), value);
    output.length = 1;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDeviceTag(bytes: RpcByteView, output: m.DeviceTag): RpcCode {
    if (!validView(bytes) || bytes.length !== 1) {
        return RpcCode.InvalidArgument;
    }
    const value = readDeviceTag(dataView(bytes));
    if (!validDeviceTag(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDeviceServo(view: DataView): m.DeviceServo {
    return {
        deviceType: view.getUint8(0),
        channel: view.getUint8(1),
        mode: view.getUint8(2),
    };
}

function validDeviceServo(value: m.DeviceServo): boolean {
    return Number.isInteger(value.deviceType) &&
        value.deviceType >= 0 &&
        value.deviceType <= 255 &&
        Number.isInteger(value.channel) &&
        value.channel >= 0 &&
        value.channel <= 255 &&
        (value.channel <= 15) &&
        Number.isInteger(value.mode) &&
        value.mode >= 0 &&
        value.mode <= 255 &&
        (value.mode <= 1);
}

function writeDeviceServo(view: DataView, value: m.DeviceServo): void {
    view.setUint8(0, value.deviceType);
    view.setUint8(1, value.channel);
    view.setUint8(2, value.mode);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDeviceServo(input: m.DeviceServo, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validDeviceServo(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 3);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDeviceServo(dataView({ data: output.data, length: 3 }), value);
    output.length = 3;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDeviceServo(bytes: RpcByteView, output: m.DeviceServo): RpcCode {
    if (!validView(bytes) || bytes.length !== 3) {
        return RpcCode.InvalidArgument;
    }
    const value = readDeviceServo(dataView(bytes));
    if (!validDeviceServo(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDebugHeader(view: DataView): m.DebugHeader {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        request: view.getUint16(2, true),
        revision: view.getUint32(4, true),
    };
}

function validDebugHeader(value: m.DebugHeader): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 2 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.request) &&
        value.request >= 0 &&
        value.request <= 65535 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295;
}

function writeDebugHeader(view: DataView, value: m.DebugHeader): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.request, true);
    view.setUint32(4, value.revision, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDebugHeader(input: m.DebugHeader, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 2 };
    if (!validDebugHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 8);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDebugHeader(dataView({ data: output.data, length: 8 }), value);
    output.length = 8;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDebugHeader(bytes: RpcByteView, output: m.DebugHeader): RpcCode {
    if (!validView(bytes) || bytes.length !== 8) {
        return RpcCode.InvalidArgument;
    }
    const value = readDebugHeader(dataView(bytes));
    if (!validDebugHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDebugChunk(view: DataView): m.DebugChunk {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        request: view.getUint16(2, true),
        revision: view.getUint32(4, true),
        stopId: view.getUint32(8, true),
        offset: view.getUint32(12, true),
    };
}

function validDebugChunk(value: m.DebugChunk): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 2 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.request) &&
        value.request >= 0 &&
        value.request <= 65535 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295 &&
        Number.isInteger(value.stopId) &&
        value.stopId >= 0 &&
        value.stopId <= 4294967295 &&
        Number.isInteger(value.offset) &&
        value.offset >= 0 &&
        value.offset <= 4294967295;
}

function writeDebugChunk(view: DataView, value: m.DebugChunk): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.request, true);
    view.setUint32(4, value.revision, true);
    view.setUint32(8, value.stopId, true);
    view.setUint32(12, value.offset, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDebugChunk(input: m.DebugChunk, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 2 };
    if (!validDebugChunk(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 16);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDebugChunk(dataView({ data: output.data, length: 16 }), value);
    output.length = 16;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDebugChunk(bytes: RpcByteView, output: m.DebugChunk): RpcCode {
    if (!validView(bytes) || bytes.length !== 16) {
        return RpcCode.InvalidArgument;
    }
    const value = readDebugChunk(dataView(bytes));
    if (!validDebugChunk(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDebugExecute(view: DataView): m.DebugExecute {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        request: view.getUint16(2, true),
        revision: view.getUint32(4, true),
        stopId: view.getUint32(8, true),
    };
}

function validDebugExecute(value: m.DebugExecute): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 2 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.request) &&
        value.request >= 0 &&
        value.request <= 65535 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295 &&
        Number.isInteger(value.stopId) &&
        value.stopId >= 0 &&
        value.stopId <= 4294967295;
}

function writeDebugExecute(view: DataView, value: m.DebugExecute): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.request, true);
    view.setUint32(4, value.revision, true);
    view.setUint32(8, value.stopId, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDebugExecute(input: m.DebugExecute, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 2 };
    if (!validDebugExecute(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 12);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDebugExecute(dataView({ data: output.data, length: 12 }), value);
    output.length = 12;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDebugExecute(bytes: RpcByteView, output: m.DebugExecute): RpcCode {
    if (!validView(bytes) || bytes.length !== 12) {
        return RpcCode.InvalidArgument;
    }
    const value = readDebugExecute(dataView(bytes));
    if (!validDebugExecute(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteRequestId4(view: DataView): m.RemoteRequestId4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
        id: view.getUint32(8, true),
    };
}

function validRemoteRequestId4(value: m.RemoteRequestId4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.id) &&
        value.id >= 0 &&
        value.id <= 4294967295 &&
        (value.id >= 1);
}

function writeRemoteRequestId4(view: DataView, value: m.RemoteRequestId4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
    view.setUint32(8, value.id, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteRequestId4(input: m.RemoteRequestId4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4 };
    if (!validRemoteRequestId4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 12);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteRequestId4(dataView({ data: output.data, length: 12 }), value);
    output.length = 12;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteRequestId4(bytes: RpcByteView, output: m.RemoteRequestId4): RpcCode {
    if (!validView(bytes) || bytes.length !== 12) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteRequestId4(dataView(bytes));
    if (!validRemoteRequestId4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteHeader4(view: DataView): m.RemoteHeader4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
    };
}

function validRemoteHeader4(value: m.RemoteHeader4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295;
}

function writeRemoteHeader4(view: DataView, value: m.RemoteHeader4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteHeader4(input: m.RemoteHeader4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4 };
    if (!validRemoteHeader4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 8);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteHeader4(dataView({ data: output.data, length: 8 }), value);
    output.length = 8;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteHeader4(bytes: RpcByteView, output: m.RemoteHeader4): RpcCode {
    if (!validView(bytes) || bytes.length !== 8) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteHeader4(dataView(bytes));
    if (!validRemoteHeader4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteSelect4(view: DataView): m.RemoteSelect4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
        id: view.getUint32(8, true),
        offset: view.getUint16(12, true),
        length: view.getUint16(14, true),
    };
}

function validRemoteSelect4(value: m.RemoteSelect4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.id) &&
        value.id >= 0 &&
        value.id <= 4294967295 &&
        (value.id >= 1) &&
        Number.isInteger(value.offset) &&
        value.offset >= 0 &&
        value.offset <= 65535 &&
        (value.offset <= 8192) &&
        Number.isInteger(value.length) &&
        value.length >= 0 &&
        value.length <= 65535 &&
        (value.length <= 1024);
}

function writeRemoteSelect4(view: DataView, value: m.RemoteSelect4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
    view.setUint32(8, value.id, true);
    view.setUint16(12, value.offset, true);
    view.setUint16(14, value.length, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteSelect4(input: m.RemoteSelect4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4 };
    if (!validRemoteSelect4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 16);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteSelect4(dataView({ data: output.data, length: 16 }), value);
    output.length = 16;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteSelect4(bytes: RpcByteView, output: m.RemoteSelect4): RpcCode {
    if (!validView(bytes) || bytes.length !== 16) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteSelect4(dataView(bytes));
    if (!validRemoteSelect4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readProvisionFrame(view: DataView): m.ProvisionFrame {
    return {
        op: view.getUint8(0),
    };
}

function validProvisionFrame(value: m.ProvisionFrame): boolean {
    return Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255;
}

function writeProvisionFrame(view: DataView, value: m.ProvisionFrame): void {
    view.setUint8(0, value.op);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeProvisionFrame(input: m.ProvisionFrame, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validProvisionFrame(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 1);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeProvisionFrame(dataView({ data: output.data, length: 1 }), value);
    output.length = 1;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeProvisionFrame(bytes: RpcByteView, output: m.ProvisionFrame): RpcCode {
    if (!validView(bytes) || bytes.length !== 1) {
        return RpcCode.InvalidArgument;
    }
    const value = readProvisionFrame(dataView(bytes));
    if (!validProvisionFrame(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readStatusPacket(view: DataView): m.StatusPacket {
    return {
        version: view.getUint8(0),
        code: view.getUint8(1),
        sequence: view.getUint16(2, true),
        flags: view.getUint8(4),
        channel: view.getUint8(5),
        current: view.getUint16(6, true),
        target: view.getUint16(8, true),
        remaining: view.getUint16(10, true),
    };
}

function validStatusPacket(value: m.StatusPacket): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 1 &&
        Number.isInteger(value.code) &&
        value.code >= 0 &&
        value.code <= 255 &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.flags) &&
        value.flags >= 0 &&
        value.flags <= 255 &&
        Number.isInteger(value.channel) &&
        value.channel >= 0 &&
        value.channel <= 255 &&
        Number.isInteger(value.current) &&
        value.current >= 0 &&
        value.current <= 65535 &&
        Number.isInteger(value.target) &&
        value.target >= 0 &&
        value.target <= 65535 &&
        Number.isInteger(value.remaining) &&
        value.remaining >= 0 &&
        value.remaining <= 65535;
}

function writeStatusPacket(view: DataView, value: m.StatusPacket): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.code);
    view.setUint16(2, value.sequence, true);
    view.setUint8(4, value.flags);
    view.setUint8(5, value.channel);
    view.setUint16(6, value.current, true);
    view.setUint16(8, value.target, true);
    view.setUint16(10, value.remaining, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeStatusPacket(input: m.StatusPacket, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 1 };
    if (!validStatusPacket(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 12);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeStatusPacket(dataView({ data: output.data, length: 12 }), value);
    output.length = 12;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeStatusPacket(bytes: RpcByteView, output: m.StatusPacket): RpcCode {
    if (!validView(bytes) || bytes.length !== 12) {
        return RpcCode.InvalidArgument;
    }
    const value = readStatusPacket(dataView(bytes));
    if (!validStatusPacket(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readTransferResult(view: DataView): m.TransferResult {
    return {
        version: view.getUint8(0),
        code: view.getUint8(1),
        transfer: view.getUint16(2, true),
        frame: view.getUint16(4, true),
        op: view.getUint8(6),
        state: view.getUint8(7),
        received: view.getUint32(8, true),
        revision: view.getUint32(12, true),
        reserved: view.getUint32(16, true),
    };
}

function validTransferResult(value: m.TransferResult): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 3 &&
        Number.isInteger(value.code) &&
        value.code >= 0 &&
        value.code <= 255 &&
        Number.isInteger(value.transfer) &&
        value.transfer >= 0 &&
        value.transfer <= 65535 &&
        Number.isInteger(value.frame) &&
        value.frame >= 0 &&
        value.frame <= 65535 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.state) &&
        value.state >= 0 &&
        value.state <= 255 &&
        Number.isInteger(value.received) &&
        value.received >= 0 &&
        value.received <= 4294967295 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295 &&
        Number.isInteger(value.reserved!) &&
        value.reserved! >= 0 &&
        value.reserved! <= 4294967295 &&
        value.reserved! === 0;
}

function writeTransferResult(view: DataView, value: m.TransferResult): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.code);
    view.setUint16(2, value.transfer, true);
    view.setUint16(4, value.frame, true);
    view.setUint8(6, value.op);
    view.setUint8(7, value.state);
    view.setUint32(8, value.received, true);
    view.setUint32(12, value.revision, true);
    view.setUint32(16, value.reserved!, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeTransferResult(input: m.TransferResult, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 3, reserved: 0 };
    if (!validTransferResult(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 20);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeTransferResult(dataView({ data: output.data, length: 20 }), value);
    output.length = 20;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeTransferResult(bytes: RpcByteView, output: m.TransferResult): RpcCode {
    if (!validView(bytes) || bytes.length !== 20) {
        return RpcCode.InvalidArgument;
    }
    const value = readTransferResult(dataView(bytes));
    if (!validTransferResult(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDebugResult(view: DataView): m.DebugResult {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        request: view.getUint16(2, true),
        code: view.getUint8(4),
        state: view.getUint8(5),
        reserved: view.getUint16(6, true),
        revision: view.getUint32(8, true),
        value: view.getUint32(12, true),
        extra: view.getUint32(16, true),
    };
}

function validDebugResult(value: m.DebugResult): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 2 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.request) &&
        value.request >= 0 &&
        value.request <= 65535 &&
        Number.isInteger(value.code) &&
        value.code >= 0 &&
        value.code <= 255 &&
        Number.isInteger(value.state) &&
        value.state >= 0 &&
        value.state <= 255 &&
        (value.state <= 5) &&
        Number.isInteger(value.reserved!) &&
        value.reserved! >= 0 &&
        value.reserved! <= 65535 &&
        value.reserved! === 0 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295 &&
        Number.isInteger(value.value) &&
        value.value >= 0 &&
        value.value <= 4294967295 &&
        Number.isInteger(value.extra) &&
        value.extra >= 0 &&
        value.extra <= 4294967295;
}

function writeDebugResult(view: DataView, value: m.DebugResult): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.request, true);
    view.setUint8(4, value.code);
    view.setUint8(5, value.state);
    view.setUint16(6, value.reserved!, true);
    view.setUint32(8, value.revision, true);
    view.setUint32(12, value.value, true);
    view.setUint32(16, value.extra, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDebugResult(input: m.DebugResult, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 2, reserved: 0 };
    if (!validDebugResult(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 20);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDebugResult(dataView({ data: output.data, length: 20 }), value);
    output.length = 20;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDebugResult(bytes: RpcByteView, output: m.DebugResult): RpcCode {
    if (!validView(bytes) || bytes.length !== 20) {
        return RpcCode.InvalidArgument;
    }
    const value = readDebugResult(dataView(bytes));
    if (!validDebugResult(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteResult4(view: DataView): m.RemoteResult4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
        code: view.getUint8(8),
        state: view.getUint8(9),
        received: view.getUint16(10, true),
        reserved: view.getUint32(12, true),
        extra: view.getUint32(16, true),
    };
}

function validRemoteResult4(value: m.RemoteResult4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.code) &&
        value.code >= 0 &&
        value.code <= 255 &&
        (value.code === 0 || value.code === 1 || value.code === 2 || value.code === 3 || value.code === 4 || value.code === 5 || value.code === 6 || value.code === 7 || value.code === 8) &&
        Number.isInteger(value.state) &&
        value.state >= 0 &&
        value.state <= 255 &&
        (value.state <= 2) &&
        Number.isInteger(value.received) &&
        value.received >= 0 &&
        value.received <= 65535 &&
        (value.received <= 8192) &&
        Number.isInteger(value.reserved!) &&
        value.reserved! >= 0 &&
        value.reserved! <= 4294967295 &&
        value.reserved! === 0 &&
        Number.isInteger(value.extra!) &&
        value.extra! >= 0 &&
        value.extra! <= 4294967295 &&
        value.extra! === 0;
}

function writeRemoteResult4(view: DataView, value: m.RemoteResult4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
    view.setUint8(8, value.code);
    view.setUint8(9, value.state);
    view.setUint16(10, value.received, true);
    view.setUint32(12, value.reserved!, true);
    view.setUint32(16, value.extra!, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteResult4(input: m.RemoteResult4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4, reserved: 0, extra: 0 };
    if (!validRemoteResult4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 20);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteResult4(dataView({ data: output.data, length: 20 }), value);
    output.length = 20;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteResult4(bytes: RpcByteView, output: m.RemoteResult4): RpcCode {
    if (!validView(bytes) || bytes.length !== 20) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteResult4(dataView(bytes));
    if (!validRemoteResult4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readTelemetryHeader(view: DataView): m.TelemetryHeader {
    return {
        version: view.getUint8(0),
        flags: view.getUint8(1),
        sequence: view.getUint16(2, true),
        millis: view.getUint32(4, true),
    };
}

function validTelemetryHeader(value: m.TelemetryHeader): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 3 &&
        Number.isInteger(value.flags) &&
        value.flags >= 0 &&
        value.flags <= 255 &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.millis) &&
        value.millis >= 0 &&
        value.millis <= 4294967295;
}

function writeTelemetryHeader(view: DataView, value: m.TelemetryHeader): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.flags);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.millis, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeTelemetryHeader(input: m.TelemetryHeader, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 3 };
    if (!validTelemetryHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 8);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeTelemetryHeader(dataView({ data: output.data, length: 8 }), value);
    output.length = 8;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeTelemetryHeader(bytes: RpcByteView, output: m.TelemetryHeader): RpcCode {
    if (!validView(bytes) || bytes.length !== 8) {
        return RpcCode.InvalidArgument;
    }
    const value = readTelemetryHeader(dataView(bytes));
    if (!validTelemetryHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readImuRecord(view: DataView): m.ImuRecord {
    return {
        deviceType: view.getUint8(0),
        accX: view.getInt16(1, true),
        accY: view.getInt16(3, true),
        accZ: view.getInt16(5, true),
        gyroX: view.getInt16(7, true),
        gyroY: view.getInt16(9, true),
        gyroZ: view.getInt16(11, true),
    };
}

function validImuRecord(value: m.ImuRecord): boolean {
    return Number.isInteger(value.deviceType) &&
        value.deviceType >= 0 &&
        value.deviceType <= 255 &&
        Number.isInteger(value.accX) &&
        value.accX >= -32768 &&
        value.accX <= 32767 &&
        Number.isInteger(value.accY) &&
        value.accY >= -32768 &&
        value.accY <= 32767 &&
        Number.isInteger(value.accZ) &&
        value.accZ >= -32768 &&
        value.accZ <= 32767 &&
        Number.isInteger(value.gyroX) &&
        value.gyroX >= -32768 &&
        value.gyroX <= 32767 &&
        Number.isInteger(value.gyroY) &&
        value.gyroY >= -32768 &&
        value.gyroY <= 32767 &&
        Number.isInteger(value.gyroZ) &&
        value.gyroZ >= -32768 &&
        value.gyroZ <= 32767;
}

function writeImuRecord(view: DataView, value: m.ImuRecord): void {
    view.setUint8(0, value.deviceType);
    view.setInt16(1, value.accX, true);
    view.setInt16(3, value.accY, true);
    view.setInt16(5, value.accZ, true);
    view.setInt16(7, value.gyroX, true);
    view.setInt16(9, value.gyroY, true);
    view.setInt16(11, value.gyroZ, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeImuRecord(input: m.ImuRecord, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validImuRecord(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 13);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeImuRecord(dataView({ data: output.data, length: 13 }), value);
    output.length = 13;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeImuRecord(bytes: RpcByteView, output: m.ImuRecord): RpcCode {
    if (!validView(bytes) || bytes.length !== 13) {
        return RpcCode.InvalidArgument;
    }
    const value = readImuRecord(dataView(bytes));
    if (!validImuRecord(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDistanceRecord(view: DataView): m.DistanceRecord {
    return {
        deviceType: view.getUint8(0),
        distanceMm: view.getUint16(1, true),
    };
}

function validDistanceRecord(value: m.DistanceRecord): boolean {
    return Number.isInteger(value.deviceType) &&
        value.deviceType >= 0 &&
        value.deviceType <= 255 &&
        Number.isInteger(value.distanceMm) &&
        value.distanceMm >= 0 &&
        value.distanceMm <= 65535 &&
        (value.distanceMm === 65535 || (value.distanceMm >= 20 && value.distanceMm <= 4000));
}

function writeDistanceRecord(view: DataView, value: m.DistanceRecord): void {
    view.setUint8(0, value.deviceType);
    view.setUint16(1, value.distanceMm, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDistanceRecord(input: m.DistanceRecord, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validDistanceRecord(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 3);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDistanceRecord(dataView({ data: output.data, length: 3 }), value);
    output.length = 3;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDistanceRecord(bytes: RpcByteView, output: m.DistanceRecord): RpcCode {
    if (!validView(bytes) || bytes.length !== 3) {
        return RpcCode.InvalidArgument;
    }
    const value = readDistanceRecord(dataView(bytes));
    if (!validDistanceRecord(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDebugEvent(view: DataView): m.DebugEvent {
    return {
        version: view.getUint8(0),
        state: view.getUint8(1),
        code: view.getUint8(2),
        error: view.getUint8(3),
        stopId: view.getUint32(4, true),
        revision: view.getUint32(8, true),
        size: view.getUint32(12, true),
        pc: view.getUint32(16, true),
    };
}

function validDebugEvent(value: m.DebugEvent): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 3 &&
        Number.isInteger(value.state) &&
        value.state >= 0 &&
        value.state <= 255 &&
        Number.isInteger(value.code) &&
        value.code >= 0 &&
        value.code <= 255 &&
        Number.isInteger(value.error) &&
        value.error >= 0 &&
        value.error <= 255 &&
        Number.isInteger(value.stopId) &&
        value.stopId >= 0 &&
        value.stopId <= 4294967295 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295 &&
        Number.isInteger(value.size) &&
        value.size >= 0 &&
        value.size <= 4294967295 &&
        Number.isInteger(value.pc) &&
        value.pc >= 0 &&
        value.pc <= 4294967295;
}

function writeDebugEvent(view: DataView, value: m.DebugEvent): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.state);
    view.setUint8(2, value.code);
    view.setUint8(3, value.error);
    view.setUint32(4, value.stopId, true);
    view.setUint32(8, value.revision, true);
    view.setUint32(12, value.size, true);
    view.setUint32(16, value.pc, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDebugEvent(input: m.DebugEvent, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 3 };
    if (!validDebugEvent(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 20);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDebugEvent(dataView({ data: output.data, length: 20 }), value);
    output.length = 20;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDebugEvent(bytes: RpcByteView, output: m.DebugEvent): RpcCode {
    if (!validView(bytes) || bytes.length !== 20) {
        return RpcCode.InvalidArgument;
    }
    const value = readDebugEvent(dataView(bytes));
    if (!validDebugEvent(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteEvent4(view: DataView): m.RemoteEvent4 {
    return {
        version: view.getUint8(0),
        kind: view.getUint8(1),
        nonce: view.getUint32(2, true),
        id: view.getUint32(6, true),
        object: view.getUint16(10, true),
        method: view.getUint16(12, true),
        argc: view.getUint8(14),
        flags: view.getUint8(15),
        total: view.getUint16(16, true),
        code: view.getUint8(18),
        reserved: view.getUint8(19),
    };
}

function validRemoteEvent4(value: m.RemoteEvent4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.kind) &&
        value.kind >= 0 &&
        value.kind <= 255 &&
        (value.kind === 0 || value.kind === 1 || value.kind === 2) &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.id) &&
        value.id >= 0 &&
        value.id <= 4294967295 &&
        Number.isInteger(value.object) &&
        value.object >= 0 &&
        value.object <= 65535 &&
        Number.isInteger(value.method) &&
        value.method >= 0 &&
        value.method <= 65535 &&
        Number.isInteger(value.argc) &&
        value.argc >= 0 &&
        value.argc <= 255 &&
        (value.argc <= 32) &&
        Number.isInteger(value.flags) &&
        value.flags >= 0 &&
        value.flags <= 255 &&
        (value.flags <= 1) &&
        Number.isInteger(value.total) &&
        value.total >= 0 &&
        value.total <= 65535 &&
        (value.total <= 8192) &&
        Number.isInteger(value.code) &&
        value.code >= 0 &&
        value.code <= 255 &&
        (value.code === 0 || value.code === 1 || value.code === 2 || value.code === 3 || value.code === 4 || value.code === 5 || value.code === 6 || value.code === 7 || value.code === 8) &&
        Number.isInteger(value.reserved!) &&
        value.reserved! >= 0 &&
        value.reserved! <= 255 &&
        value.reserved! === 0;
}

function writeRemoteEvent4(view: DataView, value: m.RemoteEvent4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.kind);
    view.setUint32(2, value.nonce, true);
    view.setUint32(6, value.id, true);
    view.setUint16(10, value.object, true);
    view.setUint16(12, value.method, true);
    view.setUint8(14, value.argc);
    view.setUint8(15, value.flags);
    view.setUint16(16, value.total, true);
    view.setUint8(18, value.code);
    view.setUint8(19, value.reserved!);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteEvent4(input: m.RemoteEvent4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4, reserved: 0 };
    if (!validRemoteEvent4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 20);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteEvent4(dataView({ data: output.data, length: 20 }), value);
    output.length = 20;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteEvent4(bytes: RpcByteView, output: m.RemoteEvent4): RpcCode {
    if (!validView(bytes) || bytes.length !== 20) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteEvent4(dataView(bytes));
    if (!validRemoteEvent4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readTransferHeader(view: DataView): m.TransferHeader {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        transfer: view.getUint16(2, true),
        sequence: view.getUint16(4, true),
        position: view.getUint32(6, true),
    };
}

function validTransferHeader(value: m.TransferHeader): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 3 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.transfer) &&
        value.transfer >= 0 &&
        value.transfer <= 65535 &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.position) &&
        value.position >= 0 &&
        value.position <= 4294967295;
}

function writeTransferHeader(view: DataView, value: m.TransferHeader): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.transfer, true);
    view.setUint16(4, value.sequence, true);
    view.setUint32(6, value.position, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeTransferHeader(input: m.TransferHeader, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 3 };
    if (!validTransferHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 10);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeTransferHeader(dataView({ data: output.data, length: 10 }), value);
    output.length = 10;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeTransferHeader(bytes: RpcByteView, output: m.TransferHeader): RpcCode {
    if (!validView(bytes) || bytes.length !== 10) {
        return RpcCode.InvalidArgument;
    }
    const value = readTransferHeader(dataView(bytes));
    if (!validTransferHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDebugBegin(view: DataView): m.DebugBegin {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        request: view.getUint16(2, true),
        revision: view.getUint32(4, true),
        count: view.getUint32(8, true),
    };
}

function validDebugBegin(value: m.DebugBegin): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 2 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.request) &&
        value.request >= 0 &&
        value.request <= 65535 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295 &&
        Number.isInteger(value.count) &&
        value.count >= 0 &&
        value.count <= 4294967295;
}

function writeDebugBegin(view: DataView, value: m.DebugBegin): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.request, true);
    view.setUint32(4, value.revision, true);
    view.setUint32(8, value.count, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDebugBegin(input: m.DebugBegin, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 2 };
    if (!validDebugBegin(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 12);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDebugBegin(dataView({ data: output.data, length: 12 }), value);
    output.length = 12;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDebugBegin(bytes: RpcByteView, output: m.DebugBegin): RpcCode {
    if (!validView(bytes) || bytes.length !== 12) {
        return RpcCode.InvalidArgument;
    }
    const value = readDebugBegin(dataView(bytes));
    if (!validDebugBegin(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readDebugData(view: DataView): m.DebugData {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        request: view.getUint16(2, true),
        revision: view.getUint32(4, true),
        index: view.getUint32(8, true),
    };
}

function validDebugData(value: m.DebugData): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 2 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        Number.isInteger(value.request) &&
        value.request >= 0 &&
        value.request <= 65535 &&
        Number.isInteger(value.revision) &&
        value.revision >= 0 &&
        value.revision <= 4294967295 &&
        Number.isInteger(value.index) &&
        value.index >= 0 &&
        value.index <= 4294967295;
}

function writeDebugData(view: DataView, value: m.DebugData): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.request, true);
    view.setUint32(4, value.revision, true);
    view.setUint32(8, value.index, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeDebugData(input: m.DebugData, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 2 };
    if (!validDebugData(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 12);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeDebugData(dataView({ data: output.data, length: 12 }), value);
    output.length = 12;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeDebugData(bytes: RpcByteView, output: m.DebugData): RpcCode {
    if (!validView(bytes) || bytes.length !== 12) {
        return RpcCode.InvalidArgument;
    }
    const value = readDebugData(dataView(bytes));
    if (!validDebugData(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteBegin4(view: DataView): m.RemoteBegin4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
        total: view.getUint16(8, true),
    };
}

function validRemoteBegin4(value: m.RemoteBegin4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.total) &&
        value.total >= 0 &&
        value.total <= 65535 &&
        (value.total <= 8192);
}

function writeRemoteBegin4(view: DataView, value: m.RemoteBegin4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
    view.setUint16(8, value.total, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteBegin4(input: m.RemoteBegin4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4 };
    if (!validRemoteBegin4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 10);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteBegin4(dataView({ data: output.data, length: 10 }), value);
    output.length = 10;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteBegin4(bytes: RpcByteView, output: m.RemoteBegin4): RpcCode {
    if (!validView(bytes) || bytes.length !== 10) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteBegin4(dataView(bytes));
    if (!validRemoteBegin4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteData4(view: DataView): m.RemoteData4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
        offset: view.getUint16(8, true),
    };
}

function validRemoteData4(value: m.RemoteData4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.offset) &&
        value.offset >= 0 &&
        value.offset <= 65535 &&
        (value.offset <= 8192);
}

function writeRemoteData4(view: DataView, value: m.RemoteData4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
    view.setUint16(8, value.offset, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteData4(input: m.RemoteData4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4 };
    if (!validRemoteData4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 10);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteData4(dataView({ data: output.data, length: 10 }), value);
    output.length = 10;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteData4(bytes: RpcByteView, output: m.RemoteData4): RpcCode {
    if (!validView(bytes) || bytes.length !== 10) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteData4(dataView(bytes));
    if (!validRemoteData4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteReplyBegin4(view: DataView): m.RemoteReplyBegin4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
        id: view.getUint32(8, true),
        code: view.getUint8(12),
        reserved: view.getUint8(13),
        total: view.getUint16(14, true),
    };
}

function validRemoteReplyBegin4(value: m.RemoteReplyBegin4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.id) &&
        value.id >= 0 &&
        value.id <= 4294967295 &&
        (value.id >= 1) &&
        Number.isInteger(value.code) &&
        value.code >= 0 &&
        value.code <= 255 &&
        (value.code === 0 || value.code === 1 || value.code === 2 || value.code === 3 || value.code === 4 || value.code === 5 || value.code === 6 || value.code === 7 || value.code === 8) &&
        Number.isInteger(value.reserved!) &&
        value.reserved! >= 0 &&
        value.reserved! <= 255 &&
        value.reserved! === 0 &&
        Number.isInteger(value.total) &&
        value.total >= 0 &&
        value.total <= 65535 &&
        (value.total <= 8192);
}

function writeRemoteReplyBegin4(view: DataView, value: m.RemoteReplyBegin4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
    view.setUint32(8, value.id, true);
    view.setUint8(12, value.code);
    view.setUint8(13, value.reserved!);
    view.setUint16(14, value.total, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteReplyBegin4(input: m.RemoteReplyBegin4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4, reserved: 0 };
    if (!validRemoteReplyBegin4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 16);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteReplyBegin4(dataView({ data: output.data, length: 16 }), value);
    output.length = 16;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteReplyBegin4(bytes: RpcByteView, output: m.RemoteReplyBegin4): RpcCode {
    if (!validView(bytes) || bytes.length !== 16) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteReplyBegin4(dataView(bytes));
    if (!validRemoteReplyBegin4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRemoteReplyData4(view: DataView): m.RemoteReplyData4 {
    return {
        version: view.getUint8(0),
        op: view.getUint8(1),
        sequence: view.getUint16(2, true),
        nonce: view.getUint32(4, true),
        id: view.getUint32(8, true),
        offset: view.getUint16(12, true),
    };
}

function validRemoteReplyData4(value: m.RemoteReplyData4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.op) &&
        value.op >= 0 &&
        value.op <= 255 &&
        (value.op === 0 || value.op === 1 || value.op === 2 || value.op === 3 || value.op === 4 || value.op === 5 || value.op === 6 || value.op === 7 || value.op === 8 || value.op === 9) &&
        (value.op >= 1) &&
        Number.isInteger(value.sequence) &&
        value.sequence >= 0 &&
        value.sequence <= 65535 &&
        Number.isInteger(value.nonce) &&
        value.nonce >= 0 &&
        value.nonce <= 4294967295 &&
        Number.isInteger(value.id) &&
        value.id >= 0 &&
        value.id <= 4294967295 &&
        (value.id >= 1) &&
        Number.isInteger(value.offset) &&
        value.offset >= 0 &&
        value.offset <= 65535 &&
        (value.offset <= 8192);
}

function writeRemoteReplyData4(view: DataView, value: m.RemoteReplyData4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.op);
    view.setUint16(2, value.sequence, true);
    view.setUint32(4, value.nonce, true);
    view.setUint32(8, value.id, true);
    view.setUint16(12, value.offset, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRemoteReplyData4(input: m.RemoteReplyData4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4 };
    if (!validRemoteReplyData4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 14);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRemoteReplyData4(dataView({ data: output.data, length: 14 }), value);
    output.length = 14;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRemoteReplyData4(bytes: RpcByteView, output: m.RemoteReplyData4): RpcCode {
    if (!validView(bytes) || bytes.length !== 14) {
        return RpcCode.InvalidArgument;
    }
    const value = readRemoteReplyData4(dataView(bytes));
    if (!validRemoteReplyData4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readNoneValue(view: DataView): m.NoneValue {
    return {
        kind: view.getUint8(0),
    };
}

function validNoneValue(value: m.NoneValue): boolean {
    return Number.isInteger(value.kind!) &&
        value.kind! >= 0 &&
        value.kind! <= 255 &&
        value.kind! === 0;
}

function writeNoneValue(view: DataView, value: m.NoneValue): void {
    view.setUint8(0, value.kind!);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeNoneValue(input: m.NoneValue, output: ProtocolBuffer): RpcCode {
    const value = { ...input, kind: 0 };
    if (!validNoneValue(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 1);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeNoneValue(dataView({ data: output.data, length: 1 }), value);
    output.length = 1;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeNoneValue(bytes: RpcByteView, output: m.NoneValue): RpcCode {
    if (!validView(bytes) || bytes.length !== 1) {
        return RpcCode.InvalidArgument;
    }
    const value = readNoneValue(dataView(bytes));
    if (!validNoneValue(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readIntegerValue(view: DataView): m.IntegerValue {
    return {
        kind: view.getUint8(0),
        value: view.getInt32(1, true),
    };
}

function validIntegerValue(value: m.IntegerValue): boolean {
    return Number.isInteger(value.kind!) &&
        value.kind! >= 0 &&
        value.kind! <= 255 &&
        value.kind! === 1 &&
        Number.isInteger(value.value) &&
        value.value >= -2147483648 &&
        value.value <= 2147483647;
}

function writeIntegerValue(view: DataView, value: m.IntegerValue): void {
    view.setUint8(0, value.kind!);
    view.setInt32(1, value.value, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeIntegerValue(input: m.IntegerValue, output: ProtocolBuffer): RpcCode {
    const value = { ...input, kind: 1 };
    if (!validIntegerValue(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 5);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeIntegerValue(dataView({ data: output.data, length: 5 }), value);
    output.length = 5;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeIntegerValue(bytes: RpcByteView, output: m.IntegerValue): RpcCode {
    if (!validView(bytes) || bytes.length !== 5) {
        return RpcCode.InvalidArgument;
    }
    const value = readIntegerValue(dataView(bytes));
    if (!validIntegerValue(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readFloatValue(view: DataView): m.FloatValue {
    return {
        kind: view.getUint8(0),
        value: view.getFloat32(1, true),
    };
}

function validFloatValue(value: m.FloatValue): boolean {
    return Number.isInteger(value.kind!) &&
        value.kind! >= 0 &&
        value.kind! <= 255 &&
        value.kind! === 2 &&
        Number.isFinite(value.value) && Math.abs(value.value) <= 3.4028234663852886e38;
}

function writeFloatValue(view: DataView, value: m.FloatValue): void {
    view.setUint8(0, value.kind!);
    view.setFloat32(1, value.value, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeFloatValue(input: m.FloatValue, output: ProtocolBuffer): RpcCode {
    const value = { ...input, kind: 2 };
    if (!validFloatValue(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 5);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeFloatValue(dataView({ data: output.data, length: 5 }), value);
    output.length = 5;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeFloatValue(bytes: RpcByteView, output: m.FloatValue): RpcCode {
    if (!validView(bytes) || bytes.length !== 5) {
        return RpcCode.InvalidArgument;
    }
    const value = readFloatValue(dataView(bytes));
    if (!validFloatValue(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readStringValue(view: DataView): m.StringValue {
    return {
        kind: view.getUint8(0),
        length: view.getUint16(1, true),
    };
}

function validStringValue(value: m.StringValue): boolean {
    return Number.isInteger(value.kind!) &&
        value.kind! >= 0 &&
        value.kind! <= 255 &&
        value.kind! === 3 &&
        Number.isInteger(value.length) &&
        value.length >= 0 &&
        value.length <= 65535 &&
        (value.length <= 1024);
}

function writeStringValue(view: DataView, value: m.StringValue): void {
    view.setUint8(0, value.kind!);
    view.setUint16(1, value.length, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeStringValue(input: m.StringValue, output: ProtocolBuffer): RpcCode {
    const value = { ...input, kind: 3 };
    if (!validStringValue(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 3);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeStringValue(dataView({ data: output.data, length: 3 }), value);
    output.length = 3;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeStringValue(bytes: RpcByteView, output: m.StringValue): RpcCode {
    if (!validView(bytes) || bytes.length !== 3) {
        return RpcCode.InvalidArgument;
    }
    const value = readStringValue(dataView(bytes));
    if (!validStringValue(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readArrayValue(view: DataView): m.ArrayValue {
    return {
        kind: view.getUint8(0),
        dtype: view.getUint8(1),
        elements: view.getUint32(2, true),
    };
}

function validArrayValue(value: m.ArrayValue): boolean {
    return Number.isInteger(value.kind!) &&
        value.kind! >= 0 &&
        value.kind! <= 255 &&
        value.kind! === 4 &&
        Number.isInteger(value.dtype) &&
        value.dtype >= 0 &&
        value.dtype <= 255 &&
        (value.dtype === 0 || value.dtype === 1 || value.dtype === 2) &&
        (value.dtype >= 1) &&
        Number.isInteger(value.elements) &&
        value.elements >= 0 &&
        value.elements <= 4294967295;
}

function writeArrayValue(view: DataView, value: m.ArrayValue): void {
    view.setUint8(0, value.kind!);
    view.setUint8(1, value.dtype);
    view.setUint32(2, value.elements, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeArrayValue(input: m.ArrayValue, output: ProtocolBuffer): RpcCode {
    const value = { ...input, kind: 4 };
    if (!validArrayValue(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 6);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeArrayValue(dataView({ data: output.data, length: 6 }), value);
    output.length = 6;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeArrayValue(bytes: RpcByteView, output: m.ArrayValue): RpcCode {
    if (!validView(bytes) || bytes.length !== 6) {
        return RpcCode.InvalidArgument;
    }
    const value = readArrayValue(dataView(bytes));
    if (!validArrayValue(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRegistryHeader4(view: DataView): m.RegistryHeader4 {
    return {
        version: view.getUint8(0),
        count: view.getUint8(1),
        reserved: view.getUint16(2, true),
    };
}

function validRegistryHeader4(value: m.RegistryHeader4): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 4 &&
        Number.isInteger(value.count) &&
        value.count >= 0 &&
        value.count <= 255 &&
        (value.count <= 32) &&
        Number.isInteger(value.reserved!) &&
        value.reserved! >= 0 &&
        value.reserved! <= 65535 &&
        value.reserved! === 0;
}

function writeRegistryHeader4(view: DataView, value: m.RegistryHeader4): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.count);
    view.setUint16(2, value.reserved!, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRegistryHeader4(input: m.RegistryHeader4, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 4, reserved: 0 };
    if (!validRegistryHeader4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 4);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRegistryHeader4(dataView({ data: output.data, length: 4 }), value);
    output.length = 4;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRegistryHeader4(bytes: RpcByteView, output: m.RegistryHeader4): RpcCode {
    if (!validView(bytes) || bytes.length !== 4) {
        return RpcCode.InvalidArgument;
    }
    const value = readRegistryHeader4(dataView(bytes));
    if (!validRegistryHeader4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRegistryRecord4(view: DataView): m.RegistryRecord4 {
    return {
        native: view.getUint16(0, true),
        object: view.getUint16(2, true),
        method: view.getUint16(4, true),
        classId: view.getUint16(6, true),
        argc: view.getUint8(8),
        flags: view.getUint8(9),
        result: view.getUint8(10),
        dtype: view.getUint8(11),
    };
}

function validRegistryRecord4(value: m.RegistryRecord4): boolean {
    return Number.isInteger(value.native) &&
        value.native >= 0 &&
        value.native <= 65535 &&
        Number.isInteger(value.object) &&
        value.object >= 0 &&
        value.object <= 65535 &&
        (value.object >= 1) &&
        Number.isInteger(value.method) &&
        value.method >= 0 &&
        value.method <= 65535 &&
        Number.isInteger(value.classId) &&
        value.classId >= 0 &&
        value.classId <= 65535 &&
        Number.isInteger(value.argc) &&
        value.argc >= 0 &&
        value.argc <= 255 &&
        (value.argc <= 32) &&
        Number.isInteger(value.flags) &&
        value.flags >= 0 &&
        value.flags <= 255 &&
        (value.flags <= 1) &&
        Number.isInteger(value.result) &&
        value.result >= 0 &&
        value.result <= 255 &&
        (value.result === 0 || value.result === 1 || value.result === 2 || value.result === 3 || value.result === 4) &&
        Number.isInteger(value.dtype) &&
        value.dtype >= 0 &&
        value.dtype <= 255 &&
        (value.dtype === 0 || value.dtype === 1 || value.dtype === 2);
}

function writeRegistryRecord4(view: DataView, value: m.RegistryRecord4): void {
    view.setUint16(0, value.native, true);
    view.setUint16(2, value.object, true);
    view.setUint16(4, value.method, true);
    view.setUint16(6, value.classId, true);
    view.setUint8(8, value.argc);
    view.setUint8(9, value.flags);
    view.setUint8(10, value.result);
    view.setUint8(11, value.dtype);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRegistryRecord4(input: m.RegistryRecord4, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validRegistryRecord4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 12);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRegistryRecord4(dataView({ data: output.data, length: 12 }), value);
    output.length = 12;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRegistryRecord4(bytes: RpcByteView, output: m.RegistryRecord4): RpcCode {
    if (!validView(bytes) || bytes.length !== 12) {
        return RpcCode.InvalidArgument;
    }
    const value = readRegistryRecord4(dataView(bytes));
    if (!validRegistryRecord4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readRegistryArgument4(view: DataView): m.RegistryArgument4 {
    return {
        type: view.getUint8(0),
        dtype: view.getUint8(1),
    };
}

function validRegistryArgument4(value: m.RegistryArgument4): boolean {
    return Number.isInteger(value.type) &&
        value.type >= 0 &&
        value.type <= 255 &&
        (value.type === 0 || value.type === 1 || value.type === 2 || value.type === 3 || value.type === 4) &&
        Number.isInteger(value.dtype) &&
        value.dtype >= 0 &&
        value.dtype <= 255 &&
        (value.dtype === 0 || value.dtype === 1 || value.dtype === 2);
}

function writeRegistryArgument4(view: DataView, value: m.RegistryArgument4): void {
    view.setUint8(0, value.type);
    view.setUint8(1, value.dtype);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeRegistryArgument4(input: m.RegistryArgument4, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validRegistryArgument4(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 2);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeRegistryArgument4(dataView({ data: output.data, length: 2 }), value);
    output.length = 2;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeRegistryArgument4(bytes: RpcByteView, output: m.RegistryArgument4): RpcCode {
    if (!validView(bytes) || bytes.length !== 2) {
        return RpcCode.InvalidArgument;
    }
    const value = readRegistryArgument4(dataView(bytes));
    if (!validRegistryArgument4(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readBundleHeader(view: DataView): m.BundleHeader {
    return {
        signature: view.getUint32(0, true),
        version: view.getUint16(4, true),
        flags: view.getUint16(6, true),
        length: view.getUint32(8, true),
        breakpoints: view.getUint32(12, true),
        points: view.getUint32(16, true),
    };
}

function validBundleHeader(value: m.BundleHeader): boolean {
    return Number.isInteger(value.signature!) &&
        value.signature! >= 0 &&
        value.signature! <= 4294967295 &&
        value.signature! === 844255317 &&
        Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 65535 &&
        value.version! === 2 &&
        Number.isInteger(value.flags) &&
        value.flags >= 0 &&
        value.flags <= 65535 &&
        Number.isInteger(value.length) &&
        value.length >= 0 &&
        value.length <= 4294967295 &&
        Number.isInteger(value.breakpoints) &&
        value.breakpoints >= 0 &&
        value.breakpoints <= 4294967295 &&
        Number.isInteger(value.points) &&
        value.points >= 0 &&
        value.points <= 4294967295;
}

function writeBundleHeader(view: DataView, value: m.BundleHeader): void {
    view.setUint32(0, value.signature!, true);
    view.setUint16(4, value.version!, true);
    view.setUint16(6, value.flags, true);
    view.setUint32(8, value.length, true);
    view.setUint32(12, value.breakpoints, true);
    view.setUint32(16, value.points, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeBundleHeader(input: m.BundleHeader, output: ProtocolBuffer): RpcCode {
    const value = { ...input, signature: 844255317, version: 2 };
    if (!validBundleHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 20);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeBundleHeader(dataView({ data: output.data, length: 20 }), value);
    output.length = 20;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeBundleHeader(bytes: RpcByteView, output: m.BundleHeader): RpcCode {
    if (!validView(bytes) || bytes.length !== 20) {
        return RpcCode.InvalidArgument;
    }
    const value = readBundleHeader(dataView(bytes));
    if (!validBundleHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readSnapshotHeader(view: DataView): m.SnapshotHeader {
    return {
        version: view.getUint8(0),
        reason: view.getUint8(1),
        slotBytes: view.getUint16(2, true),
        pc: view.getUint32(4, true),
        bp: view.getUint32(8, true),
        sp: view.getUint32(12, true),
        globals: view.getUint32(16, true),
        stack: view.getUint32(20, true),
    };
}

function validSnapshotHeader(value: m.SnapshotHeader): boolean {
    return Number.isInteger(value.version!) &&
        value.version! >= 0 &&
        value.version! <= 255 &&
        value.version! === 6 &&
        Number.isInteger(value.reason) &&
        value.reason >= 0 &&
        value.reason <= 255 &&
        Number.isInteger(value.slotBytes) &&
        value.slotBytes >= 0 &&
        value.slotBytes <= 65535 &&
        Number.isInteger(value.pc) &&
        value.pc >= 0 &&
        value.pc <= 4294967295 &&
        Number.isInteger(value.bp) &&
        value.bp >= 0 &&
        value.bp <= 4294967295 &&
        Number.isInteger(value.sp) &&
        value.sp >= 0 &&
        value.sp <= 4294967295 &&
        Number.isInteger(value.globals) &&
        value.globals >= 0 &&
        value.globals <= 4294967295 &&
        Number.isInteger(value.stack) &&
        value.stack >= 0 &&
        value.stack <= 4294967295;
}

function writeSnapshotHeader(view: DataView, value: m.SnapshotHeader): void {
    view.setUint8(0, value.version!);
    view.setUint8(1, value.reason);
    view.setUint16(2, value.slotBytes, true);
    view.setUint32(4, value.pc, true);
    view.setUint32(8, value.bp, true);
    view.setUint32(12, value.sp, true);
    view.setUint32(16, value.globals, true);
    view.setUint32(20, value.stack, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeSnapshotHeader(input: m.SnapshotHeader, output: ProtocolBuffer): RpcCode {
    const value = { ...input, version: 6 };
    if (!validSnapshotHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 24);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeSnapshotHeader(dataView({ data: output.data, length: 24 }), value);
    output.length = 24;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeSnapshotHeader(bytes: RpcByteView, output: m.SnapshotHeader): RpcCode {
    if (!validView(bytes) || bytes.length !== 24) {
        return RpcCode.InvalidArgument;
    }
    const value = readSnapshotHeader(dataView(bytes));
    if (!validSnapshotHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readSnapshotValue(view: DataView): m.SnapshotValue {
    return {
        tag: view.getUint8(0),
        reserved: view.getUint8(1),
        classId: view.getUint16(2, true),
        payload: view.getUint32(4, true),
    };
}

function validSnapshotValue(value: m.SnapshotValue): boolean {
    return Number.isInteger(value.tag) &&
        value.tag >= 0 &&
        value.tag <= 255 &&
        Number.isInteger(value.reserved) &&
        value.reserved >= 0 &&
        value.reserved <= 255 &&
        Number.isInteger(value.classId) &&
        value.classId >= 0 &&
        value.classId <= 65535 &&
        Number.isInteger(value.payload) &&
        value.payload >= 0 &&
        value.payload <= 4294967295;
}

function writeSnapshotValue(view: DataView, value: m.SnapshotValue): void {
    view.setUint8(0, value.tag);
    view.setUint8(1, value.reserved);
    view.setUint16(2, value.classId, true);
    view.setUint32(4, value.payload, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeSnapshotValue(input: m.SnapshotValue, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validSnapshotValue(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 8);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeSnapshotValue(dataView({ data: output.data, length: 8 }), value);
    output.length = 8;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeSnapshotValue(bytes: RpcByteView, output: m.SnapshotValue): RpcCode {
    if (!validView(bytes) || bytes.length !== 8) {
        return RpcCode.InvalidArgument;
    }
    const value = readSnapshotValue(dataView(bytes));
    if (!validSnapshotValue(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readStringHeader(view: DataView): m.StringHeader {
    return {
        id: view.getUint32(0, true),
        length: view.getUint32(4, true),
    };
}

function validStringHeader(value: m.StringHeader): boolean {
    return Number.isInteger(value.id) &&
        value.id >= 0 &&
        value.id <= 4294967295 &&
        Number.isInteger(value.length) &&
        value.length >= 0 &&
        value.length <= 4294967295;
}

function writeStringHeader(view: DataView, value: m.StringHeader): void {
    view.setUint32(0, value.id, true);
    view.setUint32(4, value.length, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeStringHeader(input: m.StringHeader, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validStringHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 8);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeStringHeader(dataView({ data: output.data, length: 8 }), value);
    output.length = 8;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeStringHeader(bytes: RpcByteView, output: m.StringHeader): RpcCode {
    if (!validView(bytes) || bytes.length !== 8) {
        return RpcCode.InvalidArgument;
    }
    const value = readStringHeader(dataView(bytes));
    if (!validStringHeader(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readWord32(view: DataView): m.Word32 {
    return {
        value: view.getUint32(0, true),
    };
}

function validWord32(value: m.Word32): boolean {
    return Number.isInteger(value.value) &&
        value.value >= 0 &&
        value.value <= 4294967295;
}

function writeWord32(view: DataView, value: m.Word32): void {
    view.setUint32(0, value.value, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodeWord32(input: m.Word32, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validWord32(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 4);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writeWord32(dataView({ data: output.data, length: 4 }), value);
    output.length = 4;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodeWord32(bytes: RpcByteView, output: m.Word32): RpcCode {
    if (!validView(bytes) || bytes.length !== 4) {
        return RpcCode.InvalidArgument;
    }
    const value = readWord32(dataView(bytes));
    if (!validWord32(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function readPc(view: DataView): m.Pc {
    return {
        value: view.getUint16(0, true),
    };
}

function validPc(value: m.Pc): boolean {
    return Number.isInteger(value.value) &&
        value.value >= 0 &&
        value.value <= 65535;
}

function writePc(view: DataView, value: m.Pc): void {
    view.setUint16(0, value.value, true);
}

/** 固定領域だけを符号化する。本体を伴うフレームはProtocolの入口を使う。 */
export function encodePc(input: m.Pc, output: ProtocolBuffer): RpcCode {
    const value = { ...input };
    if (!validPc(value)) {
        return RpcCode.InvalidArgument;
    }
    const code = writable(output, 2);
    if (code !== RpcCode.Ok) {
        return code;
    }
    writePc(dataView({ data: output.data, length: 2 }), value);
    output.length = 2;
    return RpcCode.Ok;
}

/** 固定領域だけを復号する。失敗時はoutputを変更しない。 */
export function decodePc(bytes: RpcByteView, output: m.Pc): RpcCode {
    if (!validView(bytes) || bytes.length !== 2) {
        return RpcCode.InvalidArgument;
    }
    const value = readPc(dataView(bytes));
    if (!validPc(value)) {
        return RpcCode.InvalidArgument;
    }
    Object.assign(output, value);
    return RpcCode.Ok;
}

function validDeviceInfoRecords(body: RpcByteView): boolean {
    const view = dataView(body);
    let offset = 0;
    let count = 0;
    while (offset < body.length) {
        if (++count > 20) {
            return false;
        }
        switch (view.getUint8(offset)) {
            case 0: {
                if (1 > body.length - offset || !validDeviceTag(readDeviceTag(new DataView(view.buffer, view.byteOffset + offset, 1)))) {
                    return false;
                }
                offset += 1;
                break;
            }
            case 1: {
                if (1 > body.length - offset || !validDeviceTag(readDeviceTag(new DataView(view.buffer, view.byteOffset + offset, 1)))) {
                    return false;
                }
                offset += 1;
                break;
            }
            case 2: {
                if (1 > body.length - offset || !validDeviceTag(readDeviceTag(new DataView(view.buffer, view.byteOffset + offset, 1)))) {
                    return false;
                }
                offset += 1;
                break;
            }
            case 3: {
                if (1 > body.length - offset || !validDeviceTag(readDeviceTag(new DataView(view.buffer, view.byteOffset + offset, 1)))) {
                    return false;
                }
                offset += 1;
                break;
            }
            case 128: {
                if (3 > body.length - offset || !validDeviceServo(readDeviceServo(new DataView(view.buffer, view.byteOffset + offset, 3)))) {
                    return false;
                }
                offset += 3;
                break;
            }
            default:
                return false;
        }
    }
    return true;
}

function validTelemetryRecords(body: RpcByteView): boolean {
    const view = dataView(body);
    let offset = 0;
    let count = 0;
    while (offset < body.length) {
        if (++count > 20) {
            return false;
        }
        switch (view.getUint8(offset)) {
            case 0: {
                if (13 > body.length - offset || !validImuRecord(readImuRecord(new DataView(view.buffer, view.byteOffset + offset, 13)))) {
                    return false;
                }
                offset += 13;
                break;
            }
            case 2: {
                if (3 > body.length - offset || !validDistanceRecord(readDistanceRecord(new DataView(view.buffer, view.byteOffset + offset, 3)))) {
                    return false;
                }
                offset += 3;
                break;
            }
            default:
                return false;
        }
    }
    return true;
}

/** 型付きフレームを最終領域へ符号化する。失敗時は出力を変更しない。 */
export function encodeRequest(channel: number, input: m.ProtocolRequest, output: ProtocolBuffer): RpcCode {
    if (!(channel === ProtocolChannelId.Command || channel === ProtocolChannelId.DeviceInfo || channel === ProtocolChannelId.DebugControl || channel === ProtocolChannelId.RemoteControl || channel === ProtocolChannelId.WifiConfig)) {
        return RpcCode.Unsupported;
    }
    const body = input.body;
    if (!validView(body)) {
        return RpcCode.InvalidArgument;
    }
    switch (input.kind) {
        case m.ProtocolRequestKind.Command: {
            if (channel !== ProtocolChannelId.Command) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.command;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 1, reserved: 0 };
            if (!(validCommandPacket(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 10 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 10);
            }
            writeCommandPacket(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.Devices: {
            if (channel !== ProtocolChannelId.DeviceInfo) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.devices;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source };
            if (!(validNoHeader(header) &&
                    body.length <= 20 &&
                    validDeviceInfoRecords(body))) {
                return RpcCode.InvalidArgument;
            }
            const length = 0 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 0);
            }
            writeNoHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.Query: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.query;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 4 };
            if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 4))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeDebugHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.Clear: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.clear;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 6 };
            if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 6))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeDebugHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.Select: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.select;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 5 };
            if (!(validDebugChunk(header) &&
                    body.length <= 0 &&
                    (header.op === 5))) {
                return RpcCode.InvalidArgument;
            }
            const length = 16 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 16);
            }
            writeDebugChunk(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.Execute: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.execute;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2 };
            if (!(validDebugExecute(header) &&
                    body.length <= 0 &&
                    (header.op === 10 || header.op === 11 || header.op === 12 || header.op === 13))) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeDebugExecute(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.Acknowledge: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.acknowledge;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 4 };
            if (!(validRemoteRequestId4(header) &&
                    body.length <= 0 &&
                    (header.op === 4))) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeRemoteRequestId4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.End: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.end;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 5 };
            if (!(validRemoteHeader4(header) &&
                    body.length <= 0 &&
                    (header.op === 5))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeRemoteHeader4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.RemoteSelect: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remoteSelect;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 9 };
            if (!(validRemoteSelect4(header) &&
                    body.length <= 0 &&
                    (header.op === 9))) {
                return RpcCode.InvalidArgument;
            }
            const length = 16 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 16);
            }
            writeRemoteSelect4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.WifiReset: {
            if (channel !== ProtocolChannelId.WifiConfig) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.wifiReset;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, op: 0 };
            if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 0))) {
                return RpcCode.InvalidArgument;
            }
            const length = 1 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 1);
            }
            writeProvisionFrame(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolRequestKind.WifiCommit: {
            if (channel !== ProtocolChannelId.WifiConfig) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.wifiCommit;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, op: 2 };
            if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 2))) {
                return RpcCode.InvalidArgument;
            }
            const length = 1 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 1);
            }
            writeProvisionFrame(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        default:
            return RpcCode.InvalidArgument;
    }
}

/** 全体を検査してから出力を更新し、本体は入力から借用する。 */
export function decodeRequest(channel: number, bytes: RpcByteView, output: m.ProtocolRequest): RpcCode {
    if (!(channel === ProtocolChannelId.Command || channel === ProtocolChannelId.DeviceInfo || channel === ProtocolChannelId.DebugControl || channel === ProtocolChannelId.RemoteControl || channel === ProtocolChannelId.WifiConfig)) {
        return RpcCode.Unsupported;
    }
    if (!validView(bytes)) {
        return RpcCode.InvalidArgument;
    }
    const view = dataView(bytes);
    if (channel === ProtocolChannelId.Command) {
        if (bytes.length < 10) {
            return RpcCode.InvalidArgument;
        }
        const header = readCommandPacket(view);
        const body = { data: bytes.data?.subarray(10, bytes.length), length: bytes.length - 10 };
        if (!(validCommandPacket(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.Command;
        output.data = { command: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DeviceInfo) {
        if (bytes.length < 0) {
            return RpcCode.InvalidArgument;
        }
        const header = readNoHeader(view);
        const body = { data: bytes.data?.subarray(0, bytes.length), length: bytes.length - 0 };
        if (!(validNoHeader(header) &&
                    body.length <= 20 &&
                    validDeviceInfoRecords(body))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.Devices;
        output.data = { devices: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 4))) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugHeader(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 4))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.Query;
        output.data = { query: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 6))) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugHeader(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 6))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.Clear;
        output.data = { clear: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 5))) {
        if (bytes.length < 16) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugChunk(view);
        const body = { data: bytes.data?.subarray(16, bytes.length), length: bytes.length - 16 };
        if (!(validDebugChunk(header) &&
                    body.length <= 0 &&
                    (header.op === 5))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.Select;
        output.data = { select: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 10 || view.getUint8(1) === 11 || view.getUint8(1) === 12 || view.getUint8(1) === 13))) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugExecute(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validDebugExecute(header) &&
                    body.length <= 0 &&
                    (header.op === 10 || header.op === 11 || header.op === 12 || header.op === 13))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.Execute;
        output.data = { execute: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 4))) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteRequestId4(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validRemoteRequestId4(header) &&
                    body.length <= 0 &&
                    (header.op === 4))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.Acknowledge;
        output.data = { acknowledge: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 5))) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteHeader4(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validRemoteHeader4(header) &&
                    body.length <= 0 &&
                    (header.op === 5))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.End;
        output.data = { end: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 9))) {
        if (bytes.length < 16) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteSelect4(view);
        const body = { data: bytes.data?.subarray(16, bytes.length), length: bytes.length - 16 };
        if (!(validRemoteSelect4(header) &&
                    body.length <= 0 &&
                    (header.op === 9))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.RemoteSelect;
        output.data = { remoteSelect: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.WifiConfig && (bytes.length > 0 && (view.getUint8(0) === 0))) {
        if (bytes.length < 1) {
            return RpcCode.InvalidArgument;
        }
        const header = readProvisionFrame(view);
        const body = { data: bytes.data?.subarray(1, bytes.length), length: bytes.length - 1 };
        if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 0))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.WifiReset;
        output.data = { wifiReset: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.WifiConfig && (bytes.length > 0 && (view.getUint8(0) === 2))) {
        if (bytes.length < 1) {
            return RpcCode.InvalidArgument;
        }
        const header = readProvisionFrame(view);
        const body = { data: bytes.data?.subarray(1, bytes.length), length: bytes.length - 1 };
        if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 2))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolRequestKind.WifiCommit;
        output.data = { wifiCommit: header };
        output.body = body;
        return RpcCode.Ok;
    }
    return RpcCode.InvalidArgument;
}

/** 型付きフレームを最終領域へ符号化する。失敗時は出力を変更しない。 */
export function encodeResult(channel: number, input: m.ProtocolResult, output: ProtocolBuffer): RpcCode {
    if (!(channel === ProtocolChannelId.Status || channel === ProtocolChannelId.ProgramResult || channel === ProtocolChannelId.DebugResult || channel === ProtocolChannelId.RemoteResult || channel === ProtocolChannelId.WifiResult)) {
        return RpcCode.Unsupported;
    }
    const body = input.body;
    if (!validView(body)) {
        return RpcCode.InvalidArgument;
    }
    switch (input.kind) {
        case m.ProtocolResultKind.Status: {
            if (channel !== ProtocolChannelId.Status) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.status;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 1 };
            if (!(validStatusPacket(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeStatusPacket(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolResultKind.Program: {
            if (channel !== ProtocolChannelId.ProgramResult) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.program;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 3, reserved: 0 };
            if (!(validTransferResult(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 20 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 20);
            }
            writeTransferResult(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolResultKind.Debug: {
            if (channel !== ProtocolChannelId.DebugResult) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.debug;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, reserved: 0 };
            if (!(validDebugResult(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 20 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 20);
            }
            writeDebugResult(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolResultKind.Remote: {
            if (channel !== ProtocolChannelId.RemoteResult) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remote;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, reserved: 0, extra: 0 };
            if (!(validRemoteResult4(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 20 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 20);
            }
            writeRemoteResult4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolResultKind.Wifi: {
            if (channel !== ProtocolChannelId.WifiResult) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.wifi;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source };
            if (!(validNoHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 512 &&
                    validUtf8(body))) {
                return RpcCode.InvalidArgument;
            }
            const length = 0 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 0);
            }
            writeNoHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        default:
            return RpcCode.InvalidArgument;
    }
}

/** 全体を検査してから出力を更新し、本体は入力から借用する。 */
export function decodeResult(channel: number, bytes: RpcByteView, output: m.ProtocolResult): RpcCode {
    if (!(channel === ProtocolChannelId.Status || channel === ProtocolChannelId.ProgramResult || channel === ProtocolChannelId.DebugResult || channel === ProtocolChannelId.RemoteResult || channel === ProtocolChannelId.WifiResult)) {
        return RpcCode.Unsupported;
    }
    if (!validView(bytes)) {
        return RpcCode.InvalidArgument;
    }
    const view = dataView(bytes);
    if (channel === ProtocolChannelId.Status) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readStatusPacket(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validStatusPacket(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolResultKind.Status;
        output.data = { status: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.ProgramResult) {
        if (bytes.length < 20) {
            return RpcCode.InvalidArgument;
        }
        const header = readTransferResult(view);
        const body = { data: bytes.data?.subarray(20, bytes.length), length: bytes.length - 20 };
        if (!(validTransferResult(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolResultKind.Program;
        output.data = { program: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugResult) {
        if (bytes.length < 20) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugResult(view);
        const body = { data: bytes.data?.subarray(20, bytes.length), length: bytes.length - 20 };
        if (!(validDebugResult(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolResultKind.Debug;
        output.data = { debug: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteResult) {
        if (bytes.length < 20) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteResult4(view);
        const body = { data: bytes.data?.subarray(20, bytes.length), length: bytes.length - 20 };
        if (!(validRemoteResult4(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolResultKind.Remote;
        output.data = { remote: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.WifiResult) {
        if (bytes.length < 0) {
            return RpcCode.InvalidArgument;
        }
        const header = readNoHeader(view);
        const body = { data: bytes.data?.subarray(0, bytes.length), length: bytes.length - 0 };
        if (!(validNoHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 512 &&
                    validUtf8(body))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolResultKind.Wifi;
        output.data = { wifi: header };
        output.body = body;
        return RpcCode.Ok;
    }
    return RpcCode.InvalidArgument;
}

/** 型付きフレームを最終領域へ符号化する。失敗時は出力を変更しない。 */
export function encodeNotification(channel: number, input: m.ProtocolNotification, output: ProtocolBuffer): RpcCode {
    if (!(channel === ProtocolChannelId.Telemetry || channel === ProtocolChannelId.Status || channel === ProtocolChannelId.DebugEvent || channel === ProtocolChannelId.RemoteEvent)) {
        return RpcCode.Unsupported;
    }
    const body = input.body;
    if (!validView(body)) {
        return RpcCode.InvalidArgument;
    }
    switch (input.kind) {
        case m.ProtocolNotificationKind.Telemetry: {
            if (channel !== ProtocolChannelId.Telemetry) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.telemetry;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 3 };
            if (!(validTelemetryHeader(header) &&
                    body.length <= 260 &&
                    validTelemetryRecords(body))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeTelemetryHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolNotificationKind.Status: {
            if (channel !== ProtocolChannelId.Status) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.status;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 1 };
            if (!(validStatusPacket(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeStatusPacket(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolNotificationKind.Debug: {
            if (channel !== ProtocolChannelId.DebugEvent) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.debug;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 3 };
            if (!(validDebugEvent(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 20 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 20);
            }
            writeDebugEvent(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolNotificationKind.Remote: {
            if (channel !== ProtocolChannelId.RemoteEvent) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remote;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, reserved: 0 };
            if (!(validRemoteEvent4(header) &&
                    body.length <= 0)) {
                return RpcCode.InvalidArgument;
            }
            const length = 20 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 20);
            }
            writeRemoteEvent4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        default:
            return RpcCode.InvalidArgument;
    }
}

/** 全体を検査してから出力を更新し、本体は入力から借用する。 */
export function decodeNotification(channel: number, bytes: RpcByteView, output: m.ProtocolNotification): RpcCode {
    if (!(channel === ProtocolChannelId.Telemetry || channel === ProtocolChannelId.Status || channel === ProtocolChannelId.DebugEvent || channel === ProtocolChannelId.RemoteEvent)) {
        return RpcCode.Unsupported;
    }
    if (!validView(bytes)) {
        return RpcCode.InvalidArgument;
    }
    const view = dataView(bytes);
    if (channel === ProtocolChannelId.Telemetry) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readTelemetryHeader(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validTelemetryHeader(header) &&
                    body.length <= 260 &&
                    validTelemetryRecords(body))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolNotificationKind.Telemetry;
        output.data = { telemetry: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.Status) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readStatusPacket(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validStatusPacket(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolNotificationKind.Status;
        output.data = { status: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugEvent) {
        if (bytes.length < 20) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugEvent(view);
        const body = { data: bytes.data?.subarray(20, bytes.length), length: bytes.length - 20 };
        if (!(validDebugEvent(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolNotificationKind.Debug;
        output.data = { debug: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteEvent) {
        if (bytes.length < 20) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteEvent4(view);
        const body = { data: bytes.data?.subarray(20, bytes.length), length: bytes.length - 20 };
        if (!(validRemoteEvent4(header) &&
                    body.length <= 0)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolNotificationKind.Remote;
        output.data = { remote: header };
        output.body = body;
        return RpcCode.Ok;
    }
    return RpcCode.InvalidArgument;
}

/** 型付きフレームを最終領域へ符号化する。失敗時は出力を変更しない。 */
export function encodeTransfer(channel: number, input: m.ProtocolTransfer, output: ProtocolBuffer): RpcCode {
    if (!(channel === ProtocolChannelId.Program || channel === ProtocolChannelId.DebugControl || channel === ProtocolChannelId.DebugData || channel === ProtocolChannelId.RemoteControl || channel === ProtocolChannelId.RemoteData || channel === ProtocolChannelId.WifiConfig)) {
        return RpcCode.Unsupported;
    }
    const body = input.body;
    if (!validView(body)) {
        return RpcCode.InvalidArgument;
    }
    switch (input.kind) {
        case m.ProtocolTransferKind.ProgramBegin: {
            if (channel !== ProtocolChannelId.Program) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.programBegin;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 3, op: 1, position: input.position / 1 };
            if (!(validTransferHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 1) &&
                    Number.isInteger(input.position) && input.position % 1 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 10 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 10);
            }
            writeTransferHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.ProgramData: {
            if (channel !== ProtocolChannelId.Program) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.programData;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 3, op: 2, position: input.position / 1 };
            if (!(validTransferHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 1014 &&
                    (header.op === 2) &&
                    Number.isInteger(input.position) && input.position % 1 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 10 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 10);
            }
            writeTransferHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.ProgramCommit: {
            if (channel !== ProtocolChannelId.Program) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.programCommit;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 3, op: 3 };
            if (!(validTransferHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 3))) {
                return RpcCode.InvalidArgument;
            }
            const length = 10 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 10);
            }
            writeTransferHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.ProgramAbort: {
            if (channel !== ProtocolChannelId.Program) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.programAbort;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 3, op: 4 };
            if (!(validTransferHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 4))) {
                return RpcCode.InvalidArgument;
            }
            const length = 10 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 10);
            }
            writeTransferHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.BreakpointsBegin: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.breakpointsBegin;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 1, count: input.position / 2 };
            if (!(validDebugBegin(header) &&
                    body.length <= 0 &&
                    (header.op === 1) &&
                    Number.isInteger(input.position) && input.position % 2 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeDebugBegin(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.BreakpointsData: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.breakpointsData;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 2, index: input.position / 2 };
            if (!(validDebugData(header) &&
                    body.length >= 2 &&
                    body.length <= 8 &&
                    body.length % 2 === 0 &&
                    (header.op === 2) &&
                    Number.isInteger(input.position) && input.position % 2 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeDebugData(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.BreakpointsCommit: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.breakpointsCommit;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 3 };
            if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 3))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeDebugHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.PointsBegin: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.pointsBegin;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 7, count: input.position / 2 };
            if (!(validDebugBegin(header) &&
                    body.length <= 0 &&
                    (header.op === 7) &&
                    Number.isInteger(input.position) && input.position % 2 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeDebugBegin(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.PointsData: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.pointsData;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 8, index: input.position / 2 };
            if (!(validDebugData(header) &&
                    body.length >= 2 &&
                    body.length <= 8 &&
                    body.length % 2 === 0 &&
                    (header.op === 8) &&
                    Number.isInteger(input.position) && input.position % 2 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeDebugData(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.PointsCommit: {
            if (channel !== ProtocolChannelId.DebugControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.pointsCommit;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 2, op: 9 };
            if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 9))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeDebugHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.SnapshotData: {
            if (channel !== ProtocolChannelId.DebugData) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.snapshotData;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source };
            if (!(validNoHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 20)) {
                return RpcCode.InvalidArgument;
            }
            const length = 0 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 0);
            }
            writeNoHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.RemoteBegin: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remoteBegin;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 1, total: input.position / 1 };
            if (!(validRemoteBegin4(header) &&
                    body.length <= 0 &&
                    (header.op === 1) &&
                    Number.isInteger(input.position) && input.position % 1 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 10 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 10);
            }
            writeRemoteBegin4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.RemoteData: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remoteData;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 2, offset: input.position / 1 };
            if (!(validRemoteData4(header) &&
                    body.length >= 1 &&
                    body.length <= 1014 &&
                    (header.op === 2) &&
                    Number.isInteger(input.position) && input.position % 1 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 10 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 10);
            }
            writeRemoteData4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.RemoteCommit: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remoteCommit;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 3 };
            if (!(validRemoteHeader4(header) &&
                    body.length <= 0 &&
                    (header.op === 3))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeRemoteHeader4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.RemoteAbort: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remoteAbort;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 5 };
            if (!(validRemoteHeader4(header) &&
                    body.length <= 0 &&
                    (header.op === 5))) {
                return RpcCode.InvalidArgument;
            }
            const length = 8 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 8);
            }
            writeRemoteHeader4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.ResultBegin: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.resultBegin;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, reserved: 0, op: 6, total: input.position / 1 };
            if (!(validRemoteReplyBegin4(header) &&
                    body.length <= 0 &&
                    (header.op === 6) &&
                    Number.isInteger(input.position) && input.position % 1 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 16 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 16);
            }
            writeRemoteReplyBegin4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.ResultData: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.resultData;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 7, offset: input.position / 1 };
            if (!(validRemoteReplyData4(header) &&
                    body.length >= 1 &&
                    body.length <= 1010 &&
                    (header.op === 7) &&
                    Number.isInteger(input.position) && input.position % 1 === 0 &&
                    input.position >= 0 &&
                    input.position <= 4294967295)) {
                return RpcCode.InvalidArgument;
            }
            const length = 14 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 14);
            }
            writeRemoteReplyData4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.ResultCommit: {
            if (channel !== ProtocolChannelId.RemoteControl) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.resultCommit;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, version: 4, op: 8 };
            if (!(validRemoteRequestId4(header) &&
                    body.length <= 0 &&
                    (header.op === 8))) {
                return RpcCode.InvalidArgument;
            }
            const length = 12 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 12);
            }
            writeRemoteRequestId4(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.RemoteBody: {
            if (channel !== ProtocolChannelId.RemoteData) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.remoteBody;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source };
            if (!(validNoHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 1024)) {
                return RpcCode.InvalidArgument;
            }
            const length = 0 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 0);
            }
            writeNoHeader(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.WifiData: {
            if (channel !== ProtocolChannelId.WifiConfig) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.wifiData;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, op: 1 };
            if (!(validProvisionFrame(header) &&
                    body.length >= 1 &&
                    body.length <= 19 &&
                    (header.op === 1))) {
                return RpcCode.InvalidArgument;
            }
            const length = 1 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 1);
            }
            writeProvisionFrame(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.WifiBegin: {
            if (channel !== ProtocolChannelId.WifiConfig) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.wifiBegin;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, op: 0 };
            if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 0))) {
                return RpcCode.InvalidArgument;
            }
            const length = 1 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 1);
            }
            writeProvisionFrame(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolTransferKind.WifiCommit: {
            if (channel !== ProtocolChannelId.WifiConfig) {
                return RpcCode.InvalidArgument;
            }
            const source = input.data.wifiCommit;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, op: 2 };
            if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 2))) {
                return RpcCode.InvalidArgument;
            }
            const length = 1 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 1);
            }
            writeProvisionFrame(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        default:
            return RpcCode.InvalidArgument;
    }
}

/** 全体を検査してから出力を更新し、本体は入力から借用する。 */
export function decodeTransfer(channel: number, bytes: RpcByteView, output: m.ProtocolTransfer): RpcCode {
    if (!(channel === ProtocolChannelId.Program || channel === ProtocolChannelId.DebugControl || channel === ProtocolChannelId.DebugData || channel === ProtocolChannelId.RemoteControl || channel === ProtocolChannelId.RemoteData || channel === ProtocolChannelId.WifiConfig)) {
        return RpcCode.Unsupported;
    }
    if (!validView(bytes)) {
        return RpcCode.InvalidArgument;
    }
    const view = dataView(bytes);
    if (channel === ProtocolChannelId.Program && (bytes.length > 1 && (view.getUint8(1) === 1))) {
        if (bytes.length < 10) {
            return RpcCode.InvalidArgument;
        }
        const header = readTransferHeader(view);
        const body = { data: bytes.data?.subarray(10, bytes.length), length: bytes.length - 10 };
        if (!(validTransferHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 1))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.ProgramBegin;
        output.data = { programBegin: header };
        output.body = body;
        output.position = header.position * 1;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.Program && (bytes.length > 1 && (view.getUint8(1) === 2))) {
        if (bytes.length < 10) {
            return RpcCode.InvalidArgument;
        }
        const header = readTransferHeader(view);
        const body = { data: bytes.data?.subarray(10, bytes.length), length: bytes.length - 10 };
        if (!(validTransferHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 1014 &&
                    (header.op === 2))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.ProgramData;
        output.data = { programData: header };
        output.body = body;
        output.position = header.position * 1;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.Program && (bytes.length > 1 && (view.getUint8(1) === 3))) {
        if (bytes.length < 10) {
            return RpcCode.InvalidArgument;
        }
        const header = readTransferHeader(view);
        const body = { data: bytes.data?.subarray(10, bytes.length), length: bytes.length - 10 };
        if (!(validTransferHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 3))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.ProgramCommit;
        output.data = { programCommit: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.Program && (bytes.length > 1 && (view.getUint8(1) === 4))) {
        if (bytes.length < 10) {
            return RpcCode.InvalidArgument;
        }
        const header = readTransferHeader(view);
        const body = { data: bytes.data?.subarray(10, bytes.length), length: bytes.length - 10 };
        if (!(validTransferHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 4))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.ProgramAbort;
        output.data = { programAbort: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 1))) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugBegin(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validDebugBegin(header) &&
                    body.length <= 0 &&
                    (header.op === 1) &&
                    header.count <= 2147483647)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.BreakpointsBegin;
        output.data = { breakpointsBegin: header };
        output.body = body;
        output.position = header.count * 2;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 2))) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugData(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validDebugData(header) &&
                    body.length >= 2 &&
                    body.length <= 8 &&
                    body.length % 2 === 0 &&
                    (header.op === 2) &&
                    header.index <= 2147483647)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.BreakpointsData;
        output.data = { breakpointsData: header };
        output.body = body;
        output.position = header.index * 2;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 3))) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugHeader(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 3))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.BreakpointsCommit;
        output.data = { breakpointsCommit: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 7))) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugBegin(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validDebugBegin(header) &&
                    body.length <= 0 &&
                    (header.op === 7) &&
                    header.count <= 2147483647)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.PointsBegin;
        output.data = { pointsBegin: header };
        output.body = body;
        output.position = header.count * 2;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 8))) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugData(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validDebugData(header) &&
                    body.length >= 2 &&
                    body.length <= 8 &&
                    body.length % 2 === 0 &&
                    (header.op === 8) &&
                    header.index <= 2147483647)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.PointsData;
        output.data = { pointsData: header };
        output.body = body;
        output.position = header.index * 2;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugControl && (bytes.length > 1 && (view.getUint8(1) === 9))) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readDebugHeader(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validDebugHeader(header) &&
                    body.length <= 0 &&
                    (header.op === 9))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.PointsCommit;
        output.data = { pointsCommit: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.DebugData) {
        if (bytes.length < 0) {
            return RpcCode.InvalidArgument;
        }
        const header = readNoHeader(view);
        const body = { data: bytes.data?.subarray(0, bytes.length), length: bytes.length - 0 };
        if (!(validNoHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 20)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.SnapshotData;
        output.data = { snapshotData: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 1))) {
        if (bytes.length < 10) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteBegin4(view);
        const body = { data: bytes.data?.subarray(10, bytes.length), length: bytes.length - 10 };
        if (!(validRemoteBegin4(header) &&
                    body.length <= 0 &&
                    (header.op === 1))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.RemoteBegin;
        output.data = { remoteBegin: header };
        output.body = body;
        output.position = header.total * 1;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 2))) {
        if (bytes.length < 10) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteData4(view);
        const body = { data: bytes.data?.subarray(10, bytes.length), length: bytes.length - 10 };
        if (!(validRemoteData4(header) &&
                    body.length >= 1 &&
                    body.length <= 1014 &&
                    (header.op === 2))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.RemoteData;
        output.data = { remoteData: header };
        output.body = body;
        output.position = header.offset * 1;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 3))) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteHeader4(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validRemoteHeader4(header) &&
                    body.length <= 0 &&
                    (header.op === 3))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.RemoteCommit;
        output.data = { remoteCommit: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 5))) {
        if (bytes.length < 8) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteHeader4(view);
        const body = { data: bytes.data?.subarray(8, bytes.length), length: bytes.length - 8 };
        if (!(validRemoteHeader4(header) &&
                    body.length <= 0 &&
                    (header.op === 5))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.RemoteAbort;
        output.data = { remoteAbort: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 6))) {
        if (bytes.length < 16) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteReplyBegin4(view);
        const body = { data: bytes.data?.subarray(16, bytes.length), length: bytes.length - 16 };
        if (!(validRemoteReplyBegin4(header) &&
                    body.length <= 0 &&
                    (header.op === 6))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.ResultBegin;
        output.data = { resultBegin: header };
        output.body = body;
        output.position = header.total * 1;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 7))) {
        if (bytes.length < 14) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteReplyData4(view);
        const body = { data: bytes.data?.subarray(14, bytes.length), length: bytes.length - 14 };
        if (!(validRemoteReplyData4(header) &&
                    body.length >= 1 &&
                    body.length <= 1010 &&
                    (header.op === 7))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.ResultData;
        output.data = { resultData: header };
        output.body = body;
        output.position = header.offset * 1;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteControl && (bytes.length > 1 && (view.getUint8(1) === 8))) {
        if (bytes.length < 12) {
            return RpcCode.InvalidArgument;
        }
        const header = readRemoteRequestId4(view);
        const body = { data: bytes.data?.subarray(12, bytes.length), length: bytes.length - 12 };
        if (!(validRemoteRequestId4(header) &&
                    body.length <= 0 &&
                    (header.op === 8))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.ResultCommit;
        output.data = { resultCommit: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.RemoteData) {
        if (bytes.length < 0) {
            return RpcCode.InvalidArgument;
        }
        const header = readNoHeader(view);
        const body = { data: bytes.data?.subarray(0, bytes.length), length: bytes.length - 0 };
        if (!(validNoHeader(header) &&
                    body.length >= 1 &&
                    body.length <= 1024)) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.RemoteBody;
        output.data = { remoteBody: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.WifiConfig && (bytes.length > 0 && (view.getUint8(0) === 1))) {
        if (bytes.length < 1) {
            return RpcCode.InvalidArgument;
        }
        const header = readProvisionFrame(view);
        const body = { data: bytes.data?.subarray(1, bytes.length), length: bytes.length - 1 };
        if (!(validProvisionFrame(header) &&
                    body.length >= 1 &&
                    body.length <= 19 &&
                    (header.op === 1))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.WifiData;
        output.data = { wifiData: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.WifiConfig && (bytes.length > 0 && (view.getUint8(0) === 0))) {
        if (bytes.length < 1) {
            return RpcCode.InvalidArgument;
        }
        const header = readProvisionFrame(view);
        const body = { data: bytes.data?.subarray(1, bytes.length), length: bytes.length - 1 };
        if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 0))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.WifiBegin;
        output.data = { wifiBegin: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    if (channel === ProtocolChannelId.WifiConfig && (bytes.length > 0 && (view.getUint8(0) === 2))) {
        if (bytes.length < 1) {
            return RpcCode.InvalidArgument;
        }
        const header = readProvisionFrame(view);
        const body = { data: bytes.data?.subarray(1, bytes.length), length: bytes.length - 1 };
        if (!(validProvisionFrame(header) &&
                    body.length <= 0 &&
                    (header.op === 2))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolTransferKind.WifiCommit;
        output.data = { wifiCommit: header };
        output.body = body;
        output.position = 0;
        return RpcCode.Ok;
    }
    return RpcCode.InvalidArgument;
}

/** 型付きフレームを最終領域へ符号化する。失敗時は出力を変更しない。 */
export function encodeValue(input: m.ProtocolValue, output: ProtocolBuffer): RpcCode {
    const body = input.body;
    if (!validView(body)) {
        return RpcCode.InvalidArgument;
    }
    switch (input.kind) {
        case m.ProtocolValueKind.None: {
            const source = input.data.none;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, kind: 0 };
            if (!(validNoneValue(header) &&
                    body.length <= 0 &&
                    (header.kind === 0))) {
                return RpcCode.InvalidArgument;
            }
            const length = 1 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 1);
            }
            writeNoneValue(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolValueKind.Integer: {
            const source = input.data.integer;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, kind: 1 };
            if (!(validIntegerValue(header) &&
                    body.length <= 0 &&
                    (header.kind === 1))) {
                return RpcCode.InvalidArgument;
            }
            const length = 5 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 5);
            }
            writeIntegerValue(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolValueKind.Real: {
            const source = input.data.real;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, kind: 2 };
            if (!(validFloatValue(header) &&
                    body.length <= 0 &&
                    (header.kind === 2))) {
                return RpcCode.InvalidArgument;
            }
            const length = 5 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 5);
            }
            writeFloatValue(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolValueKind.Text: {
            const source = input.data.text;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, kind: 3, length: body.length };
            if (!(validStringValue(header) &&
                    body.length <= 1024 &&
                    (header.kind === 3) &&
                    header.length === body.length &&
                    validUtf8(body))) {
                return RpcCode.InvalidArgument;
            }
            const length = 3 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 3);
            }
            writeStringValue(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        case m.ProtocolValueKind.Array: {
            const source = input.data.array;
            if (source === undefined) {
                return RpcCode.InvalidArgument;
            }
            const header = { ...source, kind: 4, elements: body.length / (source.dtype === 2 ? 4 : 1) };
            if (!(validArrayValue(header) &&
                    body.length <= 8186 &&
                    (header.kind === 4) &&
                    ((header.dtype === 1 && header.elements === body.length) || (header.dtype === 2 && body.length % 4 === 0 && header.elements === body.length / 4 && finiteArray(body))))) {
                return RpcCode.InvalidArgument;
            }
            const length = 6 + body.length;
            const code = writable(output, length);
            if (code !== RpcCode.Ok) {
                return code;
            }
            if (body.length > 0) {
                output.data!.set(body.data!.subarray(0, body.length), 6);
            }
            writeArrayValue(dataView({ data: output.data, length }), header);
            output.length = length;
            return RpcCode.Ok;
        }
        default:
            return RpcCode.InvalidArgument;
    }
}

/** 全体を検査してから出力を更新し、本体は入力から借用する。 */
export function decodeValue(bytes: RpcByteView, output: m.ProtocolValue): RpcCode {
    if (!validView(bytes)) {
        return RpcCode.InvalidArgument;
    }
    const view = dataView(bytes);
    if ((bytes.length > 0 && (view.getUint8(0) === 0))) {
        if (bytes.length < 1) {
            return RpcCode.InvalidArgument;
        }
        const header = readNoneValue(view);
        const body = { data: bytes.data?.subarray(1, bytes.length), length: bytes.length - 1 };
        if (!(validNoneValue(header) &&
                    body.length <= 0 &&
                    (header.kind === 0))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolValueKind.None;
        output.data = { none: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if ((bytes.length > 0 && (view.getUint8(0) === 1))) {
        if (bytes.length < 5) {
            return RpcCode.InvalidArgument;
        }
        const header = readIntegerValue(view);
        const body = { data: bytes.data?.subarray(5, bytes.length), length: bytes.length - 5 };
        if (!(validIntegerValue(header) &&
                    body.length <= 0 &&
                    (header.kind === 1))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolValueKind.Integer;
        output.data = { integer: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if ((bytes.length > 0 && (view.getUint8(0) === 2))) {
        if (bytes.length < 5) {
            return RpcCode.InvalidArgument;
        }
        const header = readFloatValue(view);
        const body = { data: bytes.data?.subarray(5, bytes.length), length: bytes.length - 5 };
        if (!(validFloatValue(header) &&
                    body.length <= 0 &&
                    (header.kind === 2))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolValueKind.Real;
        output.data = { real: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if ((bytes.length > 0 && (view.getUint8(0) === 3))) {
        if (bytes.length < 3) {
            return RpcCode.InvalidArgument;
        }
        const header = readStringValue(view);
        const body = { data: bytes.data?.subarray(3, bytes.length), length: bytes.length - 3 };
        if (!(validStringValue(header) &&
                    body.length <= 1024 &&
                    (header.kind === 3) &&
                    header.length === body.length &&
                    validUtf8(body))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolValueKind.Text;
        output.data = { text: header };
        output.body = body;
        return RpcCode.Ok;
    }
    if ((bytes.length > 0 && (view.getUint8(0) === 4))) {
        if (bytes.length < 6) {
            return RpcCode.InvalidArgument;
        }
        const header = readArrayValue(view);
        const body = { data: bytes.data?.subarray(6, bytes.length), length: bytes.length - 6 };
        if (!(validArrayValue(header) &&
                    body.length <= 8186 &&
                    (header.kind === 4) &&
                    ((header.dtype === 1 && header.elements === body.length) || (header.dtype === 2 && body.length % 4 === 0 && header.elements === body.length / 4 && finiteArray(body))))) {
            return RpcCode.InvalidArgument;
        }
        output.kind = m.ProtocolValueKind.Array;
        output.data = { array: header };
        output.body = body;
        return RpcCode.Ok;
    }
    return RpcCode.InvalidArgument;
}

/** 既存/eventsの混在フレームを生成定義の版から配送する。全体検査は行わない。 */
export function eventChannel(bytes: RpcByteView): number {
    if (bytes.data && bytes.length > 0 && bytes.data[0] === 3) {
        return 2;
    }
    if (bytes.data && bytes.length > 0 && bytes.data[0] === 1) {
        return 3;
    }
    return 0;
}

/** channelの静的な配送情報。接続状態や認証情報を含めない。 */
export function channelInfo(channel: number, output: ProtocolChannel): RpcCode {
    switch (channel) {
        case 1:
            Object.assign(output, {"id":1,"maximum":10,"requiresControl":true,"bleUuid":"f3641401-00b0-4240-ba50-05ca45bf8abc","readable":false,"writable":true,"notifiable":false,"httpPath":"/command","httpMethod":"POST","socketOperation":"command","pollMs":0,"latest":false});
            return RpcCode.Ok;
        case 2:
            Object.assign(output, {"id":2,"maximum":268,"requiresControl":true,"bleUuid":"f3641402-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":true,"httpPath":"/events","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":true});
            return RpcCode.Ok;
        case 3:
            Object.assign(output, {"id":3,"maximum":12,"requiresControl":true,"bleUuid":"f3641403-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":true,"httpPath":"/events","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":false});
            return RpcCode.Ok;
        case 4:
            Object.assign(output, {"id":4,"maximum":20,"requiresControl":false,"bleUuid":"f3641404-00b0-4240-ba50-05ca45bf8abc","readable":false,"writable":true,"notifiable":false,"httpPath":"","httpMethod":"GET","socketOperation":"","pollMs":0,"latest":false});
            return RpcCode.Ok;
        case 5:
            Object.assign(output, {"id":5,"maximum":512,"requiresControl":false,"bleUuid":"f3641405-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":false,"httpPath":"","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":false});
            return RpcCode.Ok;
        case 6:
            Object.assign(output, {"id":6,"maximum":20,"requiresControl":true,"bleUuid":"f3641406-00b0-4240-ba50-05ca45bf8abc","readable":false,"writable":true,"notifiable":false,"httpPath":"/device-info","httpMethod":"POST","socketOperation":"device-info","pollMs":0,"latest":false});
            return RpcCode.Ok;
        case 7:
            Object.assign(output, {"id":7,"maximum":1024,"requiresControl":true,"bleUuid":"f3641407-00b0-4240-ba50-05ca45bf8abc","readable":false,"writable":true,"notifiable":false,"httpPath":"/bytecode","httpMethod":"POST","socketOperation":"bytecode","pollMs":0,"latest":false});
            return RpcCode.Ok;
        case 8:
            Object.assign(output, {"id":8,"maximum":20,"requiresControl":true,"bleUuid":"f3641408-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":false,"httpPath":"/bytecode-result","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":false});
            return RpcCode.Ok;
        case 9:
            Object.assign(output, {"id":9,"maximum":20,"requiresControl":true,"bleUuid":"f3641409-00b0-4240-ba50-05ca45bf8abc","readable":false,"writable":true,"notifiable":false,"httpPath":"/debug-control","httpMethod":"POST","socketOperation":"debug-control","pollMs":0,"latest":false});
            return RpcCode.Ok;
        case 10:
            Object.assign(output, {"id":10,"maximum":20,"requiresControl":true,"bleUuid":"f364140a-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":false,"httpPath":"/debug-result","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":false});
            return RpcCode.Ok;
        case 11:
            Object.assign(output, {"id":11,"maximum":20,"requiresControl":true,"bleUuid":"f364140b-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":true,"httpPath":"/debug-event","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":false});
            return RpcCode.Ok;
        case 12:
            Object.assign(output, {"id":12,"maximum":20,"requiresControl":true,"bleUuid":"f364140c-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":false,"httpPath":"/debug-data","httpMethod":"GET","socketOperation":"","pollMs":0,"latest":false});
            return RpcCode.Ok;
        case 13:
            Object.assign(output, {"id":13,"maximum":1024,"requiresControl":true,"bleUuid":"f364140d-00b0-4240-ba50-05ca45bf8abc","readable":false,"writable":true,"notifiable":false,"httpPath":"/rpc-control","httpMethod":"POST","socketOperation":"rpc-control","pollMs":0,"latest":false});
            return RpcCode.Ok;
        case 14:
            Object.assign(output, {"id":14,"maximum":20,"requiresControl":true,"bleUuid":"f364140e-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":false,"httpPath":"/rpc-result","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":false});
            return RpcCode.Ok;
        case 15:
            Object.assign(output, {"id":15,"maximum":20,"requiresControl":true,"bleUuid":"f364140f-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":false,"httpPath":"/rpc-event","httpMethod":"GET","socketOperation":"","pollMs":100,"latest":false});
            return RpcCode.Ok;
        case 16:
            Object.assign(output, {"id":16,"maximum":1024,"requiresControl":true,"bleUuid":"f3641410-00b0-4240-ba50-05ca45bf8abc","readable":true,"writable":false,"notifiable":false,"httpPath":"/rpc-data","httpMethod":"GET","socketOperation":"","pollMs":0,"latest":false});
            return RpcCode.Ok;
        default:
            return RpcCode.Unsupported;
    }
}

/** 通常要求の完全復号から独立した優先停止の判定。 */
export function priorityStop(channel: number, bytes: RpcByteView): boolean {
    return channel === ProtocolChannelId.Command && validView(bytes) && bytes.length === 10 &&
        bytes.data![0] === 1 && (bytes.data![1] === 3 || bytes.data![1] === 11);
}

/** 固定サービスを生成窓口へ対応付ける。service=0はmethodがローカル窓口番号。 */
export function methodChannel(service: number, method: number): number {
    if (service === 0) {
        return method;
    }
    if (service === 2 && method === 2) {
        return 1;
    }
    if (service === 2 && method === 3) {
        return 1;
    }
    if (service === 3 && method === 1) {
        return 1;
    }
    if (service === 3 && method === 2) {
        return 1;
    }
    if (service === 3 && method === 3) {
        return 1;
    }
    if (service === 3 && method === 4) {
        return 1;
    }
    if (service === 3 && method === 5) {
        return 1;
    }
    if (service === 4 && method === 2) {
        return 1;
    }
    if (service === 4 && method === 3) {
        return 1;
    }
    if (service === 11 && method === 1) {
        return 1;
    }
    if (service === 2 && method === 1) {
        return 6;
    }
    if (service === 4 && method === 1) {
        return 7;
    }
    if (service === 5 && method === 1) {
        return 9;
    }
    if (service === 5 && method === 2) {
        return 9;
    }
    if (service === 5 && method === 3) {
        return 9;
    }
    if (service === 6 && method === 3) {
        return 4;
    }
    if (service === 6 && method === 4) {
        return 4;
    }
    if (service === 6 && method === 5) {
        return 4;
    }
    if (service === 6 && method === 6) {
        return 4;
    }
    if (service === 9 && method === 1) {
        return 13;
    }
    if (service === 9 && method === 3) {
        return 13;
    }
    if (service === 9 && method === 4) {
        return 13;
    }
    return 0;
}

/** 要求窓口に対応する結果窓口を取得する。 */
export function replyChannel(channel: number): number {
    switch (channel) {
        case 1:
            return 3;
        case 4:
            return 5;
        case 7:
            return 8;
        case 9:
            return 10;
        case 13:
            return 14;
        default:
            return 0;
    }
}

/** device.protoの優先指令を送信待ちの先頭へ回す。受信側の安全停止判定とは分ける。 */
export function isPriority(channel: number, bytes: RpcByteView): boolean {
    if (channel !== 1 || !bytes.data || bytes.length !== 10 || bytes.data[0] !== 1) {
        return false;
    }
    const op = bytes.data[1];
    return op === 3 || op === 11;
}

/** 最小の長さ確認で既存IDを読む。パケット全体の検査と意味検証は受信の所有者が行う。 */
export function frameId(channel: number, bytes: RpcByteView): number {
    if (!bytes.data) {
        return 0;
    }
    const view = dataView(bytes);
    switch (channel) {
        case 1:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 3:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 7:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 8:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 9:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 10:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 13:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 14:
            return bytes.length >= 4 ? view.getUint16(2, true) : 0;
        case 15:
            return bytes.length >= 10 ? view.getUint32(6, true) : 0;
        default:
            return 0;
    }
}

/** 最小の長さ確認で既存IDを読む。パケット全体の検査と意味検証は受信の所有者が行う。 */
export function frameRun(channel: number, bytes: RpcByteView): number {
    if (!bytes.data) {
        return 0;
    }
    const view = dataView(bytes);
    switch (channel) {
        case 13:
            return bytes.length >= 8 ? view.getUint32(4, true) : 0;
        case 14:
            return bytes.length >= 8 ? view.getUint32(4, true) : 0;
        case 15:
            return bytes.length >= 6 ? view.getUint32(2, true) : 0;
        default:
            return 0;
    }
}

/** 最小の長さ確認で既存IDを読む。パケット全体の検査と意味検証は受信の所有者が行う。 */
export function frameOperation(channel: number, bytes: RpcByteView): number {
    if (!bytes.data) {
        return 0;
    }
    const view = dataView(bytes);
    switch (channel) {
        case 1:
            return bytes.length >= 2 ? view.getUint8(1) : 0;
        case 4:
            return bytes.length >= 1 ? view.getUint8(0) : 0;
        case 7:
            return bytes.length >= 2 ? view.getUint8(1) : 0;
        case 8:
            return bytes.length >= 7 ? view.getUint8(6) : 0;
        case 9:
            return bytes.length >= 2 ? view.getUint8(1) : 0;
        case 10:
            return bytes.length >= 2 ? view.getUint8(1) : 0;
        case 13:
            return bytes.length >= 2 ? view.getUint8(1) : 0;
        case 14:
            return bytes.length >= 2 ? view.getUint8(1) : 0;
        default:
            return 0;
    }
}

/** 要求IDが未指定の0の場合だけ生成配置へ設定する。転送途中の同一IDは保持する。 */
export function assignRequestId(channel: number, bytes: Uint8Array, id: number): void {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    switch (channel) {
        case 1:
            if (bytes.length >= 4 && view.getUint16(2, true) === 0) {
                view.setUint16(2, id % 65535 || 1, true);
            }
            break;
        case 7:
            if (bytes.length >= 4 && view.getUint16(2, true) === 0) {
                view.setUint16(2, id % 65535 || 1, true);
            }
            break;
        case 9:
            if (bytes.length >= 4 && view.getUint16(2, true) === 0) {
                view.setUint16(2, id % 65535 || 1, true);
            }
            break;
        case 13:
            if (bytes.length >= 4 && view.getUint16(2, true) === 0) {
                view.setUint16(2, id % 65535 || 1, true);
            }
            break;
    }
}

/** 結果全体を検査し、要求ID・操作・進捗・COMMITの完了状態を照合する。 */
export function matchReply(channel: number, bytes: RpcByteView, receivedChannel: number, received: RpcByteView): boolean {
    const packet = {} as m.ProtocolResult;
    if (decodeResult(receivedChannel, received, packet) !== RpcCode.Ok) {
        return false;
    }
    const view = dataView(bytes);
    if (channel === 1 && receivedChannel === 3 && bytes.length >= 10) {
        const request = readCommandPacket(view);
        const response = packet.data.status!;
        return (request.sequence === response.sequence) && (response.code !== 0 || (request.sequence === response.sequence));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 8 && (view.getUint8(1) === 4)) {
        const request = readDebugHeader(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision)));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 8 && (view.getUint8(1) === 6)) {
        const request = readDebugHeader(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision)));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 16 && (view.getUint8(1) === 5)) {
        const request = readDebugChunk(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && request.offset === response.value && (request.revision === 0 || request.revision === response.revision)));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 12 && (view.getUint8(1) === 10 || view.getUint8(1) === 11 || view.getUint8(1) === 12 || view.getUint8(1) === 13)) {
        const request = readDebugExecute(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && request.stopId === response.value && (request.revision === 0 || request.revision === response.revision)));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 12 && (view.getUint8(1) === 4)) {
        const request = readRemoteRequestId4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 8 && (view.getUint8(1) === 5)) {
        const request = readRemoteHeader4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 16 && (view.getUint8(1) === 9)) {
        const request = readRemoteSelect4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce && request.offset === response.received));
    }
    if (channel === 4 && receivedChannel === 5 && bytes.length >= 1 && (view.getUint8(0) === 0)) {
        const request = readProvisionFrame(view);
        const response = packet.data.wifi!;
        return ((true));
    }
    if (channel === 4 && receivedChannel === 5 && bytes.length >= 1 && (view.getUint8(0) === 2)) {
        const request = readProvisionFrame(view);
        const response = packet.data.wifi!;
        return ((true));
    }
    if (channel === 7 && receivedChannel === 8 && bytes.length >= 10 && (view.getUint8(1) === 1)) {
        const request = readTransferHeader(view);
        const response = packet.data.program!;
        return (request.transfer === response.transfer && request.op === response.op) && (response.code !== 0 || (request.transfer === response.transfer && request.op === response.op && response.received === 0));
    }
    if (channel === 7 && receivedChannel === 8 && bytes.length >= 10 && (view.getUint8(1) === 2)) {
        const request = readTransferHeader(view);
        const response = packet.data.program!;
        return (request.transfer === response.transfer && request.op === response.op) && (response.code !== 0 || (request.transfer === response.transfer && request.op === response.op && response.received === request.position + (bytes.length - 10) / 1));
    }
    if (channel === 7 && receivedChannel === 8 && bytes.length >= 10 && (view.getUint8(1) === 3)) {
        const request = readTransferHeader(view);
        const response = packet.data.program!;
        return (request.transfer === response.transfer && request.op === response.op) && (response.code !== 0 || (request.transfer === response.transfer && request.op === response.op && (response.state === 2 || response.state === 4) && response.revision > 0));
    }
    if (channel === 7 && receivedChannel === 8 && bytes.length >= 10 && (view.getUint8(1) === 4)) {
        const request = readTransferHeader(view);
        const response = packet.data.program!;
        return (request.transfer === response.transfer && request.op === response.op) && (response.code !== 0 || (request.transfer === response.transfer && request.op === response.op));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 12 && (view.getUint8(1) === 1)) {
        const request = readDebugBegin(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision) && response.value === 0));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 12 && (view.getUint8(1) === 2)) {
        const request = readDebugData(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision) && response.value === request.index + (bytes.length - 12) / 2));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 8 && (view.getUint8(1) === 3)) {
        const request = readDebugHeader(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision)));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 12 && (view.getUint8(1) === 7)) {
        const request = readDebugBegin(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision) && response.value === 0));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 12 && (view.getUint8(1) === 8)) {
        const request = readDebugData(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision) && response.value === request.index + (bytes.length - 12) / 2));
    }
    if (channel === 9 && receivedChannel === 10 && bytes.length >= 8 && (view.getUint8(1) === 9)) {
        const request = readDebugHeader(view);
        const response = packet.data.debug!;
        return (request.request === response.request && request.op === response.op) && (response.code !== 0 || (request.request === response.request && request.op === response.op && (request.revision === 0 || request.revision === response.revision)));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 10 && (view.getUint8(1) === 1)) {
        const request = readRemoteBegin4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce && response.received === 0));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 10 && (view.getUint8(1) === 2)) {
        const request = readRemoteData4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce && response.received === request.offset + (bytes.length - 10) / 1));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 8 && (view.getUint8(1) === 3)) {
        const request = readRemoteHeader4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 8 && (view.getUint8(1) === 5)) {
        const request = readRemoteHeader4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 16 && (view.getUint8(1) === 6)) {
        const request = readRemoteReplyBegin4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce && response.received === 0));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 14 && (view.getUint8(1) === 7)) {
        const request = readRemoteReplyData4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce && response.received === request.offset + (bytes.length - 14) / 1));
    }
    if (channel === 13 && receivedChannel === 14 && bytes.length >= 12 && (view.getUint8(1) === 8)) {
        const request = readRemoteRequestId4(view);
        const response = packet.data.remote!;
        return (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce) && (response.code !== 0 || (request.sequence === response.sequence && request.op === response.op && request.nonce === response.nonce));
    }
    if (channel === 4 && receivedChannel === 5 && bytes.length >= 1 && (view.getUint8(0) === 1)) {
        const request = readProvisionFrame(view);
        const response = packet.data.wifi!;
        return ((true));
    }
    if (channel === 4 && receivedChannel === 5 && bytes.length >= 1 && (view.getUint8(0) === 0)) {
        const request = readProvisionFrame(view);
        const response = packet.data.wifi!;
        return ((true));
    }
    if (channel === 4 && receivedChannel === 5 && bytes.length >= 1 && (view.getUint8(0) === 2)) {
        const request = readProvisionFrame(view);
        const response = packet.data.wifi!;
        return ((true));
    }
    return false;
}

/** 検証済み結果の機器コードを取得する。 */
export function deviceCode(channel: number, bytes: RpcByteView): number {
    const view = dataView(bytes);
    switch (channel) {
        case 3:
            return view.getUint8(1);
        case 8:
            return view.getUint8(1);
        case 10:
            return view.getUint8(4);
        case 14:
            return view.getUint8(8);
        default:
            return 0;
    }
}

/** 生成した版と固定値を持つ未開始のRead値を作る。機器やVMの状態を複製しない。 */
export function initialChannelValue(channel: number, output: ProtocolBuffer): RpcCode {
    switch (channel) {
        case 2:
            return encodeTelemetryHeader({ version: 3, flags: 0, sequence: 0, millis: 0 }, output);
        case 3:
            return encodeStatusPacket({ version: 1, code: 0, sequence: 0, flags: 0, channel: 0, current: 0, target: 0, remaining: 0 }, output);
        case 5:
            return encodeNoHeader({  }, output);
        case 8:
            return encodeTransferResult({ version: 3, code: 0, transfer: 0, frame: 0, op: 0, state: 0, received: 0, revision: 0, reserved: 0 }, output);
        case 10:
            return encodeDebugResult({ version: 2, op: 0, request: 0, code: 0, state: 0, reserved: 0, revision: 0, value: 0, extra: 0 }, output);
        case 11:
            return encodeDebugEvent({ version: 3, state: 0, code: 0, error: 0, stopId: 0, revision: 0, size: 0, pc: 0 }, output);
        case 12:
            return encodeNoHeader({  }, output);
        case 14:
            return encodeRemoteResult4({ version: 4, op: 1, sequence: 0, nonce: 0, code: 0, state: 0, received: 0, reserved: 0, extra: 0 }, output);
        case 15:
            return encodeRemoteEvent4({ version: 4, kind: 0, nonce: 0, id: 0, object: 0, method: 0, argc: 0, flags: 0, total: 0, code: 0, reserved: 0 }, output);
        case 16:
            return encodeNoHeader({  }, output);
        default:
            return RpcCode.Unsupported;
    }
}

/** 既存Read値の能力フィールドへ現在のMTU上限を反映する。配置は生成定義に従う。 */
export function channelWindow(channel: number, bytes: Uint8Array, maximum: number): void {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    switch (channel) {
        case 8:
            if (bytes.length >= 6) {
                view.setUint16(4, maximum, true);
            }
            break;
    }
}

/** 既存の要求IDがない形式は書込み後に古いRead結果を失効させる。 */
export function clearReplyOnWrite(channel: number): number {
    switch (channel) {
        case 4:
            return 5;
        default:
            return 0;
    }
}

/** .protoの対応からtransferPlanを行う。 */
export function transferPlan(packet: m.ProtocolTransfer, plan: m.TransferPlan): boolean {
    switch (packet.kind) {
        case m.ProtocolTransferKind.ProgramBegin:
            Object.assign(plan, { group: 1, phase: 1, key: packet.data.programBegin!.transfer, maximum: 270357, revision: 0, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.ProgramData:
            Object.assign(plan, { group: 1, phase: 2, key: packet.data.programData!.transfer, maximum: 270357, revision: 0, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.ProgramCommit:
            Object.assign(plan, { group: 1, phase: 3, key: packet.data.programCommit!.transfer, maximum: 270357, revision: 0, code: 0, unknownLength: false, implicitPosition: true, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.ProgramAbort:
            Object.assign(plan, { group: 1, phase: 4, key: packet.data.programAbort!.transfer, maximum: 270357, revision: 0, code: 0, unknownLength: false, implicitPosition: true, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.BreakpointsBegin:
            Object.assign(plan, { group: 2, phase: 1, key: packet.data.breakpointsBegin!.request, maximum: 8192, revision: packet.data.breakpointsBegin!.revision, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.BreakpointsData:
            Object.assign(plan, { group: 2, phase: 2, key: packet.data.breakpointsData!.request, maximum: 8192, revision: packet.data.breakpointsData!.revision, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.BreakpointsCommit:
            Object.assign(plan, { group: 2, phase: 3, key: packet.data.breakpointsCommit!.request, maximum: 8192, revision: packet.data.breakpointsCommit!.revision, code: 0, unknownLength: false, implicitPosition: true, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.PointsBegin:
            Object.assign(plan, { group: 3, phase: 1, key: packet.data.pointsBegin!.request, maximum: 131072, revision: packet.data.pointsBegin!.revision, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.PointsData:
            Object.assign(plan, { group: 3, phase: 2, key: packet.data.pointsData!.request, maximum: 131072, revision: packet.data.pointsData!.revision, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.PointsCommit:
            Object.assign(plan, { group: 3, phase: 3, key: packet.data.pointsCommit!.request, maximum: 131072, revision: packet.data.pointsCommit!.revision, code: 0, unknownLength: false, implicitPosition: true, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.RemoteBegin:
            Object.assign(plan, { group: 4, phase: 1, key: packet.data.remoteBegin!.nonce, maximum: 8192, revision: 0, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.RemoteData:
            Object.assign(plan, { group: 4, phase: 2, key: packet.data.remoteData!.nonce, maximum: 8192, revision: 0, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.RemoteCommit:
            Object.assign(plan, { group: 4, phase: 3, key: packet.data.remoteCommit!.nonce, maximum: 8192, revision: 0, code: 0, unknownLength: false, implicitPosition: true, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.RemoteAbort:
            Object.assign(plan, { group: 4, phase: 4, key: packet.data.remoteAbort!.nonce, maximum: 8192, revision: 0, code: 0, unknownLength: false, implicitPosition: true, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.ResultBegin:
            Object.assign(plan, { group: 5, phase: 1, key: packet.data.resultBegin!.id, maximum: 8192, revision: 0, code: packet.data.resultBegin!.code, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.ResultData:
            Object.assign(plan, { group: 5, phase: 2, key: packet.data.resultData!.id, maximum: 8192, revision: 0, code: 0, unknownLength: false, implicitPosition: false, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.ResultCommit:
            Object.assign(plan, { group: 5, phase: 3, key: packet.data.resultCommit!.id, maximum: 8192, revision: 0, code: 0, unknownLength: false, implicitPosition: true, finalReplyOnly: false });
            return true;
        case m.ProtocolTransferKind.WifiData:
            Object.assign(plan, { group: 6, phase: 2, key: 0, maximum: 383, revision: 0, code: 0, unknownLength: true, implicitPosition: true, finalReplyOnly: true });
            return true;
        case m.ProtocolTransferKind.WifiBegin:
            Object.assign(plan, { group: 6, phase: 1, key: 0, maximum: 383, revision: 0, code: 0, unknownLength: true, implicitPosition: true, finalReplyOnly: true });
            return true;
        case m.ProtocolTransferKind.WifiCommit:
            Object.assign(plan, { group: 6, phase: 3, key: 0, maximum: 383, revision: 0, code: 0, unknownLength: true, implicitPosition: true, finalReplyOnly: true });
            return true;
        default:
            return false;
    }
}

/** .protoの対応からmethodTransferを行う。 */
export function methodTransfer(service: number, method: number): number {
    if (service === 4 && method === 1) {
        return 1;
    }
    if (service === 5 && method === 1) {
        return 2;
    }
    if (service === 6 && method === 3) {
        return 6;
    }
    if (service === 6 && method === 4) {
        return 6;
    }
    if (service === 6 && method === 5) {
        return 6;
    }
    if (service === 6 && method === 6) {
        return 6;
    }
    if (service === 9 && method === 1) {
        return 4;
    }
    return 0;
}

/** .protoの対応からtransferMaximumを行う。 */
export function transferMaximum(group: number): number {
    switch (group) {
        case 1:
            return 270357;
        case 2:
            return 8192;
        case 3:
            return 131072;
        case 4:
            return 8192;
        case 5:
            return 8192;
        case 6:
            return 383;
        default:
            return 0;
    }
}

/** .protoの対応からtransferFinalReplyOnlyを行う。 */
export function transferFinalReplyOnly(group: number): boolean {
    switch (group) {
        case 1:
            return false;
        case 2:
            return false;
        case 3:
            return false;
        case 4:
            return false;
        case 5:
            return false;
        case 6:
            return true;
        default:
            return false;
    }
}

/** .protoの対応からtransferHeaderLengthを行う。 */
export function transferHeaderLength(group: number): number {
    switch (group) {
        case 1:
            return 10;
        case 2:
            return 12;
        case 3:
            return 12;
        case 4:
            return 10;
        case 5:
            return 16;
        case 6:
            return 1;
        default:
            return 0;
    }
}

/** .protoの対応からtransferChannelを行う。 */
export function transferChannel(group: number): number {
    switch (group) {
        case 1:
            return 7;
        case 2:
            return 9;
        case 3:
            return 9;
        case 4:
            return 13;
        case 5:
            return 13;
        case 6:
            return 4;
        default:
            return 0;
    }
}

/** .protoの対応からtransferChunkLengthを行う。 */
export function transferChunkLength(group: number, maximum: number): number {
    switch (group) {
        case 1:
            return maximum > 10 ? Math.floor(Math.min(maximum - 10, 1014) / 1) * 1 : 0;
        case 2:
            return maximum > 12 ? Math.floor(Math.min(maximum - 12, 8) / 2) * 2 : 0;
        case 3:
            return maximum > 12 ? Math.floor(Math.min(maximum - 12, 8) / 2) * 2 : 0;
        case 4:
            return maximum > 10 ? Math.floor(Math.min(maximum - 10, 1014) / 1) * 1 : 0;
        case 5:
            return maximum > 14 ? Math.floor(Math.min(maximum - 14, 1010) / 1) * 1 : 0;
        case 6:
            return maximum > 1 ? Math.floor(Math.min(maximum - 1, 19) / 1) * 1 : 0;
        default:
            return 0;
    }
}

/** .protoの対応からencodeTransferPhaseを行う。 */
export function encodeTransferPhase(group: number, phase: number, seed: RpcByteView, position: number, body: RpcByteView, sequence: number, output: ProtocolBuffer): RpcCode {
    switch (group * 16 + phase) {
        case 17: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readTransferHeader(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.ProgramBegin, data: { programBegin: { version: seedValue.version!, op: seedValue.op, transfer: seedValue.transfer, sequence: sequence, position: seedValue.position } }, body, position };
            return encodeTransfer(7, packet, output);
        }
        case 18: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readTransferHeader(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.ProgramData, data: { programData: { version: seedValue.version!, op: seedValue.op, transfer: seedValue.transfer, sequence: sequence, position: seedValue.position } }, body, position };
            return encodeTransfer(7, packet, output);
        }
        case 19: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readTransferHeader(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.ProgramCommit, data: { programCommit: { version: seedValue.version!, op: seedValue.op, transfer: seedValue.transfer, sequence: sequence, position: 0 } }, body, position };
            return encodeTransfer(7, packet, output);
        }
        case 20: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readTransferHeader(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.ProgramAbort, data: { programAbort: { version: seedValue.version!, op: seedValue.op, transfer: seedValue.transfer, sequence: sequence, position: 0 } }, body, position };
            return encodeTransfer(7, packet, output);
        }
        case 33: {
            if (seed.length < 12) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readDebugBegin(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.BreakpointsBegin, data: { breakpointsBegin: { version: seedValue.version!, op: seedValue.op, request: seedValue.request, revision: seedValue.revision, count: seedValue.count } }, body, position };
            return encodeTransfer(9, packet, output);
        }
        case 34: {
            if (seed.length < 12) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readDebugBegin(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.BreakpointsData, data: { breakpointsData: { version: seedValue.version!, op: seedValue.op, request: seedValue.request, revision: seedValue.revision, index: 0 } }, body, position };
            return encodeTransfer(9, packet, output);
        }
        case 35: {
            if (seed.length < 12) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readDebugBegin(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.BreakpointsCommit, data: { breakpointsCommit: { version: seedValue.version!, op: seedValue.op, request: seedValue.request, revision: seedValue.revision } }, body, position };
            return encodeTransfer(9, packet, output);
        }
        case 49: {
            if (seed.length < 12) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readDebugBegin(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.PointsBegin, data: { pointsBegin: { version: seedValue.version!, op: seedValue.op, request: seedValue.request, revision: seedValue.revision, count: seedValue.count } }, body, position };
            return encodeTransfer(9, packet, output);
        }
        case 50: {
            if (seed.length < 12) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readDebugBegin(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.PointsData, data: { pointsData: { version: seedValue.version!, op: seedValue.op, request: seedValue.request, revision: seedValue.revision, index: 0 } }, body, position };
            return encodeTransfer(9, packet, output);
        }
        case 51: {
            if (seed.length < 12) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readDebugBegin(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.PointsCommit, data: { pointsCommit: { version: seedValue.version!, op: seedValue.op, request: seedValue.request, revision: seedValue.revision } }, body, position };
            return encodeTransfer(9, packet, output);
        }
        case 65: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readRemoteBegin4(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.RemoteBegin, data: { remoteBegin: { version: seedValue.version!, op: seedValue.op, sequence: sequence, nonce: seedValue.nonce, total: seedValue.total } }, body, position };
            return encodeTransfer(13, packet, output);
        }
        case 66: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readRemoteBegin4(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.RemoteData, data: { remoteData: { version: seedValue.version!, op: seedValue.op, sequence: sequence, nonce: seedValue.nonce, offset: 0 } }, body, position };
            return encodeTransfer(13, packet, output);
        }
        case 67: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readRemoteBegin4(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.RemoteCommit, data: { remoteCommit: { version: seedValue.version!, op: seedValue.op, sequence: sequence, nonce: seedValue.nonce } }, body, position };
            return encodeTransfer(13, packet, output);
        }
        case 68: {
            if (seed.length < 10) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readRemoteBegin4(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.RemoteAbort, data: { remoteAbort: { version: seedValue.version!, op: seedValue.op, sequence: sequence, nonce: seedValue.nonce } }, body, position };
            return encodeTransfer(13, packet, output);
        }
        case 81: {
            if (seed.length < 16) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readRemoteReplyBegin4(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.ResultBegin, data: { resultBegin: { version: seedValue.version!, op: seedValue.op, sequence: sequence, nonce: seedValue.nonce, id: seedValue.id, code: seedValue.code, reserved: seedValue.reserved!, total: seedValue.total } }, body, position };
            return encodeTransfer(13, packet, output);
        }
        case 82: {
            if (seed.length < 16) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readRemoteReplyBegin4(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.ResultData, data: { resultData: { version: seedValue.version!, op: seedValue.op, sequence: sequence, nonce: seedValue.nonce, id: seedValue.id, offset: 0 } }, body, position };
            return encodeTransfer(13, packet, output);
        }
        case 83: {
            if (seed.length < 16) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readRemoteReplyBegin4(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.ResultCommit, data: { resultCommit: { version: seedValue.version!, op: seedValue.op, sequence: sequence, nonce: seedValue.nonce, id: seedValue.id } }, body, position };
            return encodeTransfer(13, packet, output);
        }
        case 98: {
            if (seed.length < 1) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readProvisionFrame(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.WifiData, data: { wifiData: { op: seedValue.op } }, body, position };
            return encodeTransfer(4, packet, output);
        }
        case 97: {
            if (seed.length < 1) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readProvisionFrame(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.WifiBegin, data: { wifiBegin: { op: seedValue.op } }, body, position };
            return encodeTransfer(4, packet, output);
        }
        case 99: {
            if (seed.length < 1) {
                return RpcCode.InvalidArgument;
            }
            const seedValue = readProvisionFrame(dataView(seed));
            const packet: m.ProtocolTransfer = { kind: m.ProtocolTransferKind.WifiCommit, data: { wifiCommit: { op: seedValue.op } }, body, position };
            return encodeTransfer(4, packet, output);
        }
        default:
            return RpcCode.Unsupported;
    }
}

/** .protoの対応からencodeTransferReceiptを行う。 */
export function encodeTransferReceipt(receipt: m.TransferReceipt, output: ProtocolBuffer): RpcCode {
    const packet: m.ProtocolResult = { kind: m.ProtocolResultKind.Unspecified, data: {}, body: { data: undefined, length: 0 } };
    switch (receipt.channel) {
        case 1:
            packet.kind = m.ProtocolResultKind.Status;
            packet.body = { data: undefined, length: 0 };
            packet.data = { status: { version: 0, code: (receipt.code === RpcCode.Ok ? 0 : receipt.deviceCode || 1), sequence: receipt.id, flags: 0, channel: 0, current: 0, target: 0, remaining: 0 } };
            return encodeResult(3, packet, output);
        case 4:
            packet.kind = m.ProtocolResultKind.Wifi;
            packet.body = { data: new TextEncoder().encode('{"error":"RPC request failed"}'), length: 30 };
            packet.data = { wifi: {  } };
            return encodeResult(5, packet, output);
        case 7:
            packet.kind = m.ProtocolResultKind.Program;
            packet.body = { data: undefined, length: 0 };
            packet.data = { program: { version: 0, code: (receipt.code === RpcCode.Ok ? 0 : receipt.deviceCode || 1), transfer: receipt.id, frame: receipt.window, op: receipt.operation, state: receipt.state, received: receipt.received, revision: receipt.revision, reserved: 0 } };
            return encodeResult(8, packet, output);
        case 9:
            packet.kind = m.ProtocolResultKind.Debug;
            packet.body = { data: undefined, length: 0 };
            packet.data = { debug: { version: 0, op: receipt.operation, request: receipt.id, code: (receipt.code === RpcCode.Ok ? 0 : receipt.deviceCode || 1), state: receipt.state, reserved: 0, revision: receipt.revision, value: receipt.received / 2, extra: 0 } };
            return encodeResult(10, packet, output);
        case 13:
            packet.kind = m.ProtocolResultKind.Remote;
            packet.body = { data: undefined, length: 0 };
            packet.data = { remote: { version: 0, op: receipt.operation, sequence: receipt.id, nonce: receipt.nonce, code: receipt.code, state: (receipt.ready ? 2 : 1), received: receipt.received, reserved: 0, extra: 0 } };
            return encodeResult(14, packet, output);
        default:
            return RpcCode.Unsupported;
    }
}

/** .protoの対応からtransferWindowを行う。 */
export function transferWindow(channel: number, bytes: RpcByteView): number {
    switch (channel) {
        case 7:
            return dataView(bytes).getUint16(4, true);
        default:
            return 0;
    }
}
