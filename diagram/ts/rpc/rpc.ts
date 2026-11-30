/**
 * 両端共通の有限待ち列・要求照合・所有権・共通期限を持つRPC。
 * protocol-codec.generatedは番号・配置・ACKの対応、transportは一件のI/O、bindingsは機能を担当する。
 * begin後は所有者がtickを定期実行する。transport callbacksはenqueue/sent/invalidateへ接続する。
 * service=0のRpcMethodはmethodが生成した窓口番号で、生成した内部クライアントが使う。
 * 送信待ちでは期限を始めず、送信開始から結果待ち10秒。分割中はByteSender/Receiverの5秒だけを使う。
 */
import { ControlTransport, type ControlSession } from "../transport/control-transport";
import { Protocol } from "../protocol/protocol";
import * as codec from "../protocol/protocol-codec.generated";
import type { ProtocolChannel } from "../protocol/protocol-types";
import { validView } from "../protocol/protocol-codec-support";
import { RpcCode, rpcLimits, type RpcBindings, type RpcByteView, type RpcCompletion, type RpcContext,
    type RpcListener, type RpcMethod, type RpcOwnedBytes, type RpcReply, type RpcRequest, type RpcSubscription } from "./rpc-types";
import { RpcDeadline } from "./rpc-deadline";
import { ByteSender } from "./byte-sender";
import { ByteReceiver } from "./byte-receiver";
import { ProtocolChannelId as Channel, RemoteKind } from "../protocol/protocol-constants.generated";
import * as messages from "../protocol/protocol-messages.generated";

/** transportから一度コピーして受け付ける短いフレーム。 */
interface InputFrame {
    channel: number;
    payload: RpcOwnedBytes;
    session: ControlSession;
}

/** 一回の要求。完了を配送してもsentまでは入力領域を保持する。 */
interface PendingCall extends InputFrame {
    id: number;
    run: number;
    reply: number;
    expectsResult: boolean;
    deadline: RpcDeadline;
    started: boolean;
    done: boolean;
    io: number;
    priority: boolean;
    onComplete?: (completion: RpcCompletion) => void;
    transfer?: ByteSender | ByteReceiver;
    selected?: { channel: number; position: number; length: number; receiver: ByteReceiver; ack?: RpcOwnedBytes };
    upload?: {
        group: number;
        seed: RpcByteView;
        sender: ByteSender;
        phase: number;
        sequence: number;
        window: number;
        waiting: boolean;
        end: number;
        finalOnly: boolean;
        wire?: RpcOwnedBytes;
    };
}

/** ブラウザへ届く一件のRemote引数。Read選択のACK後だけDataを読む。 */
interface RemoteInput {
    context: RpcContext;
    receiver: ByteReceiver;
    total: number;
    length: number;
    phase: "select" | "ack" | "data" | "dispatch";
}

/** 実行結果の共通BEGIN/DATA/COMMIT。入力本体は完了まで一つだけ所有する。 */
interface RemoteOutput {
    context: RpcContext;
    payload: RpcOwnedBytes;
    code: RpcCode;
    sender: ByteSender;
    phase: "begin" | "data" | "commit";
    waiting: boolean;
}

/** 所有者がtickを呼び、完了はtakeResultで取り出す。Promise・VM・機器に依存しない。 */
export class Rpc {
    /** 稼働中保持する入出力。 */
    private transport: ControlTransport | undefined;
    /** 生成した機能配送。 */
    private bindings: RpcBindings | undefined;
    /** 通常受信。上限は32フレーム。全長なし設定の断片も収める。 */
    private incoming: InputFrame[] = [];
    /** 通常受信の満杯を迂回するSTOP。呼出し上限32件分を保持する。 */
    private urgent: InputFrame[] = [];
    /** 未完了要求と、sentまで保持する完了済み要求。 */
    private calls = new Map<number, PendingCall>();
    /** 一度だけ取り出す完了。 */
    private completed: RpcCompletion[] = [];
    /** publishが所有する短い最終フレーム。 */
    private outgoing: InputFrame[] = [];
    /** 現在driverが借用している一件。 */
    private io: { id: number; frame: InputFrame; call?: PendingCall } | undefined;
    /** ローカルの通知先。 */
    private listeners = new Map<number, { channel: number; listener: RpcListener; session: ControlSession }>();
    /** 再利用しない要求・購読番号。 */
    private nextId = 0;
    /** 直近の単調時刻。 */
    private now = 0;
    /** 登録・コードと一組の実行だけを受け付ける。取消で削除する。 */
    private runs = new Set<number>();
    /** Readで同じキュー先頭を繰り返し実行しないための、実行ごとの最終要求ID。 */
    private remoteSeen = new Map<number, number>();
    /** 現在取り込むRemote引数。 */
    private remoteInput: RemoteInput | undefined;
    /** Workerの結果を返す有限待ち列。 */
    private remoteOutputs: RemoteOutput[] = [];

    /** I/Oを始めず構築する。 */
    constructor() {
    }

    /** 接続と生成した配送を束縛する。稼働中は両方を保持する。 */
    begin(transport: ControlTransport, bindings: RpcBindings): RpcCode {
        if (this.transport) {
            return RpcCode.Busy;
        }
        this.transport = transport;
        this.bindings = bindings;
        return RpcCode.Ok;
    }

    /** 受信中だけ借用できるフレームを保持する。機能を通信コールバックから呼ばない。 */
    enqueue(channel: number, bytes: RpcByteView, session: ControlSession): RpcCode {
        const info = {} as ProtocolChannel;
        if (!this.transport?.canUse(channel, session)) {
            return RpcCode.Unavailable;
        }
        if (!validView(bytes) || Protocol.channelInfo(channel, info) !== RpcCode.Ok || bytes.length > info.maximum) {
            return RpcCode.InvalidArgument;
        }
        const queue = this.bindings!.urgentStop(channel, bytes) ? this.urgent : this.incoming;
        if (queue.length >= rpcLimits.pendingCalls) {
            return RpcCode.Busy;
        }
        try {
            queue.push({ channel, session: { ...session }, payload: {
                data: bytes.data?.slice(0, bytes.length), length: bytes.length,
            } });
        }
        catch {
            return RpcCode.Busy;
        }
        return RpcCode.Ok;
    }

    /** 送信終了通知。入力の借用を解き、書込みだけの要求を完了する。tickから接続する。 */
    sent(operationId: number, code: RpcCode, session: ControlSession): void {
        if (!this.io || this.io.id !== operationId || !sameSession(this.io.frame.session, session)) {
            return;
        }
        const call = this.io.call;
        this.io = undefined;
        if (call) {
            call.io = 0;
            if (!call.done && code === RpcCode.Ok && call.upload?.finalOnly && call.upload.phase !== 3) {
                this.advanceUpload(call, { data: undefined, length: 0 });
            }
            if (!call.done && (code !== RpcCode.Ok || !call.expectsResult || call.reply === 0)) {
                this.finish(call, code);
            }
            if (call.done) {
                this.calls.delete(call.id);
            }
        }
    }

    /** 優先STOP、受信、期限、一件の送信を有限量だけ進める。 */
    tick(now: number): void {
        this.now = now;
        const transport = this.transport;
        if (!transport) {
            return;
        }
        transport.tick(now);
        this.tickRemote();
        for (const call of this.calls.values()) {
            const expired = call.upload?.sender.active ? call.upload.sender.expired(now) :
                call.transfer ? call.transfer.expired(now) : call.deadline.expired(now);
            if (!call.done && call.started && expired) {
                this.finish(call, RpcCode.DeadlineExceeded);
            }
        }
        for (let count = 0; count < rpcLimits.remoteRequests; count++) {
            const frame = this.urgent.shift() ?? this.incoming.shift();
            if (!frame) {
                break;
            }
            if (transport.canUse(frame.channel, frame.session)) {
                this.receive(frame);
            }
        }
        if (this.io) {
            return;
        }
        const published = this.outgoing[0];
        if (published) {
            const operation = transport.send(published.channel, published.payload, published.session);
            if (operation.code === RpcCode.Busy) {
                return;
            }
            this.outgoing.shift();
            if (operation.code === RpcCode.Ok) {
                this.io = { id: operation.id, frame: published };
            }
            return;
        }
        // ACKを持たない既存形式にも順序を保ち、一件の処理中に次の通常要求を開始しない。
        const channels = new Set([...this.calls.values()].filter(call => call.started && !call.done).map(call => call.channel));
        for (const call of [...this.calls.values()].sort((first, second) => Number(second.priority) - Number(first.priority))) {
            if (call.done) {
                continue;
            }
            if (call.started && (!call.upload || call.upload.waiting)) {
                continue;
            }
            if (!call.started && !call.priority && channels.has(call.channel)) {
                continue;
            }
            if (!transport.canUse(call.channel, call.session)) {
                this.finish(call, RpcCode.Unavailable);
                continue;
            }
            const payload = call.upload ? this.uploadFrame(call) : call.payload;
            if (!payload) {
                this.finish(call, RpcCode.InvalidArgument);
                continue;
            }
            const operation = transport.send(call.channel, payload, call.session);
            if (operation.code === RpcCode.Busy) {
                return;
            }
            if (operation.code !== RpcCode.Ok) {
                this.finish(call, operation.code);
                continue;
            }
            if (!call.started && call.upload) {
                const data = call.payload.data!.subarray(call.upload.seed.length, call.payload.length);
                call.upload.sender.begin({ data, length: data.length }, codec.transferMaximum(call.upload.group), now);
            }
            call.started = true;
            if (call.upload) {
                call.upload.waiting = true;
            }
            call.io = operation.id;
            if (!call.transfer && !call.upload) {
                call.deadline.waitResult(now);
            }
            this.io = { id: operation.id, frame: { channel: call.channel, session: call.session, payload }, call };
            if (call.expectsResult && call.reply !== 0 && (!call.upload?.finalOnly || call.upload.phase === 3)) {
                transport.watch(call.reply, true, call.session);
            }
            return;
        }
    }

    /** 符号化済み本体を登録する。成功時だけ所有を移し、結果はtakeResultへ渡す。 */
    request(method: RpcMethod, payload: RpcOwnedBytes, run: number): RpcRequest {
        // 動的Pythonの要求はESP32発だけ。逆向きPython RPCは製品の対象外。
        if (method.object !== 0) {
            return { code: RpcCode.Unsupported, id: 0 };
        }
        const transport = this.transport;
        const session = transport?.currentSession();
        if (!transport || !session || !transport.isCurrent(session)) {
            return { code: RpcCode.Unavailable, id: 0 };
        }
        if (!validView(payload)) {
            return { code: RpcCode.InvalidArgument, id: 0 };
        }
        const channel = codec.methodChannel(method.service, method.method);
        const urgent = this.bindings!.urgentStop(channel, payload);
        const priority = urgent || codec.isPriority(channel, payload);
        if (this.calls.size + this.completed.length >= rpcLimits.pendingCalls + (priority ? 1 : 0)) {
            return { code: RpcCode.Busy, id: 0 };
        }
        let group = codec.methodTransfer(method.service, method.method);
        const maximum = transport.maxPayload(channel, session);
        if (channel === 0 || maximum === 0) {
            return { code: RpcCode.Unsupported, id: 0 };
        }
        const headerLength = group ? codec.transferHeaderLength(group) : 0;
        if ((!group && payload.length > maximum) || (group && payload.length < headerLength)) {
            return { code: RpcCode.InvalidArgument, id: 0 };
        }
        if (group) {
            const begin = {} as messages.ProtocolTransfer;
            const plan = new messages.TransferPlan();
            const bytes = { data: payload.data?.subarray(0, headerLength), length: headerLength };
            if (Protocol.decodeTransfer(channel, bytes, begin) !== RpcCode.Ok || !codec.transferPlan(begin, plan) ||
                plan.phase !== 1 || codec.transferChannel(plan.group) !== channel ||
                payload.length - headerLength > codec.transferMaximum(plan.group) ||
                (!plan.unknownLength && begin.position !== payload.length - headerLength)) {
                return { code: RpcCode.InvalidArgument, id: 0 };
            }
            group = plan.group;
        }
        const id = ++this.nextId;
        if (urgent) {
            for (const previous of [...this.calls.values()]) {
                if (!previous.done && previous.run === 0) {
                    this.finish(previous, RpcCode.Cancelled);
                }
            }
        }
        if (run !== 0) {
            this.runs.add(run);
        }
        if (payload.data) {
            codec.assignRequestId(channel, payload.data.subarray(0, payload.length), id);
        }
        const call: PendingCall = { id, run, channel, session, reply: codec.replyChannel(channel), expectsResult: method.expectsResult,
            payload: { ...payload }, deadline: new RpcDeadline(), started: false, done: false, io: 0, priority };
        if (group) {
            call.upload = { group, seed: { data: payload.data!.subarray(0, headerLength), length: headerLength },
                sender: new ByteSender(), phase: 1, sequence: 0, window: maximum, waiting: false, end: 0,
                finalOnly: codec.transferFinalReplyOnly(group) };
        }
        this.calls.set(id, call);
        payload.data = undefined;
        payload.length = 0;
        return { code: RpcCode.Ok, id };
    }

    /** 完了を一度取り出す。結果がなければ出力は変更しない。 */
    takeResult(completion: RpcCompletion): boolean {
        const result = this.completed.shift();
        if (!result) {
            return false;
        }
        Object.assign(completion, result);
        return true;
    }

    /** Worker受付を返す。実行結果待ちの期限は変更しない。 */
    acknowledge(context: RpcContext): RpcCode {
        return this.remoteAcknowledge(context);
    }

    /**
     * 選択要求のACK確認後だけDataを読み、共通受信器の最終領域へ追記する。
     * receiverは完了まで呼出元が保持する。ACK待ちも同じ転送無進捗期限を使う。
     */
    requestSelected(method: RpcMethod, payload: RpcOwnedBytes, run: number, receiver: ByteReceiver,
        channel: number, position: number, length: number): RpcRequest {
        if (!receiver.receiving || length < 1 || position !== receiver.received || position + length > receiver.total) {
            return { code: RpcCode.InvalidArgument, id: 0 };
        }
        const result = this.request(method, payload, run);
        if (result.code === RpcCode.Ok) {
            const call = this.calls.get(result.id)!;
            call.transfer = receiver;
            call.selected = { channel, position, length, receiver };
        }
        return result;
    }

    /** 非同期の結果の返送を受け付ける。成功時だけ入力の所有を移す。 */
    reply(context: RpcContext, result: RpcReply): RpcCode {
        if (context.run !== 0) {
            return this.remoteReply(context, result);
        }
        const channel = codec.replyChannel(context.channel);
        if (!channel || !validView(result.payload)) {
            return RpcCode.InvalidArgument;
        }
        const code = this.queueOwned(channel, result.payload, { source: context.source, generation: context.generation });
        return code;
    }

    /** 短い通知またはRead値を所有して公開待ちに置く。大きい本体はByteSenderへ渡す。 */
    publish(channel: number, bytes: RpcByteView, session: ControlSession): RpcCode {
        if (!validView(bytes)) {
            return RpcCode.InvalidArgument;
        }
        const payload = { data: bytes.data?.slice(0, bytes.length), length: bytes.length };
        return this.queueOwned(channel, payload, session);
    }

    /** 現接続の検証済み通知の購読。物理STREAMの共有は機能側で行う。 */
    subscribe(channel: number, listener: RpcListener): RpcSubscription {
        const session = this.transport?.currentSession();
        if (!session || !this.transport?.canUse(channel, session)) {
            return { code: RpcCode.Unavailable, id: 0 };
        }
        if (this.listeners.size >= rpcLimits.pendingCalls) {
            return { code: RpcCode.Busy, id: 0 };
        }
        const code = this.transport.watch(channel, true, session);
        if (code !== RpcCode.Ok) {
            return { code, id: 0 };
        }
        const id = ++this.nextId;
        this.listeners.set(id, { channel, listener, session });
        return { code: RpcCode.Ok, id };
    }

    /** ローカル購読を解除し、最後の購読者ならwatchを終了する。 */
    unsubscribe(subscriptionId: number): RpcCode {
        const subscription = this.listeners.get(subscriptionId);
        if (!subscription) {
            return RpcCode.InvalidArgument;
        }
        this.listeners.delete(subscriptionId);
        if (![...this.listeners.values()].some(value => value.channel === subscription.channel)) {
            this.transport?.watch(subscription.channel, false, subscription.session);
        }
        return RpcCode.Ok;
    }

    /** 指定実行の未完了要求を終了する。実行済みの副作用は巻き戻さない。 */
    cancel(run: number, reason = RpcCode.Cancelled): void {
        this.runs.delete(run);
        this.remoteSeen.delete(run);
        if (this.remoteInput?.context.run === run) {
            this.remoteInput.receiver.cancel();
            this.remoteInput = undefined;
        }
        this.remoteOutputs = this.remoteOutputs.filter(output => output.context.run !== run);
        for (const call of this.calls.values()) {
            if (call.run === run && !call.done) {
                if (call.upload && this.transport?.isCurrent(call.session)) {
                    const data = new Uint8Array(call.upload.window);
                    const output = { data, capacity: data.length, length: 0 };
                    const code = codec.encodeTransferPhase(call.upload.group, 4, call.upload.seed, 0,
                        { data: undefined, length: 0 }, call.upload.sequence + 1, output);
                    if (code === RpcCode.Ok) {
                        this.queueOwned(call.channel, { data, length: output.length }, call.session);
                    }
                }
                this.finish(call, reason);
            }
        }
    }

    /** 一件の呼出しだけを取り消す。同じ実行の別のUI操作やハートビートを巻き込まない。 */
    cancelRequest(id: number, reason = RpcCode.Cancelled): void {
        const call = this.calls.get(id);
        if (call && !call.done) {
            this.finish(call, reason);
        }
    }

    /** 切断・経路交換した接続の要求・受信・購読・送信待ちを失効させる。 */
    invalidate(session: ControlSession): void {
        if (this.remoteInput && sameSession(this.remoteInput.context, session)) {
            this.remoteInput.receiver.cancel();
            this.remoteInput = undefined;
        }
        this.remoteOutputs = this.remoteOutputs.filter(output => !sameSession(output.context, session));
        this.runs.clear();
        this.remoteSeen.clear();
        for (const call of this.calls.values()) {
            if (sameSession(call.session, session) && !call.done) {
                this.finish(call, RpcCode.Unavailable);
            }
        }
        this.incoming = this.incoming.filter(frame => !sameSession(frame.session, session));
        this.urgent = this.urgent.filter(frame => !sameSession(frame.session, session));
        this.outgoing = this.outgoing.filter(frame => !sameSession(frame.session, session));
        for (const [id, subscription] of this.listeners) {
            if (sameSession(subscription.session, session)) {
                this.unsubscribe(id);
            }
        }
    }

    /** 既存の窓口形式を生成照合し、機能または購読へ配送する。 */
    private receive(frame: InputFrame): void {
        for (const call of this.calls.values()) {
            const selected = call.selected;
            if (!call.done && selected?.ack && frame.channel === selected.channel && sameSession(frame.session, call.session)) {
                const code = frame.payload.length === selected.length ? selected.receiver.append(selected.position, frame.payload, this.now) : RpcCode.InvalidArgument;
                this.finish(call, code, selected.ack);
                return;
            }
        }
        if (this.receiveRemote(frame)) {
            return;
        }
        let checked = false;
        for (const call of this.calls.values()) {
            if (!call.done && call.started && (!call.upload || (call.upload.waiting && (!call.upload.finalOnly || call.upload.phase === 3))) && sameSession(frame.session, call.session) &&
                !call.selected?.ack && call.reply === frame.channel && codec.matchReply(call.channel, call.upload?.wire ?? call.payload, frame.channel, frame.payload)) {
                const deviceCode = codec.deviceCode(frame.channel, frame.payload);
                if (call.upload && deviceCode === 0) {
                    this.advanceUpload(call, frame.payload);
                }
                else if (call.selected && deviceCode === 0) {
                    call.selected.ack = frame.payload;
                    this.transport!.watch(call.reply, false, call.session);
                    this.transport!.watch(call.selected.channel, true, call.session);
                }
                else {
                    this.finish(call, deviceCode === 0 ? RpcCode.Ok : RpcCode.Device, frame.payload, deviceCode);
                }
                checked = true;
                break;
            }
        }
        const interested = [...this.listeners.values()].some(value => value.channel === frame.channel);
        if (interested) {
            // 通知の全件復号は生成したサービス入口が一度だけ行う。
            const context = this.context(frame);
            for (const subscription of [...this.listeners.values()]) {
                if (subscription.channel === frame.channel && sameSession(subscription.session, frame.session)) {
                    subscription.listener.receive(context, frame.payload);
                }
            }
        }
        else if (!checked && frame.channel !== codec.replyChannel(frame.channel)) {
            this.bindings!.dispatch(this, this.context(frame), frame.payload);
        }
    }

    /** ローカルの保持上限と宛先を確認して所有を移す。 */
    private queueOwned(channel: number, payload: RpcOwnedBytes, session: ControlSession): RpcCode {
        if (!this.transport?.canUse(channel, session)) {
            return RpcCode.Unavailable;
        }
        if (payload.length > this.transport.maxPayload(channel, session)) {
            return RpcCode.InvalidArgument;
        }
        if (this.outgoing.length >= rpcLimits.pendingCalls) {
            return RpcCode.Busy;
        }
        this.outgoing.push({ channel, session: { ...session }, payload: { ...payload } });
        payload.data = undefined;
        payload.length = 0;
        return RpcCode.Ok;
    }

    /** 完了は一度だけ配送する。native I/Oが借用している入力はsentまで残す。 */
    private finish(call: PendingCall, code: RpcCode, payload: RpcOwnedBytes = { data: undefined, length: 0 }, deviceCode = 0): void {
        if (call.selected) {
            this.transport?.watch(call.selected.channel, false, call.session);
        }
        call.done = true;
        call.deadline.cancel();
        const completion = { id: call.id, run: call.run, code, payload: { ...payload }, deviceCode };
        if (call.onComplete) {
            call.onComplete(completion);
        }
        else {
            this.completed.push(completion);
        }
        if (call.io === 0) {
            this.calls.delete(call.id);
        }
        if (call.reply !== 0 && ![...this.calls.values()].some(other => !other.done && other.started && other.reply === call.reply) &&
            ![...this.listeners.values()].some(listener => listener.channel === call.reply)) {
            this.transport?.watch(call.reply, false, call.session);
        }
    }

    /** 非同期へ持ち越せる接続・実行・要求の値を作る。 */
    private context(frame: InputFrame): RpcContext {
        return { ...frame.session, run: codec.frameRun(frame.channel, frame.payload),
            id: codec.frameId(frame.channel, frame.payload), channel: frame.channel,
            operation: codec.frameOperation(frame.channel, frame.payload) };
    }

    /** 同じBEGIN/DATA/COMMITを生成表から作り、送信本体は全体コピーせず借用する。 */
    private uploadFrame(call: PendingCall): RpcOwnedBytes | undefined {
        const upload = call.upload!;
        if (upload.wire) {
            return upload.wire;
        }
        const data = new Uint8Array(upload.window);
        const output = { data, capacity: data.length, length: 0 };
        const body: RpcByteView = { data: undefined, length: 0 };
        const total = call.payload.length - upload.seed.length;
        let position = 0;
        if (upload.phase === 1) {
            position = total;
        }
        else if (upload.phase === 2) {
            const length = Math.min(codec.transferChunkLength(upload.group, upload.window), total - upload.sender.confirmed);
            if (length <= 0 || upload.sender.select(upload.sender.confirmed, length, body) !== RpcCode.Ok) {
                return undefined;
            }
            position = upload.sender.confirmed;
        }
        upload.end = position + (upload.phase === 2 ? body.length : 0);
        if (codec.encodeTransferPhase(upload.group, upload.phase, upload.seed, position, body, upload.sequence, output) !== RpcCode.Ok) {
            return undefined;
        }
        upload.wire = { data, length: output.length };
        return upload.wire;
    }

    /** 生成したACK照合後だけ進捗を進め、全本体の受付後は共通の結果待ちへ移る。 */
    private advanceUpload(call: PendingCall, reply: RpcOwnedBytes): void {
        const upload = call.upload!;
        upload.waiting = false;
        if (upload.phase === 3) {
            this.finish(call, RpcCode.Ok, reply);
            return;
        }
        if (upload.phase === 1) {
            const maximum = codec.transferWindow(call.channel, reply);
            if (maximum > 0) {
                upload.window = Math.min(upload.window, maximum);
            }
        }
        else {
            upload.sender.progress(upload.end, this.now);
        }
        this.bindings?.progress?.(call.id, upload.sender.confirmed, upload.sender.total);
        upload.sequence++;
        upload.phase = upload.sender.confirmed === upload.sender.total ? 3 : 2;
        if (upload.phase === 3) {
            upload.sender.finish();
            call.deadline.waitResult(this.now);
        }
        upload.wire = undefined;
    }

    /** Remote内部の操作も同じ要求待ち・照合・取消を使い、専用のPromise待ちを作らない。 */
    private remoteCall(bytes: Uint8Array, run: number, complete: (completion: RpcCompletion) => void,
        transfer?: ByteSender | ByteReceiver): RpcCode {
        const request = this.request({ service: 0, method: Channel.RemoteControl, object: 0, expectsResult: true },
            { data: bytes, length: bytes.length }, run);
        if (request.code === RpcCode.Ok) {
            this.calls.get(request.id)!.onComplete = complete;
            this.calls.get(request.id)!.transfer = transfer;
        }
        return request.code;
    }

    /** 最終フレームへ直接符号化する。大きい本体を包み直したりコピーしたりしない。 */
    private remoteFrame(value: messages.ProtocolTransfer | messages.ProtocolRequest, transfer: boolean): Uint8Array | undefined {
        const session = this.transport!.currentSession();
        const data = new Uint8Array(this.transport!.maxPayload(Channel.RemoteControl, session));
        const output = { data, length: 0, capacity: data.length };
        const code = transfer ? Protocol.encodeTransfer(Channel.RemoteControl, value as messages.ProtocolTransfer, output) :
            Protocol.encodeRequest(Channel.RemoteControl, value as messages.ProtocolRequest, output);
        return code === RpcCode.Ok ? data.subarray(0, output.length) : undefined;
    }

    /** Worker受付だけを通知する。小さい要求の結果待ちは延長しない。 */
    private remoteAcknowledge(context: RpcContext): RpcCode {
        if (!this.runs.has(context.run) || !this.transport?.isCurrent(context)) {
            return RpcCode.Unavailable;
        }
        const bytes = this.remoteFrame({ kind: messages.ProtocolRequestKind.Acknowledge,
            data: { acknowledge: { sequence: 0, nonce: context.run, id: context.id } },
            body: { data: undefined, length: 0 } }, false);
        return bytes ? this.remoteCall(bytes, context.run, () => {
        }) : RpcCode.InvalidArgument;
    }

    /** 結果本体を所有し、共通送信器へ接続する。VMやWorkerの値はここに保持しない。 */
    private remoteReply(context: RpcContext, result: RpcReply): RpcCode {
        if (!this.runs.has(context.run) || !this.transport?.isCurrent(context)) {
            return RpcCode.Unavailable;
        }
        if (!validView(result.payload) || result.payload.length > rpcLimits.remoteBodyBytes) {
            return RpcCode.InvalidArgument;
        }
        if (this.remoteOutputs.length >= rpcLimits.remoteRequests) {
            return RpcCode.Busy;
        }
        const sender = new ByteSender();
        this.remoteOutputs.push({ context, payload: { ...result.payload }, code: result.code, sender,
            phase: "begin", waiting: false });
        result.payload.data = undefined;
        result.payload.length = 0;
        return RpcCode.Ok;
    }

    /** Eventと選択後のDataを受ける。IDと実行を所有し、同じRead値を再実行しない。 */
    private receiveRemote(frame: InputFrame): boolean {
        if (frame.channel === Channel.RemoteData) {
            const input = this.remoteInput;
            if (!input || input.phase !== "data" || !sameSession(input.context, frame.session) || frame.payload.length !== input.length) {
                return true;
            }
            if (input.receiver.append(input.receiver.received, frame.payload, this.now) !== RpcCode.Ok) {
                return true;
            }
            this.transport!.watch(Channel.RemoteData, false, frame.session);
            if (input.receiver.received === input.total) {
                input.receiver.commit();
                input.phase = "dispatch";
            }
            else {
                input.phase = "select";
            }
            return true;
        }
        if (frame.channel !== Channel.RemoteEvent) {
            return false;
        }
        if (frame.payload.data?.[messages.RemoteEvent4Layout.kind] !== RemoteKind.Request) {
            return false;
        }
        const notification = {} as messages.ProtocolNotification;
        if (Protocol.decodeNotification(frame.channel, frame.payload, notification) !== RpcCode.Ok) {
            return true;
        }
        const event = notification.data.remote!;
        if (!this.runs.has(event.nonce) || this.remoteInput ||
            event.id <= (this.remoteSeen.get(event.nonce) ?? 0)) {
            return true;
        }
        const context: RpcContext = { ...frame.session, run: event.nonce, id: event.id, channel: frame.channel,
            method: { service: 0, object: event.object, method: event.method, expectsResult: (event.flags & 1) !== 0,
                argumentCount: event.argc } };
        const receiver = new ByteReceiver();
        if (receiver.begin(event.total, rpcLimits.remoteBodyBytes, this.now) !== RpcCode.Ok) {
            return true;
        }
        this.remoteInput = { context, receiver, total: event.total, length: 0, phase: event.total === 0 ? "dispatch" : "select" };
        if (event.total === 0) {
            receiver.commit();
        }
        return true;
    }

    /** 共通転送の段階だけを進め、各段階のACKは通常要求と同じ経路で待つ。 */
    private tickRemote(): void {
        const input = this.remoteInput;
        if (input) {
            if (input.phase !== "ack" && input.receiver.expired(this.now)) {
                input.receiver.cancel();
                this.remoteInput = undefined;
                this.remoteReply(input.context, { code: RpcCode.DeadlineExceeded, deviceCode: 0,
                    payload: { data: undefined, length: 0 } });
            }
            else if (input.phase === "dispatch") {
                const body: RpcOwnedBytes = { data: undefined, length: 0 };
                input.receiver.release(body);
                this.remoteInput = undefined;
                this.remoteSeen.set(input.context.run, input.context.id);
                const code = this.bindings!.dispatch(this, input.context, body);
                if (code !== RpcCode.Ok) {
                    this.remoteReply(input.context, { code, deviceCode: 0, payload: { data: undefined, length: 0 } });
                }
            }
            else if (input.phase === "select") {
                input.length = Math.min(this.transport!.maxPayload(Channel.RemoteData, input.context), input.total - input.receiver.received);
                const bytes = this.remoteFrame({ kind: messages.ProtocolRequestKind.RemoteSelect,
                    data: { remoteSelect: { sequence: 0, nonce: input.context.run, id: input.context.id,
                        offset: input.receiver.received, length: input.length } }, body: { data: undefined, length: 0 } }, false);
                if (bytes) {
                    const code = this.remoteCall(bytes, input.context.run, result => {
                        if (this.remoteInput !== input) {
                            return;
                        }
                        if (result.code === RpcCode.Ok) {
                            input.phase = "data";
                            this.transport!.watch(Channel.RemoteData, true, input.context);
                        }
                        else {
                            input.receiver.cancel();
                            this.remoteInput = undefined;
                        }
                    }, input.receiver);
                    if (code === RpcCode.Ok) {
                        input.phase = "ack";
                    }
                }
            }
        }
        const output = this.remoteOutputs[0];
        if (!output || output.waiting) {
            return;
        }
        if (!output.sender.active) {
            output.sender.begin(output.payload, rpcLimits.remoteBodyBytes, this.now);
        }
        if (output.sender.expired(this.now)) {
            this.remoteOutputs.shift();
            return;
        }
        const header = { sequence: 0, nonce: output.context.run, id: output.context.id };
        const body: RpcByteView = { data: undefined, length: 0 };
        let packet: messages.ProtocolTransfer;
        let sent = output.sender.confirmed;
        if (output.phase === "begin") {
            packet = { kind: messages.ProtocolTransferKind.ResultBegin, data: { resultBegin: { ...header, code: output.code } },
                body, position: output.sender.total };
        }
        else if (output.phase === "data" && output.sender.confirmed < output.sender.total) {
            const maximum = this.transport!.maxPayload(Channel.RemoteControl, output.context) - messages.RemoteReplyData4Layout.ByteLength;
            const length = Math.min(maximum, output.sender.total - output.sender.confirmed);
            output.sender.select(output.sender.confirmed, length, body);
            sent += length;
            packet = { kind: messages.ProtocolTransferKind.ResultData, data: { resultData: header }, body, position: output.sender.confirmed };
        }
        else {
            output.phase = "commit";
            packet = { kind: messages.ProtocolTransferKind.ResultCommit, data: { resultCommit: header }, body, position: 0 };
        }
        const bytes = this.remoteFrame(packet, true);
        if (!bytes) {
            this.remoteOutputs.shift();
            return;
        }
        const code = this.remoteCall(bytes, output.context.run, result => {
            output.waiting = false;
            if (result.code !== RpcCode.Ok || output.phase === "commit") {
                if (result.code === RpcCode.Ok) {
                    output.sender.finish();
                }
                this.remoteOutputs = this.remoteOutputs.filter(value => value !== output);
            }
            else {
                output.sender.progress(sent, this.now);
                output.phase = "data";
            }
        }, output.sender);
        output.waiting = code === RpcCode.Ok;
    }
}

/** 経路と世代の両方を照合する。 */
function sameSession(first: ControlSession, second: ControlSession): boolean {
    return first.source === second.source && first.generation === second.generation;
}
