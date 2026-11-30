/**
 * デバッグの機能状態とSnapshotの意味を扱う。
 * Rpcが要求番号・ACK照合・分割転送・選択Read・期限を所有し、transportがNotify/Readを進める。
 * 本ファイルはコード世代・停止IDと画面表示を照合する。ESP32側の機能はDebugServiceへ接続する。
 */
import { ControlConnection, view } from "./control-connection";
import { ProtocolChannelId as Channel } from "../protocol/protocol-constants.generated";
import * as codec from "../protocol/protocol-codec.generated";
import { rpcMethods } from "./device-rpc.generated";
import { DebugBeginLayout } from "../protocol/protocol-messages.generated";
import * as wire from "./device-wire.generated";
import { type BytecodeReceipt } from "./bytecode-transfer";

/**
 * デバッグ通信の版・上限・結果名と状態番号を共有する定義。
 */
export const debugProtocol = {
    version: wire.wireDefaults.DebugHeader.version, eventVersion: wire.wireDefaults.DebugEvent.version,
    snapshotVersion: wire.wireDefaults.SnapshotHeader.version, maxBreakpoints: wire.wireLimits.ProgramBundle.breakpoints,
    maxSnapshotLength: wire.wireLimits.SnapshotTransfer.maxBytes, paused: 5,
    errors: wire.wireMessages.DebugCode
} as const;

/**
 * 一時停止からの継続実行・Step Over・Step In・Step Outの操作名。
 */
export type DebugAction = "continue" | "over" | "in" | "out";
/**
 * 再開・3種のステップ操作をControlの操作番号10〜13へ対応付ける表。
 */
const debugActions: Record<DebugAction, number> = { continue: wire.wireValues.DebugOperation.Continue, over: wire.wireValues.DebugOperation.Over, in: wire.wireValues.DebugOperation.In, out: wire.wireValues.DebugOperation.Out };

/**
 * 検証済みのVM状態イベント。停止時のSnapshot情報と非停止時の進捗を区別する。
 */
export interface DebugEvent {
    /**
     * 機器またはVMが報告した状態番号・状態値。
     */
    state: number;
    /**
     * 専用の受付結果または停止データ取得の結果コード。
     */
    code: number;
    /**
     * ESP32稼働中に再利用しない停止ID。同じ停止の要求とデータを照合する。
     */
    stopId: number;
    /**
     * ESP32が確定したプログラムを識別する世代番号。
     */
    revision: number;
    /**
     * 保持コードまたは停止データ全体のバイト数。
     */
    byteLength: number;
    /**
     * 非Paused時に受け取る実行命令数。native呼出しの再試行も含む。
     */
    instructions?: number;
    /**
     * 命令列先頭を0とする、VMの現在の命令位置。
     */
    pc?: number;
    /**
     * Error状態のVM実行エラー番号。取得側の結果コードとは区別する。
     */
    vmError?: number;
    /**
     * Error状態で失敗した命令の位置。
     */
    errorPc?: number;
}

/** 数値は復号済み、文字列はID、Objectは不透明ハンドル。管理値も通常の変数表示とは区別する。 */
export interface DebugValue {
    /**
     * 停止スロットの値種別。管理値・String ID・機器ハンドルを区別する。
     */
    tag: number;
    /**
     * tag=7の機器またはtag=8のGC本体の型ID。それ以外では0。
     */
    classId: number;
    /**
     * 復号済み数値、文字列ID、機器ハンドル。未初期化はundefined、Noneはnull、GC参照は0。
     */
    value: number | null | undefined;
}

/**
 * 同一停止に属するPC・フレーム・全値スロットと文字列本体。
 */
export interface DebugSnapshot {
    /**
     * ESP32稼働中に再利用しない停止ID。同じ停止の要求とデータを照合する。
     */
    stopId: number;
    /**
     * ESP32が確定したプログラムを識別する世代番号。
     */
    revision: number;
    /**
     * 停止理由。1は行ブレークポイント、2はステップ。
     */
    reason: 1 | 2;
    /**
     * 命令列先頭を0とする、VMの現在の命令位置。
     */
    pc: number;
    /**
     * 停止時のフレーム先頭を指す値スタックの添字。
     */
    bp: number;
    /**
     * 停止時の値スタック使用末尾の直後。
     */
    sp: number;
    /**
     * 停止時の大域スロットを宣言配置の順で保持した値列。
     */
    globals: readonly DebugValue[];
    /**
     * 停止時の使用スタック全体。管理値と一時値も含む。
     */
    stack: readonly DebugValue[];
    /**
     * 停止スロットから参照されるString IDと検証済みUTF-8文字列の対応。
     */
    strings: ReadonlyMap<number, string>;
}

/**
 * Event version=3の長さ・状態別フィールドを検証し、非Pausedの進捗をSnapshotと区別する。
 *
 * Eventは20バイト: version:u8@0=3、state:u8@1、code:u8@2、VM error:u8@3、stopId/errorPc:u32@4、
 * revision:u32@8、Snapshot長:u32@12、非PausedのPC:u32@16（Pausedは0）。stateは既存0〜4、Paused=5。
 * Paused到達時に自動取得する。Notify欠落は1秒ごとのEvent Readで回復する。
 * 購読には停止値の全受信前にPausedのEventを渡し、PythonBlockが最大化と取得中の表示を行う。
 * Halted/Stopped/ErrorもEventとして渡す。Start/Stop時は前回のEvent比較をリセットする。
 * Pausedでは@3=0、@4=stopId、@12=Snapshot長、@16=0として扱う。
 * 非Pausedでは@12=実行命令数（native再試行を含む）、@16=現在PC。Errorだけ@3=VMエラー番号、@4=失敗PC。
 * 非Error・非Pausedの@3/@4は0。SnapshotのcodeとVMエラー番号は別の名前空間。
 * VMエラーは0～23。20=配列添字・uint8範囲、21=shape・サイズ、22=未対応の配列オプション、23=Noneへのアクセス。
 * RunningのPC・命令数は最大1秒に1回、状態・世代変更は即時公開する。実行中のSnapshot取得は行わない。
 * PythonBlockが実行状態とPC・命令数を表示し、DeviceConnectionが[Python VM]へ同じ情報を出力する。
 * Eventはversion=3、Control/Resultはversion=2だけを受理する。旧版へのフォールバックはしない。
 * stopIdはデバイス稼働中に再利用しない。開始成功Resultを実行状態・進捗として扱わない。
 * Snapshot上限は256KiB。CRCと自動再送は使わず、停止ID・世代・全長を照合する。
 * @param view Event全20バイト。同一接続のReadから取得する。
 * @returns 検証済みの実行状態または停止通知。
 * @throws {Error} 版・値・予約領域・停止情報の範囲が不正な場合。
 */
function parseEvent(view: DataView): DebugEvent {
    const packet = wire.readDebugEvent(view);
    if (view.byteLength !== wire.wireLayouts.DebugEvent.byteLength || packet.version !== debugProtocol.eventVersion || packet.state > 5 || packet.code > wire.wireValues.DebugCode.Timeout) {
        throw new Error("デバッグ停止通知の形式が不正です。");
    }
    const state = packet.state;
    const paused = state === 5;
    const progress = !paused;
    const vmError = packet.error;
    if ((!progress && vmError !== 0) || (progress && (vmError > 23 || state !== 4 && vmError !== 0))
        || (progress && state !== 4 && packet.stopId !== 0)) {
        throw new Error("デバッグ通知のVMエラー情報が不正です。");
    }
    const event: DebugEvent = {
        state, code: packet.code, revision: packet.revision,
        stopId: progress ? 0 : packet.stopId,
        byteLength: progress ? 0 : packet.size,
        instructions: progress ? packet.size : undefined,
        pc: progress ? packet.pc : undefined,
        vmError: progress ? vmError : undefined,
        errorPc: progress && state === 4 ? packet.stopId : undefined,
    };
    if (paused && event.code === 0 && (event.stopId === 0 || event.revision === 0
        || event.byteLength < 28 || event.byteLength > debugProtocol.maxSnapshotLength)) {
        throw new Error("デバッグ停止通知の範囲が不正です。");
    }
    return event;
}

/**
 * Snapshot version=6の値スロットと直接参照する文字列だけを復号する。
 * ヘッダー24バイトはversion:u8@0=6、reason:u8@1、slotBytes:u16@2=8、
 * PC:u32@4、BP:u32@8、SP:u32@12、大域数:u32@16、スタック数:u32@20(=SP)。reasonは1=行停止、2=ステップ。
 * 続いて大域・スタックの8バイトValue、文字列数:u32、各ID:u32・長さ:u32・UTF-8を置く。
 * Valueはtag:u8@0、予約0:u8@1、classId:u16@2、payload:u32@4。tagは0=未初期化、1=int32、
 * 2=float32、3=None、4=ReturnPc、5=SavedBp、6=String ID、7=機器ハンドル、8=GC参照。
 * classIdはtag7/8だけ非0。tag0/3のpayloadは0。大域に管理値を含めず、浮動小数は有限値だけを許す。
 * 直接参照する定数・動的文字列の各IDを1回だけ送り、欠落・重複・未参照ID・不正UTF-8は拒否する。
 * tag=8はGC本体への不透明な参照でclassIdだけを送り、payload=0。本体ID・フィールド・配列要素は送らない。
 * 既存の数値・文字列・フレーム表示は維持し、GC用のデバッグデータを保持しない。
 * BPチェーンと同一ビルドのCALL・関数範囲からフレームを復元する。最小長28バイト、上限256KiB。
 * @param bytes 検証済みEventの全長で確保し、共通受信で全件取得した領域。外枠の長さは再検査しない。
 * @param event 停止ID・世代・長さを照合する停止通知。
 * @returns 検証済みの値スロットと文字列。
 * @throws {Error} 版・タグ・型・範囲が不正な場合。
 */
function decodeSnapshot(bytes: Uint8Array, event: DebugEvent): DebugSnapshot {
    const headerLength = wire.wireLayouts.SnapshotHeader.byteLength;
    const slotLength = wire.wireLayouts.SnapshotValue.byteLength;
    const stringHeaderLength = wire.wireLayouts.StringHeader.byteLength;
    const countLength = wire.wireLayouts.Word32.byteLength;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const header = wire.readSnapshotHeader(view);
    const pc = header.pc;
    const bp = header.bp;
    const sp = header.sp;
    const globals = header.globals;
    const stack = header.stack;
    const valuesEnd = headerLength + slotLength * (globals + stack);
    const reason = header.reason;
    if (header.version !== debugProtocol.snapshotVersion || (reason !== 1 && reason !== 2) || header.slotBytes !== slotLength
        || pc > 65535 || globals > 1024 || sp > 1024 || stack !== sp || bp > sp
        || bytes.length < valuesEnd + countLength) {
        throw new Error("デバッグ停止データのヘッダーが不正です。");
    }
    /**
     * 値スロットの8バイトを検証する。
     * @param offset レコード先頭。
     * @param management スタック管理値を許可するか。
     * @returns 検証済みの値。
     * @throws {Error} タグ・予約値・型ID・数値が不正な場合。
     */
    const readValue = (offset: number, management: boolean): DebugValue => {
        const record = wire.readSnapshotValue(view, offset);
        const tag = record.tag;
        const classId = record.classId;
        const payload = record.payload;
        if (tag > 8 || record.reserved !== 0 || (tag === 7 || tag === 8 ? classId === 0 : classId !== 0)
            || tag === 8 && payload !== 0
            || (tag === 0 || tag === 3) && payload !== 0 || !management && (tag === 4 || tag === 5)
            || tag === 4 && payload > 65535 || tag === 5 && payload > sp) {
            throw new Error("デバッグ停止データの値が不正です。");
        }
        const value = tag === 0 ? undefined : tag === 3 ? null : tag === 1 ? wire.wireInt32(record.payload)
            : tag === 2 ? wire.wireFloat32(record.payload) : payload;
        if (typeof value === "number" && !Number.isFinite(value)) {
            throw new Error("デバッグ停止データの数値が不正です。");
        }
        return { tag, classId, value };
    };
    const values: DebugValue[] = [];
    for (let index = 0; index < globals + stack; index++) {
        values.push(readValue(headerLength + index * slotLength, index >= globals));
    }
    const strings = new Map<number, string>();
    const count = wire.readWord32(view, valuesEnd).value;
    if (count > Math.floor((bytes.length - valuesEnd - countLength) / stringHeaderLength)) {
        throw new Error("停止データの文字列数が不正です。");
    }
    let offset = valuesEnd + countLength;
    const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    for (let index = 0; index < count; index++) {
        if (offset + stringHeaderLength > bytes.length) {
            throw new Error("停止データの文字列IDが不正です。");
        }
        const record = wire.readStringHeader(view, offset);
        const id = record.id;
        if (strings.has(id)) {
            throw new Error("停止データの文字列IDが重複しています。");
        }
        const length = record.length;
        offset += stringHeaderLength;
        if (length > bytes.length - offset) {
            throw new Error("停止データの文字列長が不正です。");
        }
        strings.set(id, decoder.decode(bytes.subarray(offset, offset + length)));
        offset += length;
    }
    const ids = new Set(values.filter(value => value.tag === 6).map(value => Number(value.value)));
    if (strings.size !== ids.size || [...ids].some(id => !strings.has(id))) {
        throw new Error("停止データの文字列が一致しません。");
    }
    if (offset !== bytes.length) {
        throw new Error("停止データの末尾に余分なデータがあります。");
    }

    return { stopId: event.stopId, revision: event.revision, reason, pc, bp, sp,
        globals: values.slice(0, globals), stack: values.slice(globals), strings };
}

/** 接続単位の通信。GATTオブジェクト・Snapshotは保存せず、dispose()後の結果は破棄する。 */
export class PythonDebugTransport {
    /**
     * ESP32が確定したプログラムを識別する世代番号。
     */
    private revision = 0;
    /**
     * 切断・破棄後の要求や結果反映を拒否する状態。
     */
    private disposed = false;
    /**
     * 停止情報を失効させる受信世代。古いReadや取得中の結果を破棄する。
     */
    private epoch = 0;
    /**
     * 最後に受理した検証済みのVM状態イベント。
     */
    private event?: DebugEvent;
    /**
     * 現在全チャンクを取得している停止ID。
     */
    private downloading?: number;
    /**
     * 全件・構造を検証済みの停止ID。
     */
    private completed?: number;
    /**
     * 再開操作等で失効させ、遅延通知で再取得しない停止ID。
     */
    private ignored?: number;
    /**
     * BLE等のEvent変更通知の購読を解除する関数。
     */
    private releaseEvents?: () => void;
    /**
     * 再開・ステップ操作のACKを待っている状態。
     */
    private executing = false;
    /** 接続基盤と機能の世代検査・画面通知を稼働中借用する。 */
    constructor(private readonly connection: ControlConnection, private readonly current: () => void,
        private readonly publish: (snapshot?: DebugSnapshot, error?: Error, event?: DebugEvent) => void) {
    }

    /**
     * 取消・破棄と所有元の世代を照合し、無効なら通信を続行しない。
     *
     * @param signal 処理を取り消すシグナル。
     */
    private check(signal?: AbortSignal): void {
        signal?.throwIfAborted();
        this.current();
        if (this.disposed) {
            throw new DOMException("デバッグ通信を取り消しました。", "AbortError");
        }
    }
    /** 生成した要求を共通Rpcへ渡し、照合済みのACKを機能の値へ変換する。 */
    private async request(make: (id: number) => wire.DebugRequest, signal?: AbortSignal): Promise<wire.WireDebugResult> {
        this.check(signal);
        const packet = make(0);
        const reply = await this.connection.call(Channel.DebugControl, packet.bytes, signal, () => this.check(signal));
        this.check(signal);
        return wire.readDebugResult(reply);
    }
    /** PC列を一つの本体へ組み、共通uint8転送へ渡す。途中の一覧を実行へ使わない。 */
    private async sendPcList(pcs: readonly number[], points: boolean, signal?: AbortSignal): Promise<void> {
        const sorted = [...new Set(pcs)].sort((a, b) => a - b);
        const maximum = points ? wire.wireLimits.ProgramBundle.points : debugProtocol.maxBreakpoints;
        if (sorted.length > maximum || sorted.some(pc => !Number.isInteger(pc) || pc < 0 || pc > 65535)) {
            throw new RangeError("デバッグ用PC一覧が範囲外です。");
        }
        const headerLength = DebugBeginLayout.ByteLength;
        const bytes = new Uint8Array(headerLength + sorted.length * wire.wireLayouts.Pc.byteLength);
        codec.encodeDebugBegin({ op: points ? wire.wireValues.DebugOperation.PointsBegin : wire.wireValues.DebugOperation.Begin,
            request: 0, revision: this.revision, count: sorted.length }, { data: bytes, capacity: headerLength, length: 0 });
        const value = new DataView(bytes.buffer);
        sorted.forEach((pc, index) => wire.writePc(value, headerLength + index * wire.wireLayouts.Pc.byteLength, { value: pc }));
        const method = rpcMethods["debug.breakpoints"];
        await this.connection.request({ service: method.serviceId, method: method.methodId, object: 0, expectsResult: true },
            bytes, signal, 0, () => this.check(signal));
    }

    /** 元イメージと照合し、ブレークポイントと任意のステップ表を確定してから自動受信を開始する。 */
    async sendBreakpoints(receipt: BytecodeReceipt, pcs: readonly number[], signal?: AbortSignal,
        stepPcs?: readonly number[]): Promise<void> {
        const status = await this.request(wire.makeDebugQuery, signal);
        if (status.revision !== receipt.revision || status.extra !== receipt.byteLength) {
            throw new Error("保持中のバイトコードとデバッグ対象が一致しません。");
        }
        this.revision = status.revision;
        await this.sendPcList(pcs, false, signal);
        if (stepPcs !== undefined) {
            await this.sendPcList(stepPcs, true, signal);
        }
        await this.monitor(signal);
    }

    /** 一括転送Resultの世代を採用し、PC一覧を再送せず終了・停止・実行時エラーを監視する。 */
    async observeDeployment(receipt: BytecodeReceipt, signal?: AbortSignal): Promise<void> {
        this.check(signal);
        if (!receipt.revision) {
            throw new Error("一括転送のプログラム世代がありません。");
        }
        this.revision = receipt.revision;
        await this.monitor(signal);
    }
    /** 共通RpcのEvent購読を開始する。Notifyと定期Readはtransportへ任せる。 */
    private async monitor(signal?: AbortSignal): Promise<void> {
        this.check(signal);
        if (!this.releaseEvents) {
            this.releaseEvents = this.connection.subscribe(Channel.DebugEvent, bytes => {
                if (!this.disposed && !this.executing) {
                    try {
                        this.accept(parseEvent(view(bytes)));
                    }
                    catch (error) {
                        this.fail(error);
                    }
                }
            });
        }
    }

    /**
     * 全受信済みの現在停止だけを操作する。送信開始時に旧値を失効させ、ACK後も新しいEventを取得する。
     *
     * チャンクごとに共通待ち列を返し、長いSnapshotでPINGを塞がない。
     * Inは次の停止点または現在フレームの復帰直後、Overは同じフレームの次の停止点または復帰直後、
     * Outは現在フレームの復帰直後に止める。フレームIDと深さで再帰を区別し、閲覧中のフレームには依存しない。
     * 有効ブレークポイントを優先し、停止で保留ステップを完了とする。HALTは終了、ネイティブは内部へ入らず完了を待つ。
     */
    async execute(action: DebugAction, snapshot: DebugSnapshot, signal?: AbortSignal): Promise<void> {
        this.check(signal);
        if (this.executing || snapshot.revision !== this.revision || snapshot.stopId !== this.completed
            || snapshot.stopId !== this.event?.stopId || this.event.state !== 5 || this.event.code !== 0) {
            throw new Error("最新の停止データを取得してから操作してください。");
        }
        this.executing = true;
        this.invalidateSnapshot();
        try {
            await this.request(id => wire.makeDebugExecute(debugActions[action], id, snapshot.revision, snapshot.stopId),
                signal);
        }
        catch (error) {
            // ACKだけが失われた場合も、現在のEventから実際の停止・実行状態を復旧する。
            this.ignored = undefined;
            throw error;
        }
        finally {
            this.executing = false;
            this.event = undefined;
        }
    }

    /**
     * 有効な接続の取得エラーを通知し、次回の成功で停止値を再取得できるようにする。
     */
    private fail(error: unknown): void {
        if (!this.disposed && !(error instanceof DOMException && error.name === "AbortError")) {
            // 取得済み停止のEvent Read失敗でも、次回の成功時に全データを再取得して表示を復旧する。
            this.completed = undefined;
            this.publish(undefined, error instanceof Error ? error : new Error("デバッグ停止データを取得できませんでした。"), this.event);
        }
    }

    /**
     * Eventの状態・世代・停止IDから表示と停止値取得の開始・失効を決める。
     *
     * @param event ブラウザーまたは通信元のイベント。
     */
    private accept(event: DebugEvent): void {
        if (event.revision !== this.revision || event.state !== debugProtocol.paused) {
            const changed = this.event?.state !== event.state || this.event?.revision !== event.revision
                || this.event?.code !== event.code || this.event?.pc !== event.pc
                || this.event?.instructions !== event.instructions || this.event?.vmError !== event.vmError
                || this.event?.errorPc !== event.errorPc;
            if (this.event?.state === debugProtocol.paused) {
                this.invalidateSnapshot();
            }
            this.event = event;
            if (changed && event.revision === this.revision) {
                this.publish(undefined, undefined, event);
            }
            return;
        }
        this.event = event;
        if (event.code !== 0) {
            throw new Error(`停止データ取得: ${debugProtocol.errors[event.code]}`);
        }
        if (event.stopId === this.completed || event.stopId === this.downloading || event.stopId === this.ignored) {
            return;
        }
        const epoch = ++this.epoch;
        this.downloading = event.stopId;
        // 最大化と「取得中」の表示は全チャンク受信より先に通知する。部分的な値は公開しない。
        this.publish(undefined, undefined, event);
        void this.download(event, epoch).catch(error => {
            if (this.epoch === epoch) {
                this.fail(error);
            }
        }).finally(() => {
            if (this.epoch === epoch) {
                this.downloading = undefined;
            }
        });
    }
    /** 停止IDを含む生成要求を共通uint8受信へ渡し、完成後だけSnapshotを解釈する。 */
    private async download(event: DebugEvent, epoch: number): Promise<void> {
        const check = () => {
            this.check();
            if (epoch !== this.epoch) {
                throw new DOMException("停止データの取得を取り消しました。", "AbortError");
            }
        };
        const bytes = await this.connection.download(event.byteLength, debugProtocol.maxSnapshotLength,
            wire.wireLimits.SnapshotTransfer.chunkBytes, Channel.DebugControl, Channel.DebugData,
            offset => wire.makeDebugChunk(0, event.revision, event.stopId, offset).bytes, check);
        check();
        const snapshot = decodeSnapshot(bytes, event);
        this.completed = event.stopId;
        this.publish(snapshot, undefined, event);
    }

    /** Start/Stopで古い値を直ちに消し、同じ停止通知を再取得しない。 */
    invalidateSnapshot(): void {
        this.epoch++;
        this.ignored = this.event?.stopId ?? this.ignored;
        this.event = undefined;
        this.downloading = undefined;
        this.completed = undefined;
        this.publish();
    }

    /** 接続終了時に通知とポーリングを解除する。実行中の通信結果はcheck()で破棄する。 */
    dispose(): void {
        this.disposed = true;
        this.epoch++;
        this.releaseEvents?.();
        this.releaseEvents = undefined;
    }
}
