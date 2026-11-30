/**
 * Browser公開表とWorker配送を共通Rpcへ結ぶ。
 * v4の配置とcodecはprotocol.protoから生成する。分割・照合・期限・nonce・要求IDはRpcへ委譲する。
 * 現在のVM命令はNone戻り値と0〜1個のint引数を使用する。共通基盤の型・結果配送とは区別する。
 */
import { Protocol } from "../protocol/protocol";
import * as codec from "../protocol/protocol-codec.generated";
import * as m from "../protocol/protocol-messages.generated";
import { RpcCode, ProtocolChannelId as Channel, RemoteOperation, RemoteKind, ValueTag, DataType, rpcLimits } from "../protocol/protocol-constants.generated";
import type { RpcContext, RpcByteView } from "../rpc/rpc-types";
import { rpcMethods } from "./device-rpc.generated";
import { ControlConnection } from "./control-connection";
import type { RemoteProgramBuild } from "../python/remote";

/** Workerが受付できる要求。VM内部の参照を保持しない。 */
export interface RpcRequest {
    id: number;
    object: number;
    method: number;
    arguments: number[];
}
/** Worker配送を確認する間隔。通信のポーリング・期限は共通層が担当する。 */
export const rpcProtocol = { pollMs: 100, version: 4, maxBindings: rpcLimits.remoteBindings } as const;

/** 同じコンパイル結果からv4の公開表と引数情報を作る。 */
export function encodeRpcConfiguration(build: RemoteProgramBuild): Uint8Array {
    const records = build.nativeBindings.map(binding => {
        const object = build.registry.objects.find(item => item.id === binding.objectId)!;
        const owner = build.esp32.info.api.classes.find(item => item.name === `$remote.${object.name}`)!;
        const method = object.methods.find(item => item.id === binding.methodId);
        if (binding.methodId !== 0 && (!method || method.asynchronous || method.result !== "none" ||
            method.parameters.length > 1 || method.parameters.some(parameter => parameter.type !== "int"))) {
            throw new Error("現在のVMのRPC通知はdef・None戻り値・整数引数0〜1個に対応しています。");
        }
        return { native: binding.nativeId, object: binding.objectId, method: binding.methodId,
            classId: owner.id, argc: method?.parameters.length ?? 0, flags: 0, result: ValueTag.None, dtype: DataType.None };
    });
    const length = m.RegistryHeader4Layout.ByteLength + records.reduce((sum, record) =>
        sum + m.RegistryRecord4Layout.ByteLength + record.argc * m.RegistryArgument4Layout.ByteLength, 0);
    const bytes = new Uint8Array(length);
    let offset = 0;
    const write = <T>(value: T, size: number, encode: (value: T, output: import("../protocol/protocol-types").ProtocolBuffer) => RpcCode) => {
        const output = { data: bytes.subarray(offset, offset + size), capacity: size, length: 0 };
        if (encode(value, output) !== RpcCode.Ok) {
            throw new Error("Browser公開表の値が範囲外です。");
        }
        offset += size;
    };
    write({ count: records.length }, m.RegistryHeader4Layout.ByteLength, codec.encodeRegistryHeader4);
    for (const record of records) {
        write(record, m.RegistryRecord4Layout.ByteLength, codec.encodeRegistryRecord4);
        for (let index = 0; index < record.argc; ++index) {
            write({ type: ValueTag.Integer, dtype: DataType.None }, m.RegistryArgument4Layout.ByteLength, codec.encodeRegistryArgument4);
        }
    }
    return bytes;
}

/** 登録表・Worker受付を機能として扱い、通信の進行は一つのRpcへ任せる。 */
export class RpcTransport {
    /** Workerへまだ渡していない完成要求の値。 */
    private requests: RpcRequest[] = [];
    /** Worker受付ACKまで保持する要求の識別。 */
    private contexts = new Map<number, RpcContext>();
    /** 実行nonceの配送先の解除。 */
    private release?: () => void;
    /** 配送障害を実行所有者へ伝える値。 */
    private fault?: Error;

    /** 接続と実行nonceを借用する。BLE／Wi-Fiで同じ基盤を使う。 */
    constructor(private readonly connection: ControlConnection, readonly nonce: number) {
    }

    /** 完成した公開表を共通のuint8列転送へ渡す。 */
    async configure(body: Uint8Array, signal: AbortSignal): Promise<void> {
        this.release = this.connection.bindRemote(this.nonce, (context, bytes) => this.received(context, bytes));
        const header = new Uint8Array(m.RemoteBegin4Layout.ByteLength);
        const output = { data: header, capacity: header.length, length: 0 };
        codec.encodeRemoteBegin4({ op: RemoteOperation.Begin, sequence: 0, nonce: this.nonce, total: body.length }, output);
        const bytes = new Uint8Array(header.length + body.length);
        bytes.set(header);
        bytes.set(body, header.length);
        const method = rpcMethods["registry.configure"];
        try {
            await this.connection.request({ service: method.serviceId, method: method.methodId, object: 0,
                expectsResult: true }, bytes, signal, this.nonce);
            this.eventSubscription = this.connection.subscribe(Channel.RemoteEvent, bytes => {
                const event = {} as m.RemoteEvent4;
                if (codec.decodeRemoteEvent4(bytes, event) === RpcCode.Ok && event.nonce === this.nonce && event.kind === RemoteKind.Fault) {
                    this.fault = new Error(`ESP32からのRPC配送に失敗しました（${event.code}）。`);
                }
            });
        }
        catch (error) {
            this.release?.();
            this.release = undefined;
            throw error;
        }
    }
    /** Remote障害通知の購読解除。 */
    private eventSubscription?: () => void;

    /** 共通基盤が完成させた引数だけをWorker向けの値へ変換する。 */
    private received(context: RpcContext, bytes: RpcByteView): RpcCode {
        const method = context.method;
        if (!method || method.expectsResult || this.contexts.size >= rpcLimits.remoteRequests) {
            return RpcCode.Unsupported;
        }
        const count = method.argumentCount ?? 0;
        if (bytes.length !== count * m.IntegerValueLayout.ByteLength || count > 1) {
            return RpcCode.InvalidArgument;
        }
        const args: number[] = [];
        for (let index = 0; index < count; ++index) {
            const value = {} as m.ProtocolValue;
            const data = bytes.data!.subarray(index * m.IntegerValueLayout.ByteLength, (index + 1) * m.IntegerValueLayout.ByteLength);
            if (Protocol.decodeValue({ data, length: data.length }, value) !== RpcCode.Ok || value.kind !== m.ProtocolValueKind.Integer) {
                return RpcCode.InvalidArgument;
            }
            args.push(value.data.integer!.value);
        }
        this.contexts.set(context.id, context);
        this.requests.push({ id: context.id, object: method.object, method: method.method, arguments: args });
        return RpcCode.Ok;
    }

    /** 共通基盤から配送済みの要求を1件渡す。通信Readは行わない。 */
    async read(): Promise<RpcRequest | undefined> {
        if (this.fault) {
            throw this.fault;
        }
        return this.requests.shift();
    }

    /** Worker受付だけを返し、メソッド完了と混同しない。 */
    async acknowledge(id: number): Promise<void> {
        if (!this.contexts.has(id)) {
            throw new Error("受付対象のRPC要求がありません。");
        }
        const bytes = new Uint8Array(m.RemoteRequestId4Layout.ByteLength);
        codec.encodeRemoteRequestId4({ op: RemoteOperation.Acknowledge, sequence: 0, nonce: this.nonce, id },
            { data: bytes, capacity: bytes.length, length: 0 });
        await this.connection.request({ service: 0, method: Channel.RemoteControl, object: 0, expectsResult: true }, bytes, undefined, this.nonce);
        this.contexts.delete(id);
    }

    /** 同じ実行の登録と未完了要求を終了する。 */
    async end(): Promise<void> {
        const bytes = new Uint8Array(m.RemoteHeader4Layout.ByteLength);
        codec.encodeRemoteHeader4({ op: RemoteOperation.End, sequence: 0, nonce: this.nonce },
            { data: bytes, capacity: bytes.length, length: 0 });
        try {
            await this.connection.call(Channel.RemoteControl, bytes);
        }
        finally {
            this.connection.rpc.cancel(this.nonce);
            this.eventSubscription?.();
            this.release?.();
            this.contexts.clear();
            this.requests = [];
        }
    }
}
