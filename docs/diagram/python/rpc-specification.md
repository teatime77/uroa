# BLE／Wi-Fi共通RPCの完成形仕様

作成日：2026-11-29（日本時間）。対象：uroaのブラウザとESP32のdiagram-control。

本書は、通信処理の共通化・自動生成と、PythonのRemote／Futureを含む**目標とする完成形の設計仕様**である。ここに記す新しい配置・クラス・メソッドは、処理本体まで実装済みという意味ではない。初版の作成時は文書だけを変更し、ソースの移動・削除・API変更は行わなかった。

その後、2026-11-29にuroaの`diagram/ts/rpc/`とESP32の`lib/rpc/include/`へ共通基盤の宣言を追加し、教材として両側を`Rpc`・`ByteSender`・`ByteReceiver`・`RpcDeadline`の4クラスへ揃えた。TypeScriptは`declare`、C++はヘッダーの宣言で、処理本体は未実装。既存の通信処理・生成器・アプリの接続は変更していない。以下の配置には今後移行する部分も含む。

続いてtransportとprotocolの公開宣言も対称にした。既存のESP32の`lib/protocol`は8ファイルの内容を変えず`lib/protocol-legacy`へ退避し、新しい`lib/protocol`と`lib/transport`を宣言用に作成した。旧生成器のC++出力先と現行アプリの依存先は退避先へ変更したが、旧codec・通信処理の本体は変更していない。新しい型付きmessageの本体・codec・I/O・RPC処理は未実装である。

作業順と進捗は[rpc-implementation-plan.md](rpc-implementation-plan.md)を参照する。本書は完成時の責任分担と公開APIを定め、既存計画の4-A／4-B、4-C、第5〜7段階の対象を含む。実装は、完成形の契約を確定し、`esp32/lib/rpc`と必要なtransport・生成処理・ブラウザ側共通処理を先に揃えてから、各機能を接続する。機能を順次追加する旧計画の順序を前提にせず、移行途中のアプリ全体のビルドエラーは許容する。実装後の詳細仕様は`.proto`とソースコメントへ反映する。現行のバイト配置・対応範囲を確認するときは、現行ソースのコメントを参照する。

## 1. 全体的な説明

### 1.1 目的と対象

サーボ、センサー、コード転送、デバッグ、PythonのBrowserメソッド呼出しで繰り返されている通信処理を、小さな共通RPC基盤と生成コードへ集約する。機能別の手書きコードには、機器操作やVM操作などの機能本体を残す。

gRPCのサービス定義・型付き呼出し・コード生成の考え方を参考にする。実際のgRPC、HTTP/2、Protocol Buffersのバイナリ互換は採用しない。既存機能のBLE／Wi-Fi形式、UUID、HTTP窓口、認証方式を引き継ぎ、新機能に必要な要求・結果・配列表現を生成元へ追加する。既存パケット全体を新しい共通ヘッダーで包み直すことはしない。

| 対象 | 完成形での扱い |
|---|---|
| サーボ・センサー | 型付き要求・登録・通知を生成し、RPC共通基盤を利用する。PWM生成・計測・補間は機器ライブラリーの仕事とする。 |
| プログラム転送 | 分割転送・受付結果は共通処理。バイトコードとPCの意味検証、保持、実行開始はProgramServiceの仕事とする。 |
| デバッグ | 要求・応答・Snapshot転送は共通処理。停止点・ステップ・停止時の値取得はDebugServiceとVMの仕事とする。 |
| Python Remote | ESP32のPythonから、ブラウザで公開したメソッドを呼ぶ。BLE／Wi-Fiで同じRemote／Futureの意味を提供する。 |
| Wi-Fi設定 | 共通APIと生成した要求・結果を使う。ペアリング、HMAC、NVS、接続管理は通信ライブラリーが担当する。 |
| カメラ | 呼出しAPIは共通化する。JPEGは既存HTTPの生データとして取得し、RPCの分割制御フレームへ入れない。 |
| 接続・画面・ローカル購読 | 共通APIから呼べるが、ローカル操作にはESP32宛ての架空のRPCを生成しない。 |

ブラウザのPythonからESP32のPythonメソッドを呼ぶ逆向きRPC、動的Remoteオブジェクト生成、object配列・循環オブジェクト、一般的なコルーチン、自動再接続後の実行再開は対象外とする。Plotly.js／Three.jsの接続はRPC完成後の別作業とする。

### 1.2 処理の流れ

```text
ブラウザのブロック／UI
    → .protoから生成した型付きサービスAPI
    → Rpc.request()／subscribe()
    → 共通の要求待ち・分割転送
    → BLE／Wi-Fi
    → ControlTransport
    → Rpcの受信受付・loop()での配送
    → 生成したサービス接続
    → DeviceService／ProgramService／DebugService／BrowserService
    → 機器ライブラリー／VM

応答・通知は、生成した符号化と共通配送を通って戻る。
```

Python Remoteの呼出しはESP32からブラウザへ進む。BrowserServiceがVMの呼出しを共通Rpcへ渡し、ブラウザのRemoteSessionがBrowserRemoteRuntimeへ配送する。結果が必要な要求は、同じ共通基盤でESP32へ結果を返す。

サーボ専用・センサー専用のパケット解析、応答待ち、再構築処理は手書きで残さない。サービスには型付き引数を受けてドライバーを呼ぶ処理が必要である。この機能との接続まで消えるという意味ではない。

### 1.3 自動生成と手書きの境界

| 区分 | 自動生成するもの | 手書きで保守するもの |
|---|---|---|
| データ | 型、操作番号、固定値、符号化・復号、長さ・整数幅等の形式検査 | VM値・機器値との意味上の変換、機器の動作範囲 |
| 呼出し | 要求作成、応答の対応条件、型付き結果、共通手順の呼出し | 共通の待ち列・期限・取消・接続失効 |
| 受信 | 操作の識別、引数復号、型付きハンドラー呼出し、応答作成 | 型付きハンドラーの機能本体 |
| 転送・通知 | BEGIN／DATA／COMMIT等への接続表、チャンクの型、通知の読書き | 分割送受信と通知配送の共通実装 |
| 経路 | GATT／HTTP／WebSocketの窓口と操作の対応 | 通信API、認証、接続管理、NVS、CORS |
| Python公開定義 | Python解析結果から公開表・代理API・native対応を作る | Python解析器、VM、GC、公開メソッド本体 |

固定サービスの正本は`diagram/rpc/*.proto`とする。利用者が追加するBrowserメソッドはPythonソースから生成し、メソッドごとの`.proto`追記やC++／TypeScriptの通信コード追加を必要としない。`.proto`は、そのメソッドを運ぶ共通の要求・結果・値の形式を定義する。

フィールド番号はバイト位置とは区別する。既存形式に必要な整数幅・配置・最大長・操作番号・単位変換・完了条件を宣言し、生成器が両側へ反映する。配置を宣言順から計算する形式でも、幅や可変長部分の規則は生成元で明確にする。

## 2. ESP32側のフォルダーとソースファイル

### 2.1 完成形の配置

```text
esp32/
├─ lib/
│  ├─ ble/          include/uroa_ble.h          src/uroa_ble.cpp
│  ├─ wifi/         include/uroa_wifi.h         src/uroa_wifi.cpp
│  ├─ transport/    include/uroa_transport.h    src/uroa_transport.cpp
│  ├─ protocol/     include/・src/に通信型と生成codec
│  ├─ protocol-legacy/ 旧Protocolと生成codecの保存先（移行完了まで利用）
│  ├─ rpc/          include/uroa_rpc.h          src/uroa_rpc.cpp
│  │                include/byte_sender.h      include/byte_receiver.h
│  │                include/rpc_types.h        include/rpc_deadline.h
│  ├─ services/     include/・src/にサービスと生成された接続
│  ├─ vm/           include/・src/にVM・heap・format・numpy_native
│  ├─ camera/       include/・src/にカメラ取得
│  ├─ servo/
│  ├─ imu/
│  ├─ ultrasonic/
│  ├─ display/
│  └─ plot/
└─ app/diagram-control/
   ├─ platformio.ini
   ├─ include/       config.h・device_name.h
   ├─ src/           main.cpp・device_name.cpp
   └─ browser/       host.cpp・build.py等のブラウザVMビルド入口
```

各ライブラリーは`library.json`、`README.md`、`include/`、`src/`を持つ。ヘッダーには宣言を置き、実装は`.cpp`へ置く。新しいライブラリーからアプリ側の`config.h`やクラスへ依存しない。ピン・認証設定・使用する機器は、アプリから初期化時に渡す。

依存方向は`app → services → rpc → transport → ble／wifi`とし、`services → vm／機器ライブラリー`を認める。`protocol`は共有の型・バイト変換層であり、上位層に依存しない。現在VMが利用するSnapshotのデータ表現もこの純粋な層を利用できる。`rpc`はVMや具体的な機器クラスを参照しない。

### 2.2 ファイルの担当

以下の「移行」は、混在した現行ファイルをそのまま改名する意味ではなく、責任ごとに分割して旧処理を削除する意味である。

| 完成形のファイル | 担当と現行からの移行 |
|---|---|
| `lib/ble/include/uroa_ble.h`・`src/uroa_ble.cpp` | GATT、ペアリング、Read／Write／Notify。機能別のVM・機器処理を持たない。 |
| `lib/wifi/include/uroa_wifi.h`・`src/uroa_wifi.cpp` | Wi-Fi、NVS、mDNS、認証、HTTP／WebSocket。カメラHTTP配信の入口もここに置く。 |
| `lib/transport/include/uroa_transport.h`・`src/uroa_transport.cpp` | 現行`control_transport.*`と`control_session.h`の接続識別を移す。機能専用publishメソッドを共通のchannel指定へ整理する。 |
| `lib/transport/include/transport_types.h` | 接続識別、準備済みdriver、I/O受付結果、受信・送信終了・接続変更の通知。 |
| `lib/protocol/include/uroa_protocol.h`・`src/uroa_protocol.cpp` | 両側で同じProtocolの宣言。要求・結果・通知・転送・値の変換、channel情報、優先STOP識別。現在の.cppはincludeのみ。 |
| `lib/protocol/include/protocol_types.h` | Code・byte列・メソッド参照、書込み先、channel情報と生成messageの前方宣言。RPC状態・接続状態には依存しない。 |
| `lib/protocol-legacy/include/uroa_rpc.generated.h`・`src/uroa_rpc.generated.cpp` | 退避した既存の固定サービス型・codec。現在の生成器とアプリは移行までこちらを使う。 |
| `lib/protocol-legacy/include/uroa_wire.generated.h`・`src/uroa_wire.generated.cpp` | 退避した既存の転送・登録・Snapshot等の生成物。新しいProtocolの実装済み部分とは扱わない。 |
| `lib/wifi/include/uroa_json.generated.h`・`src/uroa_json.generated.cpp` | Wi-FiのJSON形式・HTTP経路の対応。生成物。 |
| `lib/rpc/include/uroa_rpc.h`・`src/uroa_rpc.cpp` | 共通RPC本体。有限の受信待ち列、要求・結果の対応、期限・取消・通知配送。 |
| `lib/rpc/include/rpc_types.h` | 識別・受付結果・完了結果・バイト列の所有の宣言。Codeと上限は実装時に共通生成へ接続する。 |
| `lib/rpc/include/byte_sender.h` | 各端末から見たuint8列の送信器。既存本体を借用し、全体の再コピーを行わない。 |
| `lib/rpc/include/byte_receiver.h` | 各端末から見たuint8列の受信器。現行のWireUpload等の受信処理を、生成接続と共通のbegin・append・commitへ移す。 |
| `lib/rpc/include/rpc_deadline.h` | 両側で同じRpcDeadlineの宣言。共通期限の計測を他の型から分ける。 |
| `lib/services/include/uroa_services.h`・`src/uroa_services.cpp` | サービスの組立て、生成した接続の登録、周期処理。アプリへ公開する初期化入口。 |
| `lib/services/include/device_service.h`・`src/device_service.cpp` | DeviceService。機器登録、サーボ操作、共有センサーストリームと安全停止。現行mainの該当処理を移す。 |
| `lib/services/include/program_service.h`・`src/program_service.cpp` | ProgramService。コード・PC検証、プログラム所有、VM開始・停止。現行Receiverとmainの機能部分を移す。 |
| `lib/services/include/debug_service.h`・`src/debug_service.cpp` | DebugService。停止点、ステップ、Snapshot作成。現行Debuggerの機能部分を移す。 |
| `lib/services/include/browser_service.h`・`src/browser_service.cpp` | BrowserService。Python公開表とnativeの接続、VM値変換、Future反映。現行BytecodeRpcの機能部分を移す。 |
| `lib/services/include/control_rpc.generated.h`・`src/control_rpc.generated.cpp` | 型付きサービスへの振分けと返信。生成先をアプリから移す。具体的サービスを知る生成物なので`lib/rpc`には置かない。 |
| `lib/services/include/device_native.h`・`src/device_native.cpp`、`device_api.generated.*` | VMからローカル機器を使う接続。通信RPCとは別の役割であり、機能を維持して移す。設定は引数で渡す。 |
| `lib/vm/include/`・`src/` | `bytecode_vm.*`、`bytecode_heap.*`、`bytecode_format.*`、`numpy_native.*`。VM・GC・値表現。BLE／Wi-Fi／Rpcに依存しない。 |
| `lib/camera/include/uroa_camera.h`・`src/uroa_camera.cpp` | 現行cameraの画像取得・返却。HTTPの要求処理はWi-Fi側と分ける。 |
| `app/diagram-control/src/main.cpp` | オブジェクトの組立て、設定の受渡し、setup／loop。生バイト解析・ACK・転送待ち列・経路別処理を置かない。 |

`control_transport.*`、`wire_upload.*`、`bytecode_receiver.*`、`bytecode_debugger.*`、`bytecode_rpc.*`、`network.*`、`camera.*`と生成されたサービス接続は、置換後にアプリの`src/`・`include/`から削除する。`ControlRpcContext`の`allowVmStart`のような実行可否はProgramService側に置き、transportの接続識別へ混ぜない。

## 3. クラスとメソッド

以下は完成形の公開責任とAPI名を定めたもの。RPC共通基盤の4クラスは両側に同名・同じ役割の宣言を作成済みだが、処理本体・transportへの接続は未実装。機能サービス等は移行先の設計である。

| 共通クラス | uroaの宣言 | ESP32の宣言 |
|---|---|---|
| `ControlTransport` | `diagram/ts/transport/control-transport.ts` | `lib/transport/include/uroa_transport.h` |
| `Protocol` | `diagram/ts/protocol/protocol.ts` | `lib/protocol/include/uroa_protocol.h` |
| `Rpc` | `diagram/ts/rpc/rpc.ts` | `lib/rpc/include/uroa_rpc.h` |
| `ByteSender` | `diagram/ts/rpc/byte-sender.ts` | `lib/rpc/include/byte_sender.h` |
| `ByteReceiver` | `diagram/ts/rpc/byte-receiver.ts` | `lib/rpc/include/byte_receiver.h` |
| `RpcDeadline` | `diagram/ts/rpc/rpc-deadline.ts` | `lib/rpc/include/rpc_deadline.h` |

両側とも要求を登録してすぐ戻り、`tick()`で有限量を進め、`takeResult()`で完了を取り出す。Promiseと環境固有I/Oは共通RPCの外側へ分ける。C++の参照・所有移譲・破棄、関数ポインターのcontextとTypeScriptのクロージャーは言語上の差として残す。Sender／Receiverはブラウザ基準ではなく、各端末から見た送信／受信を表す。

### 3.1 通信と共通RPC

| クラス・型 | メソッド／状態 | 説明 |
|---|---|---|
| `uroa::BleTransport` | `begin(config, callbacks)`、`start()`、`stop()` | BLEの設定・広告・終了。受信は共通transportの受付へ渡す。実装済みクラスを整理して利用する。 |
| `uroa::WifiNetwork` | `begin(config, callbacks)`、`tick()`、`configure()` | Wi-Fiの開始・状態更新・認証済み設定。GATT／HTTP窓口の入出力はこの層で扱う。 |
| `ControlSession` | `source`、`generation` | 接続元と接続世代。接続の有効性はドライバーの状態から判定し、同じ状態の複製を増やさない。 |
| `ControlTransport` | `begin(config, callbacks)`、`tick(now)`、`stop()` | 準備済みdriverを共通の受信・送信終了・接続変更通知へ接続する。停止時はStopped通知まで参照を保持する。 |
| 同上 | `currentSession()`、`isCurrent(session)` | 現在の操作権と接続世代を判定する。Wi-Fi設定用の認証済みBLE窓口は、通常の操作権とは別の利用条件で扱う。 |
| 同上 | `canUse(channel, session)` | 窓口別の認証・操作権・世代を照合する。認証済みBLE設定と通常操作の利用条件を区別する。 |
| 同上 | `send(channel, bytes, session)` | 送信またはRead用公開を登録し、即時受付結果とI/O番号を返す。bytesはsent通知まで借用する。通知はローカルI/Oの終了で、相手のRPC受付・実行完了ではない。 |
| 同上 | `watch(channel, enabled, session)` | 受信を有効化・解除する。ブラウザ側のNotify／ReadとESP32側の受信窓口の違いを内部へ分ける。 |
| 同上 | `maxPayload(channel, session)` | MTUやHTTP側上限から、今回の送受信で使える長さを計算する。 |
| `Protocol` | `encodeRequest()`／`decodeRequest()`、`encodeResult()`／`decodeResult()` | 型付き要求・結果と既存フレームの変換。未作成の型付きmessage本体は.protoから生成する。 |
| 同上 | `encodeNotification()`／`decodeNotification()`、`encodeTransfer()`／`decodeTransfer()` | 通知・転送段階の変換。位置はバイト単位へ正規化し、既存の要素単位との変換も生成する。 |
| 同上 | `encodeValue()`／`decodeValue()`、`channelInfo()`、`priorityStop()` | Remote値の表現、静的な経路情報、優先STOPの最小識別。待ち列・期限・認証・機能本体は持たない。 |
| `Rpc`（両側共通） | `begin(transport, bindings)` | 共通transportと生成したサービス接続表を束縛する。具体的な機器・VMクラスは受け取らない。 |
| 同上 | `enqueue(channel, bytes, session)` | 通信コールバックから呼ぶ。必要な長さと容量を確認して所有領域へ一度コピーする。機能本体は実行しない。 |
| 同上 | `tick(now)` | ブラウザの定期処理またはESP32のloopで、受信・振分け・期限・配送を有限量だけ進める。 |
| 同上 | `request(method, payload, run)` | 各端末からの要求を一度登録し、即時受付結果と要求IDを返す。成功時だけpayloadの所有を移す。実行完了はまだ待たない。 |
| 同上 | `takeResult(completion)` | 完了した要求ID・実行識別・結果またはエラーを機能側へ渡す。Futureへの代入は行わない。 |
| 同上 | `acknowledge(context)`、`reply(context, result)` | 受付ACKと実行結果を別々に登録する。reply成功時は本体の所有を移し、大きい結果もByteSenderを使う。 |
| 同上 | `publish(channel, bytes, session)`、`subscribe(channel, listener)`、`unsubscribe(id)` | 短い通知の公開とローカルの受信通知先を管理する。機器STREAMの共有はservicesが担当する。 |
| 同上 | `cancel(run)`、`invalidate(session)` | 対象の未完了要求と部分転送を失効させ、保持を解放する。既に実行した副作用は巻き戻さない。 |
| `ByteSender` | `begin()`、`select()`、`progress()`、`finish()`、`expired()`、`cancel()` | 保有済みの本体を借用し、範囲を確認してチャンクを渡す。選択だけでは相手の受付完了とせず、無進捗期限も延長しない。 |
| `ByteReceiver` | `begin()`、`append()`、`commit()`、`release()`、`expired()`、`cancel()` | 最終領域への受信・位置確認・封印・所有移譲。操作番号やPC単位からバイト単位への変換は生成接続が担当する。 |
| `RpcDeadline` | `waitResult()`、`beginTransfer()`、`progress()`、`expired()`、`cancel()` | 共通の2種類の期限を計測する。型・経路ごとの期限を持たない。 |

channelはローカルの配送先識別であり、そのためだけに既存パケットへフィールドを追加しない。汎用的な探索・リフレクション・プラグイン登録・複数版の互換エンジンは作らず、生成した表と関数を直接呼ぶ。

### 3.2 機能サービス

| クラス | 主なメソッド | 説明 |
|---|---|---|
| `Services` | `begin(config)`、`tick(now)`、`stop()` | ドライバー・VM・サービスを組み立てる。mainはこの入口と必要な基板初期化を呼ぶ。 |
| `DeviceService` | `registerDevices(records)`、`info()`、`ping()` | 機器一覧を確定し、利用可能な機器と状態を取得する。一覧変更時は共有STREAMを停止する。 |
| 同上 | `arm(channel, mode)`、`move(channel, angle, duration)`、`speed(channel, percent)`、`disable(channel)` | 機器の存在・CH・動作範囲・モードを検査し、ドライバーを呼ぶ。 |
| 同上 | `stream(rate)`、`tick(now)`、`stop()` | 測定・サーボ補間・型付き通知・安全停止。明示STOPでも既存のセンサー通知を継続する契約を維持する。 |
| `ProgramService` | `install(deployment)` | 完全受信したコードとPCを意味検証し、正常なものだけ採用する。受信領域の所有を移し、コード全体の不要な再コピーを避ける。 |
| 同上 | `start(receipt)`、`stop()`、`tick(budget)` | 採用済みコードの開始・停止・VM実行。receiptの所有とrevisionを確認する。 |
| `DebugService` | `breakpoints(receipt, pcs, stepPcs)`、`observe(receipt)` | 採用済みコードの命令境界を検査し、停止点と監視対象を設定する。 |
| 同上 | `execute(stopId, action)` | continue／over／in／outをVMへ渡す。古い停止IDを拒否する。 |
| 同上 | `createSnapshot()`、`invalidateSnapshot()`、`tick()` | 停止時の値を作り、再開・コード置換で失効させる。分割送受信は共通RPCへ任せる。 |
| `BrowserService` | `configure(registry, run)`、`bindProgram(session)` | 同じ生成結果の公開表を、接続・実行と次のVM開始へ一度だけ結び付ける。 |
| 同上 | `invoke(nativeCall)` | nativeの対象を公開オブジェクト・メソッドへ変換する。通知はNone、結果付き要求はFutureを即時に返す。 |
| 同上 | `tick()`、`stop()` | Rpcの完了結果をVM値へ変換し、Futureへ反映する。終了時に登録と保持を解放する。 |
| `BytecodeVM` | `start()`、`tick()`、`stop()`とFuture操作 | VM実行と値・GCを所有する。通信要求の再送やBLE／Wi-Fi操作を行わない。 |

サービスの型付き要求・結果と接続部分は生成する。上表の機能処理は手書きとする。サーボ・IMU・超音波距離センサーごとの通信クラスは増やさず、機器の操作はDeviceServiceへまとめる。

### 3.3 ブラウザ側

| クラス・関数 | メソッド／役割 | 説明 |
|---|---|---|
| `Rpc`・`ByteSender`・`ByteReceiver`・`RpcDeadline` | 3.1と同じ公開メソッド | ブラウザだけのRpcClient／RpcServer／ControlConnectionへ分けず、両側で同じ共通基盤を使う。 |
| 生成した型付きサービスAPI | 操作ごとの呼出し・購読 | 操作名・引数・結果をRpcへ接続する。Promiseが必要な利用先ではtakeResultから完了を反映する。 |
| `DeviceConnection` | 接続・UI状態・ブロックとの接続 | 生成した型付きAPIを公開し、結果を画面へ反映する。パケット組立て・転送ループを持たない。 |
| `RemoteSession` | `start(build, ...)`、`stop()` | 現行RemoteBleSessionを経路非依存へ整理する。ブラウザVM、公開表、ESP32コード、登録、配送を一組として所有する。 |
| 同上 | 内部配送処理 | Worker受付後のACKとメソッド実行結果の返送を分ける。BLE／Wi-Fiで同じ実装を使う。 |
| `BrowserRemoteRuntime` | `start(build, ...)`、`call(object, method, args, accepted)`、`stop()` | Workerの準備、公開メソッド実行、結果・エラーの取得。トップレベル初期化終了後も公開受付を維持する。 |
| `analyzeRemoteSources()` | 公開署名抽出と独立した解析 | ブラウザとESP32の解析状態を分離し、公開署名だけをESP32へ渡す。 |
| `createRemoteProgramBuild()` | 一組の生成結果作成 | 両コード・公開表・native対応を同じ成果物として作る。動的指紋は作らない。 |

共通の`RpcCode`は取消・期限切れ・未接続・未対応・引数不正・混雑・機器側拒否・内部失敗を区別する。既存の機器側結果番号は必要に応じて保持する。ブラウザの例外への対応付けはservices側で行い、JavaScriptのPromiseとESP32 VMのFutureを同じオブジェクトとして扱わない。

## 4. 呼出しとデータの仕様

### 4.1 固定サービスと完了条件

| 公開API | 完了とする時点 |
|---|---|
| `connection.connect`／`disconnect`、`wifi.open`／`close` | ローカルの接続状態・画面状態が遷移した時点。ESP32で同名処理を実行する意味ではない。 |
| `device.register`、`device.info`、`device.ping` | 宣言した書込・機器受付結果まで。機器登録の確定保証が必要な利用箇所は、書込成功だけで代用しない。 |
| `servo.arm`／`move`／`speed`／`disable`／`stop` | 機器側の処理受付まで。moveの受付は実際の軸の到達を保証しない。 |
| `program.upload` | 全体検証・採用まで。開始指定がある場合は開始処理の成功まで。Pythonプログラム全体の終了ではない。 |
| `program.start`／`stop` | VM初期化の成功／停止処理まで。 |
| `debug.breakpoints`／`observe`／`execute` | 設定の検証・監視開始・再開操作の受付まで。次の停止は別の通知で受ける。 |
| `wifi.info`／`scan`／`configure`／`forget`／`connect` | 情報応答・検索完了・設定処理結果・削除結果・認証済み操作権の取得まで。 |
| `camera.capture` | JPEG取得まで。 |
| `device.state`／`debug.state`／`sensors.stream` | 継続購読。解除・切断・所有者の破棄で終了する。 |
| `remote.open`、`registry.configure`／`end` | 実行に束縛した窓口の取得・公開表の登録／解除まで。 |
| `request.read`／`acknowledge` | 未受付要求の取得／Workerへの受付確認まで。メソッド実行完了ではない。 |
| Remoteの結果返送（追加） | 要求IDに対応する値または失敗をESP32が採用できる状態まで。専用の手書き送受信方式は追加しない。 |

### 4.2 BrowserとFuture

利用者は`Remote`を継承した`Browser`クラスへ、対応する型と容量の範囲で自由にメソッドを追加できる。公開するインスタンスはモジュール直下で静的に作り、メソッドの引数・戻り値には型注釈を付ける。

```python
# ブラウザ側
class Browser(Remote):
    def show(self, value: int) -> None:
        print(value)

    async def calc(self, value: int) -> int:
        return value * 2

browser = Browser()
```

```python
# ESP32側
from remote import browser

browser.show(10)
result = browser.calc(21)
while not result.done:
    sleep(0.01)
if result.error == 0:
    print(result.value)
```

この例は完成形の例であり、現行第3段階でFutureを利用できるという意味ではない。

- 通常の`def ... -> None`は戻り値なしの通知とする。失敗はブラウザの実行エラーとして表示し、一組の実行を停止する。
- `async def`は、呼出し時に要求を一度発行してESP32へFutureを返す宣言とする。一般的なコルーチンやメソッド内の`await`は導入しない。
- Futureは読取専用の`done`・`error`・`value`を持つ。`done`は成功・失敗の両方でtrue、`error == 0`は成功、`value`は正常完了後だけ参照できる。
- `done`の反復読取りやVMのtickでは、同じ要求を再発行しない。複数の未完了Futureを許すが、ブラウザのメソッド実行は受付順の直列実行とする。
- 結果の値またはエラーを設定してから完了状態にする。要求管理は完了時に保持を解放し、利用者が保持するFutureの結果は引き続き読める。
- 停止中に届いた結果はRPC側で受信できる。VMがデバッガーでPaused中は値を変更せず、再開後のVM処理前に反映する。Stop・期限・切断による失敗も、VMへの反映はその所有タスクで行う。

型はint・float・str・Noneと、float32／uint8の数値ndarrayを対象とする。intは符号付き32ビット、floatは単精度32ビットとし、既存VMと揃える。完成形の初期対応は1次元配列とし、多次元配列は追加対象にしない。明示引数はselfを除いて最大32個、文字列は1個につきUTF-8で最大1,024バイトとする。引数をまとめた要求本体の8KiB上限も同時に満たす必要がある。これらの値と変換は生成元に置き、JavaScriptのnumberだから整数幅・精度が無制限であるとは扱わない。

配列はdtype・shape・要素データを渡し、受信側VMで独立した値を作る。呼出し後の元配列変更・GCで送信内容が変わらないようにする。文字列はUTF-8として扱い、ローカルのVMアドレス・機器ハンドルは送らない。

### 4.3 識別・寿命・検査

接続世代、実行世代、要求IDを組み合わせて古い要求・応答を排除する。既存のsequence、nonce、revision、stopIdは、それぞれの通信・実行・コード・停止の役割で利用する。同じ保証のための識別子を追加で重ねない。

公開表と両バイトコードは同じ生成結果から用意し、同じRemoteSessionが登録・転送・開始を所有する。Pythonソース変更時はその組を失効させ、新しく解析・生成する。利用者メソッドの動的な署名ハッシュ・指紋の送信はしない。通信の版、固定機器API／VMのABI、認証は別の目的で維持する。

| 状況 | 処理 |
|---|---|
| Stop・切断・経路変更・再実行 | 未完了要求・部分転送を失効させる。経路を切り替えて同じ要求を暗黙に再送しない。 |
| ソース編集・ブロック削除・Clear・図読込・ページ破棄 | 対応する実行と生成結果を無効にし、Worker・購読・保持領域を解放する。 |
| ESP32トップレベルの通常終了 | 受付済み要求と未完了結果が解決するまで必要な配送を続ける。新しいVM実行へは持ち越さない。 |
| ブラウザVMの実行エラー | 公開受付を停止し、未完了Futureへ失敗を届ける。 |
| 要求の再読出し | 同じ要求IDを再実行しない。保持中の受付状態で判定し、無制限の履歴は持たない。 |
| 結果期限切れ | Futureを失敗で完了する。後から届く結果は採用しない。 |

CRC・通信誤り対策の自動再送・複数の動的指紋は追加しない。長さ・容量・位置・添字・機器範囲・要求対応・認証・コード妥当性は、それを保証する入力境界で検査する。各層で同じ検査を繰り返さない。

共通API同時呼出し上限32、Python公開binding上限32、ESP32発要求待ち列8を、同じ上限と混同しない。完成形の未完了Future上限は8とする。

RPCの期限は、データ型ごとに増やさず、共通RPCの次の2種類へ統一する。BLE／Wi-Fi、整数・文字列・配列、コード・PC・登録・Snapshotに対して同じ共通処理を利用する。期限の種類と設定値を機能別・型別に複製しない。

| 共通の期限 | 目的と適用範囲 |
|---|---|
| 結果待ち | 要求に対する受付結果または処理結果を待つ。どこまでを完了とするかは各操作の契約に従う。Futureを返すメソッドではWorker受付ACKを実行完了とせず、戻り値または失敗を待つ。 |
| 転送無進捗 | 分割転送で受信・受付済みのデータ量が増えない状態を打ち切る。最初のデータを待つ期間も対象とし、以降は新しいデータの受信・受付が確定したときだけ進捗時刻を更新する。同じ位置の再読出しや応答の反復だけでは延長しない。 |

要求の配送待ちやフレーム単位の応答待ちは、結果待ちの共通処理を使い、独立した第3のRPC期限を設けない。受付ACKとメソッド完了を区別するための状態管理は維持する。認証・ペアリング・通信ライブラリー内部のI/O期限、機器の安全停止期限はそれぞれの責任で維持し、このRPCの2種類への統一と混同しない。

共通値は結果待ち10秒、転送無進捗5秒とする。起算・終了と転送中・待ち列中・デバッグ停止中の扱いは4.5で定める。現行の整数要求の配送期限5秒を独立した第3のRPC期限として残さない。これらは完成形の設計値であり、この文書更新では現行コードの期限を変更していない。

新規の文字列・配列は、引数または結果をまとめた1要求本体あたり最大8KiBを初期上限とする。dtype・shape・長さもこの容量へ含め、単一要素列だけで上限を使い切らない。大きな本体の転送は接続内で直列化し、8件分の最大領域をあらかじめ確保しない。領域不足は明示的な失敗とする。これらの新規上限はまだ生成元へ反映しておらず、実装時に容量確認と合わせて反映する。既存のコード・Snapshot転送へ8KiBを一律適用しない。

### 4.4 実行場所と所有権

BLE／Wi-Fiのコールバックでは、必要な認証・受付判定と有限の領域へのコピーだけを行う。VM、サービス、I2C機器の操作はloop側で行う。既存の超音波測定専用タスク等の責任は維持する。優先STOPは待ち列が満杯でも受付可能とし、機器を停止する処理は制御側で最優先に実行する。

transportは接続と入出力を担当し、同じ要求の待ち列を持たない。RPCは受信・未完了要求の所有者となる。通信ドライバーのRead用結果保持は、RPCの実行待ち列とは区別する。既存の専用受信領域を借用できる場合は共有し、コード全体やJPEGを層ごとにコピーしない。

プログラムの所有者はProgramServiceで、VMは実行中のコードを借用する。停止前に置換・解放しない。非同期配送へVM内部の借用ポインターを持ち越さず、転送用データまたはVMが管理するGC根として必要な寿命を保証する。

### 4.5 推奨方針の採用により確定した契約

2026-11-29、利用者の指示により、それまでの未確定事項は推奨した整理方針で確定する。以下は完成形の契約であり、現行実装や生成元への反映が完了した記録ではない。1次元配列、要求本体8KiB、未完了Future8件、ブラウザの直列実行、動的指紋・自動再送を追加しない方針も維持する。

#### 共通の期限

| 項目 | 確定内容 |
|---|---|
| 結果待ち | 共通10秒。短い単発要求はローカルの送信待ち列から取り出し送信を始めた時点から、契約上の最終結果までを待つ。分割要求は本体送信を終えてから結果待ちへ移る。 |
| 転送無進捗 | 共通5秒。分割送受信の開始時、以後は新しいデータの受信・受付が確定した時点から計測する。フレームACKを含め、転送が進まなければ打ち切る。 |
| 分割応答 | 正しい要求IDに対応する応答本体の転送が始まったら、結果待ちから転送無進捗へ移る。全体を受信・検証してからPromise／Futureを完了する。進行中の本体転送へ結果待ち10秒を重ねない。 |
| Worker受付ACK | Futureの実行結果ではないため、結果待ちを解除・再開始しない。メソッドの待ち列と実行時間も結果待ちに含める。 |
| ローカル送信待ち列 | 取り出し前は結果待ちを開始しない。先行する処理は共通の期限で終了できる構造とし、Stop・切断・取消は待ち列中にも適用する。 |
| デバッグ停止中 | 通信側の期限は実時間で進める。到着した結果・期限切れはRPC側で確定し、Paused中のVM値は変更せず再開後に反映する。 |

処理段階に応じて2種類の共通期限を利用し、受付・配送・計算・型・経路ごとに別の期限を追加しない。単発フレームの返答待ちも共通の結果待ちを使うが、分割転送の内部では転送無進捗にまとめる。共通値は生成元の1か所で管理する。

#### 値・要求・結果の通信表現

整数はint32、実数はfloat32、複数バイト値はlittle endian、文字列はUTF-8とする。明示引数は最大32個、文字列は最大1,024バイト、引数本体または戻り値本体はそれぞれ最大8KiBとする。値の表現は次の型付き共用形式を生成する。

| 値 | 通信上の内容 |
|---|---|
| None | Noneの型タグのみ |
| int | intの型タグと符号付き32ビット整数 |
| float | floatの型タグと32ビット実数 |
| str | strの型タグ、UTF-8のバイト長、文字列本体 |
| ndarray | 配列の型タグ、dtype（uint8／float32）、要素数、連続した要素データ。shapeは1次元の要素数から決め、同じ長さ情報を重複して送らない。空配列も扱う。 |

要求は実行世代・要求ID・公開オブジェクトID・メソッドID・引数列を持つ。結果は同じ実行世代・要求IDと、成功時の値または失敗コードを持つ。公開表には引数・戻り値の型と通知／Futureの区別を含め、Pythonの同じ解析結果から生成する。利用者のメソッドを固定の`.proto`へ手で追記しない。

新しいPython RPCの要求・結果・登録を通信version 4として両側へ同時に反映し、version 3以前への自動切替は設けない。バイトコード・Snapshot・通常指令の既存形式は、この変更だけを理由に版を変更しない。型タグ・dtype・追加操作の番号とバイト位置は`wire.proto`のenumとmessageから一度だけ定義・生成し、VM／Workerの内部表現へは生成した変換を通して接続する。

#### Futureの共通エラー番号

| 番号 | 共通分類 | 主な意味 |
|---:|---|---|
| 0 | Ok | 成功 |
| 1 | Cancelled | Stop・取消 |
| 2 | DeadlineExceeded | 結果待ちまたは転送無進捗の期限切れ |
| 3 | Unavailable | 切断・実行先が利用不能 |
| 4 | Unsupported | 未対応の操作・メソッド |
| 5 | InvalidArgument | 引数の型・長さ・範囲が不正 |
| 6 | Busy | 未完了数・待ち列・保持容量の上限 |
| 7 | Device | 機器側の拒否・ブラウザVMの実行失敗 |
| 8 | Internal | その他の内部失敗 |

JavaScriptのRpcErrorとブラウザVMの失敗は、この共通分類へ対応付ける。既存の機器側結果番号をそのままFutureへ流用せず、必要な詳細番号は別に保持する。分類と対応表は生成元に置き、機能・経路ごとの別表を作らない。

#### Python RPCのWi-Fi配送

既存のHMAC認証・操作権・HTTP／WebSocketの外側の形式を利用し、次の窓口を`transport.proto`から接続する。要求キューと結果管理はBLEと共用する。

| 窓口 | 用途 |
|---|---|
| `POST /rpc-control` | 登録・受付ACK・結果返送・共通転送操作。WebSocketでは既存の署名付き命令の`op=rpc-control`へ同じフレームを渡せる。 |
| `GET /rpc-result` | Control操作の受付結果を取得する。メソッド実行結果とは区別する。 |
| `GET /rpc-event` | 未受付要求の先頭情報を取得する。Worker受付ACKまで保持する。 |
| `GET /rpc-data` | 選択した要求本体のチャンクを取得する。共通の分割取得手順を利用する。 |

要求取得は既存の100ms間隔の共通Read配送を両経路で使い、要求を最新値だけの通知領域へ上書きしない。ブラウザで実行した結果は`rpc-control`の結果返送操作へ渡す。各窓口はフレームを運ぶだけとし、配列全体を一つのJSONへ変換しない。BLE側にも同じ論理channelを設け、窓口・UUID・操作の対応を生成する。

具体的なC++宣言、内部バッファー配置、生成関数名、宣言から決まる番号・配置は、この契約に従って実装側で決める。既存計画に残る「配列の多次元対応を含めるか」等の旧選択肢は、本書の完成形で定めた範囲を優先する。

### 4.6 バイトコードとSnapshotも共通のuint8列で転送する

バイトコード、Snapshot、Pythonのuint8配列のデータ部分には、共通RPCのバイト列送受信を使う。`.proto`では`bytes`として表し、TypeScriptでは`Uint8Array`、C++では`uint8_t`の領域と長さを渡す。バイトごとにuint32へ拡張したり、転送のためだけにPython ndarrayを確保したりしない。

| 対象 | 送信方向 | 共通転送へ渡すもの | 機能側に残す処理 |
|---|---|---|---|
| バイトコード | ブラウザ→ESP32 | 生成済みコードと既存の配置に従う転送本体のuint8列 | 命令・PC検証、プログラム保持、採用後のVM開始 |
| Snapshot | ESP32→ブラウザ | VMの停止値を通信形式へ直列化したuint8列 | 停止値の取得、Snapshot作成、復号後のデバッグ表示 |
| Pythonのuint8配列 | RPCの引数・戻り値 | dtype・要素数のメタデータとuint8列 | VM配列の独立した値としての確保・寿命管理 |

分割・受信位置・受付結果・中断・期限・領域へのコピーは同じ共通基盤で処理する。コードとSnapshotで既存のヘッダーや操作番号が異なる部分は、生成した接続表とcodecが吸収し、機能側に専用の転送ループを残さない。SnapshotのVM内部参照を生のメモリーとして送ることはせず、生成する形式への直列化を維持する。

Browserメソッド用の8KiBは共通転送基盤そのものの上限ではない。既存のコードイメージ最大128KiB、Snapshot全体最大256KiBを引き継ぎ、コード転送本体に付随するPC等の上限も既存の宣言に従う。上限は各messageの意味上の容量として生成元に置くが、転送手順や期限の実装は増やさない。保有済みの領域を利用し、共通化のための全体再コピーや一時領域を追加しない。

## 5. uroa側のソースファイルと生成元

| ファイル／配置 | 完成形での担当 |
|---|---|
| `diagram/rpc/device.proto` | 固定サービスの公開API、要求・結果、完了条件、機器単位の変換・接続。 |
| `diagram/rpc/wire.proto` | 既存フレーム、登録・要求・結果、転送・Snapshot、追加する値・配列の通信表現。 |
| `diagram/rpc/transport.proto` | BLE／Wi-Fi窓口・JSON・HTTP経路の対応。Python RPCを両経路へ接続する。 |
| `diagram/rpc/options.proto` | 生成に必要な属性。用途が重なる属性や機能別の実装文字列を増やさない。 |
| `diagram/rpc/generate.mjs`と6個の補助生成器 | 既存の生成入口を維持し、型・codec・クライアント・サーバー接続・経路表を出力する。 |
| `diagram/ts/protocol/protocol-types.ts`・`protocol.ts` | 共通Code・byte列・メソッド参照、書込み先・channel情報と対称なProtocolの宣言。 |
| 同`protocol-messages.generated.ts`（今後生成） | 要求・結果・通知・転送・値の型付きmessage本体。現在は未作成。C++側はProtocolRequest等を前方宣言している。 |
| `diagram/ts/transport/transport-types.ts`・`control-transport.ts` | 接続識別・I/O通知と対称なControlTransportの宣言。具体的なdriver型だけは環境ごとに異なる。 |
| `diagram/ts/rpc/rpc-types.ts` | 両側共通の識別・即時受付結果・完了結果・所有と生成接続の公開型。現在は宣言のみ。 |
| 同`rpc.ts` | Rpcの宣言。共通型はprotocolとtransportを参照する。処理本体とdriverへの接続は未実装。 |
| 同`byte-sender.ts`・`byte-receiver.ts` | 両端で同じuint8列送信器・受信器。現行の専用転送を生成接続と組み合わせて移す。 |
| 同`rpc-deadline.ts` | 共通期限の宣言。ESP32のrpc_deadline.hと同じ公開メソッドを持つ。 |
| `diagram/ts/ble-wifi/device-rpc.generated.ts` | 公開API型・操作表。生成物。 |
| 同`device-control.generated.ts` | 通常指令の型付き呼出し。生成範囲を残りの固定サービスへ展開する。 |
| 同`device-rpc-codec.generated.ts` | 固定長パケットのcodec。生成物。 |
| 同`device-wire.generated.ts` | 転送・登録・結果・Snapshot等のcodecと接続。生成物。 |
| 同`device-json.generated.ts` | Wi-FiのJSONと経路。生成物。 |
| 同`rpc-client.ts`・`device-rpc.ts` | 現行の呼出し・公開型の入口。生成した型付きサービスAPIと共通Rpcへ移行し、重複処理を削除する。 |
| 同`control-connection.ts`・`wire-transfer.ts` | 現行の接続・待ち・転送。機能別の共通処理をRpcとByteSender／ByteReceiverへ移し、I/Oをtransportへ分ける。 |
| 同`ble-control-transport.ts`・`robot-wifi.ts` | BLE／Wi-Fi固有の入出力と認証。 |
| 同`device-connection.ts`・`device-telemetry.ts` | 接続・UI・機器状態の所有と、型付き通知の適用。 |
| 同`bytecode-transfer.ts`・`debug-protocol.ts`・`rpc-protocol.ts` | Receipt／Snapshot等の所有と機能固有の仲介に縮小する。codec・待ち・転送の旧実装は削除する。不要なファイルは残さない。 |
| `diagram/ts/hardware/servo.ts`・`imu.ts`・`ultrasonic.ts` | ブロックのUI、設定、ポートへの反映。バイト位置を持たない。 |
| `diagram/ts/python/remote.ts` | Browser公開署名、独立した2ソース解析、公開表と両コードの生成。 |
| 同`remote-session.ts` | RemoteSession。実行の所有、要求配送、受付ACK、結果返送。 |
| 同`browser-runtime.ts`・`browser-vm-worker.ts`・`browser-abi.ts` | WorkerとVMの受付・実行・値変換・結果。 |
| 同`python-block.ts` | 編集・Start／Stop・状態表示。RPCの通信形式を直接扱わない。 |
| ESP32の`app/diagram-control/browser/host.cpp` | ブラウザ用C++ VMの呼出し入口。VM本体は`lib/vm`へ移した共通ソースをビルドする。 |

生成元はuroaの`diagram/rpc`に一組だけ置き、ESP32リポジトリーへ複製しない。生成物は手編集せず、生成先の移動と生成・照合コマンドの対象更新を同時に行う。新しい生成ファイルへの分割は、実装時に既存ファイルで表現しにくい場合だけ行う。

## 6. コメントと空行を除いたおおよその行数

### 6.1 数え方と現行実測

2026-11-29の共通基盤の宣言追加前の作業ツリーを対象に、`//`と`/* ... */`のコメントを除き、コードが残る物理行を数えた。以下は保存した基準値であり、今回追加・整理した宣言の現在行数を加算したものではない。文字列中のコメント記号は保持する。宣言、型、波括弧、プリプロセッサ行を含む。正規表現・テンプレート式・C++のraw文字列を完全に構文解析する測定ではないため概数として扱う。

ファイル別の対象一覧・行数・基点コミットは[rpc-specification-counts.json](rpc-specification-counts.json)に保存した。比較対象は従来計画と同じ手書き対象に、追加済みの共通転送3ファイルを含めたもの。削除済み`rpc-codec.ts`は0行とする。ヘッダーと実装の両方を数える。

| 区分 | ESP32 | uroa | 合計 |
|---|---:|---:|---:|
| 手書きの比較対象ファイル（現存38ファイル） | 3,720 | 3,190 | 6,910 |
| `.proto`定義4ファイル | 0 | 1,326 | 1,326 |
| 生成器7ファイル | 0 | 1,258 | 1,258 |
| **手書き保守対象の比較用総量** | **3,720** | **5,774** | **9,494** |
| 自動生成13ファイル（手書き総量の外） | 2,148 | 3,468 | 5,616 |

この6,910行は通信専用の行数ではない。たとえばmainの機器処理、ブロックのUI、接続管理、認証を含むファイル全体である。移動先の名前がRPCになっただけでは削減と数えない。

### 6.2 現行の内容と完成形の見積もり

完成形は未実装なので、以下の範囲は設計上の概算である。既存処理の削除と新しい共通基盤・Future／配列・Wi-Fi対応を含めた規模を示し、達成済み行数や削減保証とは扱わない。同じ機能のコードは移動後も同じ区分で追跡する。

| 側・区分 | 現行実測 | 完成形の概算 | 残すもの |
|---|---:|---:|---|
| ESP32：BLE・Wi-Fi | 1,405 | 1,250〜1,550 | 通信API、認証、NVS、接続管理 |
| ESP32：transport・接続識別 | 126 | 100〜160 | 経路・操作権・世代と共通送信口 |
| ESP32：protocolの手書き補助 | 75 | 40〜80 | 計測値変換等の小さい補助 |
| ESP32：共通RPC・転送 | 89 | 250〜400 | 現行WireUploadに要求・結果・配送を統合 |
| ESP32：機能サービス・mainの機能部分 | 1,886 | 500〜800 | 機器・コード検証・デバッグ・Browser接続。通信部分は生成・共通処理へ置換 |
| ESP32：設定・ネットワーク初期化・カメラ | 139 | 80〜140 | 構成と画像取得。配置変更だけで減るとは見込まない |
| **ESP32小計** | **3,720** | **2,220〜3,130** | |
| uroa：共通呼出し・接続・転送 | 697 | 500〜700 | 待ち列・期限・取消・分割手順 |
| uroa：BLE・Wi-Fiアダプター | 428 | 400〜550 | ブラウザ通信APIと認証 |
| uroa：コード・デバッグ・Python RPC等の仲介 | 569 | 250〜400 | Receipt／Snapshot等の所有。通信形式と手順は移す |
| uroa：DeviceConnection・機器ブロック・RemoteSession | 1,496 | 1,000〜1,350 | UI、ポート、共有購読、実行の所有 |
| **uroa実装小計** | **3,190** | **2,150〜3,000** | |
| 定義 | 1,326 | 1,000〜1,350 | 重複した対応属性を整理し、結果・配列を追加 |
| 生成器 | 1,258 | 1,000〜1,350 | 共通の型・生成規則。機能別の実装を生成器へ移植しない |
| **手書き保守対象の比較用総量** | **9,494** | **6,370〜8,830** | 生成コード・下記の周辺ファイルを含まない |

生成化1の歴史的な基準は8,191行である。完成形の概算上限はこれを超えるため、現時点で「基準未満になる」と確約できない。既存機能の移行・削減とFuture等の新機能追加を別々に記録し、同じ範囲の最終実測で達否を判断する。行数目標のために必要な検査を消したり、読みにくく圧縮したりしない。

### 6.3 周辺のVM・Python接続を含める場合

RPC共通基盤だけでなく、ブラウザVM・ESP32 VM・GC・機器native接続等も把握できるよう、周辺19ファイルを別枠で数えた。従来計画の「補助6ファイル」より対象を広げており、従来の3,066行と直接比較しない。

| 周辺ファイルの区分 | 現行実測 |
|---|---:|
| uroa：block・Remote解析・カメラ取得・Wi-Fi画面・ブラウザVM／Worker／ABI・PythonBlock（8ファイル） | 2,790 |
| ESP32：VM・heap・format・native接続・NumPy接続・ブラウザhost（11ファイル） | 3,065 |
| **周辺ファイル小計** | **5,855** |
| 比較用手書き総量9,494を含む、今回測定範囲の手書き総量 | **15,349** |

これらもファイル全体の値で、RPCだけの実装量ではない。VMの一般命令処理やPythonBlockの編集UIも含む。完成形ではFuture・値変換等の追加により周辺は約6,000〜6,600行、比較用総量と合わせて約12,370〜15,430行を想定する。生成コードは現在5,616行で、完成形は約6,000〜8,500行を概算する。生成コードを含む総行数の減少は完了条件にしない。

サーボ・IMU・超音波・Display等のドライバー本体、一般のlexer／parser／semantic／bytecode生成器全体、数値カーネル、外部ライブラリー、ビルド成果物、サンプル、文書はこの総量に含めていない。`device_api.generated.*`もローカルVM用の別生成物として今回のRPC生成13ファイルには含めない。これらのファイル内に必要となるRPC接続の変更も、実装時には変更量を別記する。

## 7. 完成の判定

1. 固定サービスについて、`.proto`から要求・応答・経路・クライアント・サーバー接続が生成され、共通ランタイムと型付き機能処理へ一続きにつながる。
2. Browserに公開メソッドを追加したとき、Pythonの解析・再生成で対応でき、メソッド専用の手書き通信コードを追加しない。
3. BLE／Wi-Fiで同じRemote／Future・値転送・終了の契約を提供する。
4. アプリの`src/`から通信形式、転送手順、配送待ち列、経路別処理を取り除き、移行済みの旧コードを削除する。
5. 共通基盤・定義・生成器を含む手書き総量と、周辺・生成物を分けて最終実測する。未削減部分と残す理由を説明できる。
6. 実装時に`.proto`と仕様コメントを更新し、生成物の一致、型、Web公開ビルド、現在のdefault_envsでのESP32ビルドを確認する。ブラウザ・BLE・Wi-Fi・実機動作は別の確認結果として記録する。

今回の文書作成では、リンク・対象ファイル・行数表・差分を確認する。自動テスト・模擬テスト・ビルド・実通信は実施しない。
