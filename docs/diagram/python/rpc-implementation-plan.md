# ESP32 VM → ブラウザVMのRPC：段階別実装計画

作成日：2026-11-27、更新日：2026-11-29（日本時間）。第0段階の方針はユーザー承認済み。第1段階の独立した解析・生成、第2段階のブラウザVM受付、第3段階のBLE整数通知と2ソースの開始UIを実装した。2026-11-28に追加した共通RPC APIへ、このPython RPCの呼出しも接続した。その後、既存形式の送受信コードを.protoから生成して手書きを減らす生成化計画を追加し、生成化1〜6ではcodec・通常指令の振分け等の整備と両側ビルドを完了した。ただし転送・デバッグ等の通信手順は個別実装が多く残り、生成器・定義を含む手書き総量の削減目標は未達である。今回の修正計画は、この改善を第4〜7段階へ統合する。第4段階は4-Aの転送方式の共通化と削減確認、4-Bの既存通信への展開、4-Cの整数Futureの順に進める。第4段階の4-Aは、冗長検査・再送削除、接続表生成、共通段階送受信と結果照合・返信・期限の生成接続を実装・静的確認・ビルドまで完了した。4-Bは機器登録・通知、Python RPC登録転送・Result／要求Eventの生成接続、動的指紋の削除とSnapshot共通受信まで進行中で、4-C以降は未着手。4-Aの完了を整数Futureの実装済みとして扱わない。Future更新・配列・Python RPCのWi-Fi配送は未対応で、ブラウザ・実通信・実機での動作確認は未実施。

対象はuroaと、別リポジトリーの`D:\usr\prj\esp32\app\diagram-control`。本書は作業順、変更候補、決定が必要な事項、完了条件を整理する。実装済み仕様の正本はソースの定義とコメントとし、共通APIは`.proto`、Python RPCの既存配送は`rpc-protocol.ts`等を参照する。各段階で実装と同時に正本を更新し、本書へパケットのバイト配置や命令の詳細仕様を追加・重複記載しない。

完成形の全体構成・クラスとメソッド・ソース配置・行数の概算は[BLE／Wi-Fi共通RPCの完成形仕様](rpc-specification.md)を参照する。新しい配置とAPIは移行先の設計であり、以下の実施記録にある現行配置や実装済み範囲とは区別する。

今後の実装順は、完成形の契約を確定し、`esp32/lib/rpc`と必要なtransport・生成器・ブラウザ側共通処理を先に揃えてから各機能を接続する。移行途中のアプリ全体のビルドエラーは許容する。下記の整数Future→配列→Wi-Fiという機能追加順より、この完成形の基盤を先に作る方針を優先する。実施済みの記録は当時の範囲として保持する。

完成形のRPC期限は、型・機能ごとに増やさず「結果待ち」と「転送無進捗」の2種類へ統一する。現行コードの機能別期限は移行時に共通処理へ置換する。2026-11-29、残る未確定事項は推奨方針の採用により[完成形仕様の4.5](rpc-specification.md#45-推奨方針の採用により確定した契約)で確定した。共通期限は結果待ち10秒・転送無進捗5秒、明示引数32個・UTF-8文字列1,024バイト、共通エラー番号・Python RPC version 4・既存認証を使うWi-Fi窓口を採用する。バイトコード・Snapshotも[共通uint8列転送](rpc-specification.md#46-バイトコードとsnapshotも共通のuint8列で転送する)へ接続し、専用の手書き転送ループを削除する。この追記は計画・仕様の変更であり、現行コードへの反映を実施した記録ではない。

2026-11-29、共通基盤の宣言を先行作成し、その後、教材として両側を左右対称な`Rpc`・`ByteSender`・`ByteReceiver`・`RpcDeadline`へ揃えた。uroaは`diagram/ts/rpc/`のrpc・byte-sender・byte-receiver・rpc-deadline・rpc-typesの5ファイル、ESP32は`lib/rpc/include/`の対応する5ヘッダーと、includeのみの`src/uroa_rpc.cpp`を置く。両側とも要求は即時受付、完了はtick／takeResultで扱い、Promiseは共通基盤の外側へ分ける。初回宣言のrpc-transfer.ts・wire_upload.h・wire_download.hは削除し、互換ラッパーは作らない。クラス・関数に処理本体はなく、既存の稼働コード・生成元・アプリの接続は変更していない。宣言追加を共通基盤の完成や通信動作確認済みとは扱わない。

続いてtransportとprotocolも左右対称な宣言を作成した。uroaは`diagram/ts/transport/`・`diagram/ts/protocol/`、ESP32は`lib/transport/`・`lib/protocol/`に置く。元のprotocolの8ファイルは内容を変えず`lib/protocol-legacy/`へ退避し、旧生成器のC++出力先と現行アプリの依存先だけを退避先へ変更した。Code・byte列・メソッド参照はprotocol、接続識別はtransportで一度だけ宣言し、RPCから参照する。型付きmessageの本体・codec・I/Oの実装と各機能への移行はまだ行っていない。

## 1. 今回の到達目標

ESP32上のPythonから、ブラウザVMにある`Remote`派生クラスのオブジェクトを呼び出す。結果が必要な呼出しは、その場で送信を開始してFutureを返し、ESP32の処理を続行する。結果の利用は`result.done`を確認してから行う。spawn、別スレッド、ESP32のタスク切替、awaitは今回導入しない。

ESP32用とブラウザ用のPythonソースは別に用意する。構文解析・意味解析・バイトコード生成も、それぞれ独立した入力・状態・結果で行う。パーサー・意味解析器・生成器の実装コードは共用し、実行先に応じた利用可能APIと検査を切り替える。構文木、変数・クラス表、スロット番号、ヒープ、大域値をVM間で共有しない。

ブラウザ側の解析からRemoteの公開名・メソッド名・引数型・戻り値型・非同期指定を抽出し、RPC登録情報を生成する。ESP32側の意味解析には、その登録情報を外部API定義として渡す。メソッド本体をESP32側で再解析したり、宣言を両ソースへ手作業で重複記述したりしない。現行では両成果物をRPC登録情報の指紋で照合するが、4-Bで同一生成結果と実行セッションの所有による対応へ置き換える。

以下はFutureまで完成した後に目指す2ソースの例。現在の第3段階は`def ... -> None`・整数引数0〜1個だけを開始でき、`async def`を含む公開定義は開始前に拒否する。現在使う整数通知の組は第3段階の操作例を参照する。

ブラウザ側のソース例：

```python
class Browser(Remote):
    def show(self, value: int) -> None:
        print(f"received: {value}")

    async def calc(self, value: int) -> int:
        return value * 2

browser = Browser()
```

ESP32側のソース例：

```python
from remote import browser

browser.show(10)
result = browser.calc(21)

while not result.done:
    # この間もESP32側の処理を進める。RPCの再送はしない。
    sleep(0.01)

if result.error == 0:
    print(f"result: {result.value}")
else:
    print(f"RPC error: {result.error}")
```

`from remote import browser`は生成したRPC登録情報から代理オブジェクトを参照する採用構文。ESP32でブラウザ側ソースをimport・実行する意味ではない。解析・公開定義・未実行成果物の入口は[remote.ts](../../../diagram/ts/python/remote.ts)を参照する。

この例の`async def`は、呼出し元がFutureを受け取るRemoteメソッドの宣言を目標とする。ブラウザでの処理開始と応答生成はRPCホストが管理する。一般的なコルーチン、メソッド内部のawait、JavaScript Promiseとの接続、CPU計算の並列化は別の機能として扱う。

RPC完了後の別作業とするもの：

- Plotly.jsによるプロット、更新、描画完了待ち。
- Three.jsによる3D表示、シーン・オブジェクト操作。
- それらのDOM操作・描画APIをPythonへ公開するホスト接続。

また、ブラウザ上のPythonからESP32上のPythonを呼ぶ逆向きRPC、動的なRemoteオブジェクトの生成・破棄、一般的なクラス継承、object配列・循環オブジェクトの転送、永続化、自動再接続による実行再開は今回の対象外とする。ブラウザのTypeScriptからサーボ等を操作する既存機器APIと、その共通RPC API化は、この逆向きPython RPCとは区別する。

### 共通RPC APIとの関係（2026-11-28）

機器制御・センサー購読・プログラム転送・デバッグ・Wi-Fi設定・カメラ取得の呼出しAPIを共通化した。Python RPCの公開定義抽出・VM実行・専用BLE配送は、この共通APIへ接続した既存実装として残る。

生成化1〜6により、TS／C++のcodec、通常指令のクライアント・サーバー振分け、機器レコード、Wi-Fi JSONと経路等は生成処理へ置換した。一方、コード転送・PC一覧・デバッグ・Python RPC登録の要求／応答照合、分割手順、受信状態管理は各ファイルに多く残っている。第4段階では、この通信手順を共通ランタイムと生成コードへ移し、対応する旧実装を削除してからFutureを追加する。

| 対象 | 現在の分担と参照先 |
|---|---|
| 共通の操作・型・配置・経路 | [device.proto](../../../diagram/rpc/device.proto)・[wire.proto](../../../diagram/rpc/wire.proto)・[transport.proto](../../../diagram/rpc/transport.proto)・[options.proto](../../../diagram/rpc/options.proto)を正本とし、[generate.mjs](../../../diagram/rpc/generate.mjs)と各生成器がTS／C++を出力する。要求／応答の対応と転送方式の宣言・実行手順の生成は、第4段階で拡張する。 |
| 呼出しAPIと既存通信への接続 | [rpc-client.ts](../../../diagram/ts/ble-wifi/rpc-client.ts)・[device-rpc.ts](../../../diagram/ts/ble-wifi/device-rpc.ts)・[device-connection.ts](../../../diagram/ts/ble-wifi/device-connection.ts)が担当する。既存のBLE／Wi-Fi形式と認証を維持する。 |
| Python公開定義とVMの呼出し | [remote.ts](../../../diagram/ts/python/remote.ts)がPythonソースから公開オブジェクト・署名・代理APIを生成する。これらの利用者定義を共通`.proto`へ手作業で重複記述しない。 |
| Python RPCの実行ごとの配送 | [remote-session.ts](../../../diagram/ts/python/remote-session.ts)が共通APIから専用窓口を取得し、[rpc-protocol.ts](../../../diagram/ts/ble-wifi/rpc-protocol.ts)の登録・要求読出し・Worker受付確認を利用する。実行可能な範囲は第3段階のまま。 |

共通APIが返すJavaScriptの`Promise`と、本計画で追加するESP32 VM上の`Future`は別の値・寿命を持つ。API統一だけではFutureの生成・完了反映・GC管理は実装されず、機器APIのWi-Fi対応もPython RPCの第6段階完了を意味しない。

共通APIのサービス／メソッド番号と、Pythonの公開オブジェクト／メソッド・動的nativeの番号は別の識別体系である。同様に、`.proto`から生成する指紋は生成物の整合用であり、Pythonの登録情報・合成APIの指紋と区別する。今回、共通定義の指紋を相手機器と交換する処理は追加しておらず、従来のPython RPCの指紋照合を削除・代替したものでもない。

共通API化のビルド結果と未確認範囲は[2026-11-28の検証記録](../../build-and-test.md)を参照する。本計画の第4〜7段階では、まず既存通信の実行手順を共通化・生成化し、その基盤を使ってFuture・値転送・VM寿命とPython RPCのWi-Fi配送を追加する。旧アダプターへ新しいラッパーを重ねる方式は採らない。

## 2. 計画開始時の出発点

以下は第1〜3段階へ着手する前に2026-11-27のソースから整理した出発点であり、現在も未実装という意味ではない。その後の到達点は各段階の実施内容と進捗記録、共通API化後の分担は前節と次節を参照する。ブラウザ・通信・実機での動作確認とは区別する。

| 対象 | 現在地とRPCで必要になる変更 |
|---|---|
| [parser.ts](../../../diagram/ts/python/parser.ts)・[syntax.ts](../../../diagram/ts/python/syntax.ts) | ユーザークラスはあるが継承は拒否する。Remote指定とasyncメソッドの構文木・ソース再生成が必要。 |
| [semantic.ts](../../../diagram/ts/python/semantic.ts) | 機器・ユーザークラス、スカラー、ndarrayを扱う。Remote代理型、Future型、実行先の名前解決を追加する必要がある。 |
| [bytecode.ts](../../../diagram/ts/python/bytecode.ts) | 通常入口はversion 7、ブラウザ入口はversion 7/8。RPC用の生成・登録情報と、必要な形式更新は未実装。 |
| [python-block.ts](../../../diagram/ts/python/python-block.ts) | 実行先はESP32かブラウザの選択。両方を一組として開始・停止する経路はない。 |
| [browser-runtime.ts](../../../diagram/ts/python/browser-runtime.ts)・[browser-vm-worker.ts](../../../diagram/ts/python/browser-vm-worker.ts) | 実行ごとにWorkerを生成し、終了時に破棄する。Remote公開中の保持、要求受付、メソッド実行、応答が必要。 |
| [browser/host.cpp](../../../../esp32/app/diagram-control/browser/host.cpp) | 共通C++ VMへのC公開関数、print、同期CALL_KERNELがある。外部から登録済みユーザーメソッドを呼ぶ入口はない。 |
| [bytecode_vm.h](../../../../esp32/app/diagram-control/include/bytecode_vm.h)・[bytecode_vm.cpp](../../../../esp32/app/diagram-control/src/bytecode_vm.cpp) | PC・値スタック・フレームを持つVM。NativePendingは同じ命令を次tickで再試行する仕組みであり、即時にFutureを返すRPCとは区別する。 |
| [bytecode_heap.h](../../../../esp32/app/diagram-control/include/bytecode_heap.h)・[bytecode_heap.cpp](../../../../esp32/app/diagram-control/src/bytecode_heap.cpp) | 移動しないマーク＆スイープGC。根と再帰マークはVM側。非同期処理へVM内部の借用ポインターを持ち越さない規約がある。 |
| [control-connection.ts](../../../diagram/ts/ble-wifi/control-connection.ts)・[control_transport.h](../../../../esp32/app/diagram-control/include/control_transport.h) | BLE／Wi-Fiの経路・接続世代・制御権を共通化している。RPCの双方向配送窓口は追加が必要。 |

共通APIと生成対象の固定長配置は`.proto`、機器操作・センサー通知・コード一括転送・デバッグの既存アダプターは各ソースのコメントを参照する。Python RPC要求を最新値だけ保持するセンサー通知領域へ上書きせず、要求を識別して処理する方針は維持する。

## 3. 実装時の分担と仕様コメントの記述先

以下は2026-11-28時点の担当先を基準にした後続段階の変更先である。「新規候補」と明記したものだけが未作成であり、既存ファイルを新規候補として扱わない。分割は各段階で必要な範囲にとどめる。

| 担当 | 変更候補・仕様コメントの記述先 |
|---|---|
| 独立したソースの解析とRemote署名の受渡し | 既存の`diagram/ts/python/remote.ts`を入口とし、`syntax.ts`、`parser.ts`、`semantic.ts`、`bytecode.ts`の実行先別解析・生成を使う。Pythonの公開定義変更を代理APIへ反映する。個別の型・生成規則は該当処理の直前へ置く。 |
| Futureの値・完了・エラー・保持 | `semantic.ts`とESP32の`bytecode_vm.h/.cpp`を拡張する。既存の`include/bytecode_rpc.h`・`src/bytecode_rpc.cpp`が所有する登録・要求管理へ、後続段階のFuture完了反映を接続する。 |
| 共通RPC API・生成物 | 既存の`device.proto`・`wire.proto`・`transport.proto`・`options.proto`と`generate.mjs`・各生成器を拡張する。既存13生成物に加え、必要な操作別クライアントとサーバー接続も同じ生成・照合入口へ含める。具体的な追加属性と生成物の分割は4-Aで定め、手編集しない。 |
| 共通の呼出し・応答・転送 | `rpc-client.ts`・`control-connection.ts`・`wire-transfer.ts`を基盤とする。新規候補は`diagram/ts/ble-wifi/rpc-exchange.ts`・`rpc-transfer.ts`と、教材の`include/rpc_transfer.h`・`src/rpc_transfer.cpp`。既存ファイルの拡張で簡潔に実装できる場合は追加しない。共通手順・寿命の契約を実装時に中心ソースへ記載する。 |
| 機器・転送・デバッグの機能本体 | `device-connection.ts`、各ハードウェアブロック、ESP32の`main.cpp`・`bytecode_receiver.cpp`・`bytecode_debugger.cpp`。生成した型付きハンドラーへ接続し、UI・機器操作・コード／PC検証・VM停止／再開を担当する。移行した送受信手順は同じ段階で削除する。 |
| Python RPCメッセージ、配送、識別・上限 | 既存の`rpc-protocol.ts`が専用配送の中心契約、ESP32の`bytecode_rpc.h/.cpp`が受信・登録・要求管理を担当する。共通APIの管理用IDとPython呼出しのIDを混同しない。 |
| ブラウザの公開オブジェクトと要求実行 | `browser-runtime.ts`、`browser-vm-worker.ts`、`browser-abi.ts`、ESP32リポジトリーの`browser/host.cpp`。`remote-session.ts`が共通APIとブラウザVMの仲介を担当する。 |
| 開始・停止・接続の所有者 | `python-block.ts`・`remote-session.ts`、`device-connection.ts`、ESP32の`main.cpp`。全体Stopとの接続は既存の`diagram/ts/runtime.ts`を利用する。 |
| BLE／Wi-Fiへの接続 | Webの`control-connection.ts`、`ble-control-transport.ts`、`robot-wifi.ts`。ESP32の`control_transport.h/.cpp`、`network.cpp`、`lib/ble/include/uroa_ble.h`・`src/uroa_ble.cpp`、`lib/wifi/include/uroa_wifi.h`・`src/uroa_wifi.cpp`。 |
| 形式変更の反映 | `bytecode.ts`、`bytecode-transfer.ts`、ESP32の`bytecode_format.h/.cpp`、`bytecode_receiver.cpp`、`bytecode_debugger.cpp`。必要な場合だけ機器API宣言・生成器へ反映する。 |

後続段階で共通APIの型や対応経路を変える場合は、`.proto`と生成物・アダプターを同じ段階で揃える。Python固有の配送形式・VMの値と寿命に関する仕様は担当ソースへ記述し、本書には変更先と完了条件を残す。

### 送受信コードの自動生成と手書き実装削減の計画

状態：従来の生成化1〜6は、下記実施記録のcodec・通常指令等の整備範囲で完了している。通信手順全体の生成化と、生成器・定義を含む手書き総量の削減は未完了である。これ以降は別の生成化段階を並行して設けず、「4. 段階別計画」の4-A→4-B→4-C→第5〜7段階へ統合する。実施記録は当時の範囲として保持し、第3段階の機能を維持して改善する。

目標は、`.proto`から要求・応答の型、符号化・復号、クライアントの送受信処理、サーバーの要求振分けと応答処理まで生成し、対応する手書き実装を削除すること。生成済みの型へ既存処理を渡すラッパーを増やすだけでは完了としない。gRPCのサービス定義とコード生成の考え方を使い、Protocol Buffersとのバイナリ互換や実際のgRPC／HTTP/2への移行は要件に加えない。

既存のBLE／Wi-Fi通信形式を維持する方針を引き継ぐ。既存の操作番号・パケット配置・UUID・HTTP窓口・応答先への対応を`.proto`の宣言と共通の生成規則で表し、同じバイト列と配送先を扱うコードを生成する。既存パケットへ共通RPCのサービスIDや呼出しIDを追加することは、本生成化には含めない。型定義だけで既存形式への変換を推測せず、生成に必要な対応情報が不足する場合は生成元で明示する。

#### 生成する範囲と手書きで残す範囲

| 区分 | 生成・共通化する処理 | 手書きで残す処理 |
|---|---|---|
| データの表現 | 両側の通信型、符号化・復号、格納幅・長さ・版・予約値等の通信上の検査。必要な単位変換や既存パケットへの対応も生成元から決める。 | サーボの利用状態、機器の存在、VM命令の妥当性など、機能・実行状態に依存する検査。 |
| クライアント | 操作ごとの要求作成・送信・応答復号を行うメソッドと、既存sequence等を共有の応答待ち処理へ接続するコード。 | 機器・ユーザー操作・実行世代の所有管理と、画面やブロックへの結果反映。 |
| サーバー | 要求の種類判定・引数復号・型付きハンドラーへの振分け・応答符号化・送信元への返送。 | サーボ操作、センサー測定、VM開始・停止などの処理本体。通信コールバックから機器やVMを直接操作しない責任分担も維持する。 |
| 通信経路 | サービス／操作と既存GATT特性・HTTP窓口等の対応表、経路に応じた生成済み呼出しコード。 | BLE接続・Read/Write/Notify、HTTP/WebSocketの入出力、認証・HMAC・制御権・切断処理。 |
| 通知・大きなデータ | 購読・解除、通知復号、分割データのヘッダーや結果の読み書きと、共有の転送処理への接続。 | 待ち列、期限・取消・再構築・ACK待ちなどの共通ランタイムを1か所で実装する。バイトコード検証・Snapshotの作成・画像取得等の処理本体は残す。 |

`host_type`はブロック・Receipt・Snapshot等のローカル参照や所有権を扱う用途と、実際に通信する値型を分けて整理する。通信する内容を型名だけで外部の手書きcodecへ委譲して生成済みとは扱わず、その通信型と上限・変換に必要な情報を生成元へ揃える。ローカルオブジェクトやVM内部アドレスをそのまま送信する変更は行わない。

#### 従来の生成化1〜6の作業と完了条件（履歴）

以下は従来計画の記録であり、今後の着手順を追加する表ではない。未達の通信手順生成・手書き総量削減は、第4段階の4-A／4-Bへ引き継ぐ。

| 段階 | 作業 | 完了条件 |
|---|---|---|
| 生成化1：現状と置換対象の整理 | 既存の操作・要求・応答・通知・分割転送と、その手書きの生成・復号・振分け箇所を一覧化する。生成対象・共通ランタイム・機能本体を分け、現時点の手書き行数と残す理由を記録する。 | 各通信について生成元、送信側、受信側、削除候補が対応付いている。既存形式を再現するための定義不足と、必要な共通処理が判明している。 |
| 生成化2：両側のcodec生成 | まずCommand／Statusを対象に、TypeScriptとC++それぞれに必要な符号化・復号を生成する。生成方向を定義し、使わないC++の送信関数等を常に出力する構成も見直す。移行後は対応する手書きのフィールド読み書き・同じ通信検査を削除する。 | 同じ定義から両側のcodecを生成でき、既存の配置・符号・単位・長さとの静的な対応確認と両側のビルドが完了する。旧codecへ迂回する呼出しが残らない。実際の送受信結果の一致は、実機確認を行った場合だけ確認済みとする。 |
| 生成化3：クライアント送受信生成 | 通常指令の要求作成、経路選択、送信、応答復号、完了条件に応じた戻り値への変換を生成する。ACK照合・期限・取消は共通ランタイムへ集約し、操作ごとの同じ待機処理と対応付けラッパーを削除する。 | 呼出元は生成APIを使い、操作を1個追加するたびにTypeScriptの送信・応答解釈を別途手書きする必要がない。BLEのユーザー操作からの接続開始、世代検査、STOP優先を維持する。 |
| 生成化4：サーバー振分け・応答生成 | 既存の受信窓口から要求を受け、生成した復号と振分けを通して型付きの機能ハンドラーへ渡す。ハンドラーの結果から応答を作る処理も生成し、opcodeやフィールド位置を手で判定する同じ処理を置き換える。 | C++側は機能ハンドラーと通信・キューの共通基盤を実装し、各操作の受信復号・応答パケット作成を重複記述しない。I2C・VMの実行タスク、接続世代・優先STOPの境界を保つ。 |
| 生成化5：既存通信への展開 | センサー通知・機器一覧、コード転送、デバッグ、Python RPCの登録・要求・受付確認、Wi-Fi設定、カメラ取得へ順次展開する。複数操作の転送手順は共通ランタイムの手順として整理し、必要な接続を生成する。 | 固定長指令だけに限定せず、各通信の型・送受信・通知の処理と削除箇所が揃う。Wi-Fiの認証、既存の分割順序・検証後開始、Worker受付とメソッド完了の違いを維持する。JPEGやコード本体は必要なバイト列として扱い、汎用化のための不要な全体コピーや別形式への変換を増やさない。 |
| 生成化6：旧実装の削除と削減確認 | 移行した手書きcodec・操作別ラッパー・重複したID/配置/通信型・未使用の生成関数を削除する。残るコードと維持理由を一覧化し、生成前後の行数と責任分担を比較する。 | 生成とビルドの確認に加え、機能別の手書き通信コードが着手時より減り、同じ通信形式を生成元と手書き実装の両方で管理していない。未移行の通信は個別に列挙し、すべて完了したとは報告しない。 |

移行中の併存は対象を切り替える段階だけに限定する。生成済みコードの外側へ旧処理をそのまま残す恒久的なラッパーや、生成器の中へ操作ごとの手書きコードを文字列で移すだけの方式は採らない。宣言・共通規則から処理を生成し、機能本体の登録は型付きサービスの単位等で行い、現在の操作ごとの対応付けをそのまま別ファイルへ複製しない。

#### 既存ソースの置換候補

以下は削除・縮小する処理の候補であり、ファイル全体を削除する指定ではない。移行時に現在の参照元を再確認し、機能本体・UI・所有管理と通信の重複部分を分ける。

| 対象 | 置換・削除する候補 | 維持する責任 |
|---|---|---|
| [device-connection.ts](../../../diagram/ts/ble-wifi/device-connection.ts) | 操作ごとの送受信対応付け、パケット固有の引数・結果変換、専用窓口への同型の接続。 | 接続UI、通信経路の所有、機器一覧・サーボ状態、プログラム・デバッグの所有と世代検査。 |
| [control-connection.ts](../../../diagram/ts/ble-wifi/control-connection.ts)・[生成codec](../../../diagram/ts/ble-wifi/device-rpc-codec.generated.ts)（旧`rpc-codec.ts`は生成化2で削除） | 手書きのパケット作成・復号と、操作別に重複する送信・応答解釈を生成した型別の読み書きへ置き換える。汎用codecを補助処理として残す場合も生成APIの内部から共用し、呼出元が手で配置表を選んで読み書きする対応付けを残さない。 | 共通の待ち列・ACK照合・PING・期限監視・STOP優先。生成された各操作から同じ基盤を利用する。 |
| [ble-control-transport.ts](../../../diagram/ts/ble-wifi/ble-control-transport.ts)・[robot-wifi.ts](../../../diagram/ts/ble-wifi/robot-wifi.ts) | 操作ごとに手書きした窓口選択や配送分岐、同型の応答読出し。 | BLE／HTTP／WebSocketの入出力、認証、制御権、画像を含む接続資源の寿命。 |
| [bytecode-transfer.ts](../../../diagram/ts/ble-wifi/bytecode-transfer.ts)・[debug-protocol.ts](../../../diagram/ts/ble-wifi/debug-protocol.ts)・[rpc-protocol.ts](../../../diagram/ts/ble-wifi/rpc-protocol.ts) | 転送フレーム・一覧・イベント・結果等の手書きのフィールド配置、同じ通信検査、専用窓口への接続。 | 転送・停止・プログラム世代・実行nonceの状態と、機能固有の検証。共用できる転送手順は共通基盤へまとめる。 |
| ESP32の[uroa_protocol.h](../../../../esp32/lib/protocol/include/uroa_protocol.h)・[uroa_protocol.cpp](../../../../esp32/lib/protocol/src/uroa_protocol.cpp) | 手書きで残る固定長の読出し・書込みと、生成済み定義と重複した型・番号・配置。 | 機器側の意味・状態に依存する処理があれば機能本体へ整理し、単なる旧codecの互換窓口として残さない。 |
| ESP32の[main.cpp](../../../../esp32/app/diagram-control/src/main.cpp)・[control_transport.cpp](../../../../esp32/app/diagram-control/src/control_transport.cpp) | 通信バイト列からの手書きの操作判定・引数取出し・結果パケット作成。 | キュー、STOP、機器操作、周期処理、接続元と世代の検査、VM・センサー・サーボの処理本体。 |
| ESP32の[bytecode_receiver.cpp](../../../../esp32/app/diagram-control/src/bytecode_receiver.cpp)・[bytecode_debugger.cpp](../../../../esp32/app/diagram-control/src/bytecode_debugger.cpp)・[bytecode_rpc.cpp](../../../../esp32/app/diagram-control/src/bytecode_rpc.cpp)、`lib/ble`・`lib/wifi` | それぞれの通信形式の手書き復号・符号化と、生成側と重複する配送分岐。 | バイトコード・PC検証、停止値の作成、Python RPCの登録・要求管理、通信タスク・認証と接続の責任。 |

Pythonソースから抽出する公開オブジェクト・メソッドの登録情報は、引き続き[remote.ts](../../../diagram/ts/python/remote.ts)で生成する。利用者のPythonメソッドを固定の`.proto`へ重複記述せず、Python呼出しを運ぶ共通の通信型・送受信処理を生成対象にする。Futureや配列という新機能の追加は既存の第4〜5段階で行い、今回の生成化に混ぜて実装済みとは扱わない。

#### 削減の判定と確認範囲

行数は、生成コード、`.proto`・生成器、手書きの共通ランタイム、機能別の手書き通信コードを分けて記録する。生成ファイルを含む総行数の減少だけを目標にせず、機能別の手書き通信コードの実際の削除と、通信定義の重複解消を必須とする。生成器や共通基盤の増加量も併記し、手書き全体で増える場合は理由と未削減部分を明示する。着手時の作業ツリーを基準に比較し、他の作業中の変更を削減量へ含めない。

生成対象と削除対象が対応し、`.proto`を修正して再生成すると両側の型・送受信処理・振分けが追従することを完了条件にする。実装時は`.proto`と中心ソースのコメントへ契約を反映し、本書にパケットのバイト配置を重複記述しない。既存の生成・照合コマンドは[生成・検証記録](../../build-and-test.md)を参照する。

検証は、生成物の整合、既存形式との静的な対応、リンク・差分、型、Webと現在の既定環境のESP32ビルドを基本とする。従来の指定に従って自動テスト・模擬テストは作成・実行せず、実通信・実機・性能・バイト列の実行比較は実施の有無を別に記録する。静的な配置確認やビルド成功だけで通信互換・実動作を確認済みとは扱わない。本書の計画追加で生成化の実装・検証が完了したとは報告しない。

#### 生成化1の実施記録（2026-11-28）

状態：着手時ソースの静的な棚卸しを完了。以下の表とJSONは生成化2より前の基準記録であり、生成化2の結果は次の実施記録を参照する。以下は生成化2以降の入力であり、送受信処理の置換・削除を実施した結果ではない。着手時のソースはuroaの`d0822e7`とESP32の`f606501`。uroaでは本計画書だけに既存の作業中の差分があり、ESP32は差分なしだった。既存の計画書の変更を保持して記録を追記した。

測定対象48ファイルの分類・物理行数・非空行数・SHA-256と、置換を検討する82の関数／プロパティ範囲を[rpc-generation-baseline.json](rpc-generation-baseline.json)へ保存した。範囲はTypeScriptの構文木とC++の定義位置から抽出した静的な調査単位で、先行する説明コメントを含めない。関数内には維持する状態管理等も混在するため、範囲の全行が削除できるという見積りではない。

##### 行数の基準値と維持する理由

物理行数は空行・コメントを含めて数え、改行形式による差は付けない。非空行数もコメントを含み、実行コードだけの行数ではない。ファイル単位の値と関数範囲の値を重ねて合計しない。

| 分類（JSONのcategory） | ファイル数 | 物理行数 | 非空行数 | 主な対象と残す理由 |
|---|---:|---:|---:|---|
| 定義（`schema`） | 2 | 490 | 484 | `device.proto`・`options.proto`。生成の正本として維持・拡張する。 |
| 生成器（`generator`） | 1 | 226 | 214 | `generate.mjs`。型・配置表中心の出力を両側の送受信処理へ拡張する。 |
| 生成物（`generated`） | 3 | 1,930 | 1,842 | TypeScriptの生成定義とC++の生成ヘッダー・実装。手で保守する行数と分ける。 |
| 共通手書き（`manual_shared`） | 3 | 323 | 304 | `rpc-client.ts`・`rpc-codec.ts`・`control_session.h`。取消・上限・接続識別等を共通基盤として残す。codecの配置選択は生成APIの内部へ移す。 |
| 通信形式・状態の混在（`manual_protocol_mixed`） | 8 | 2,397 | 2,308 | `control-connection.ts`、Telemetry・転送・デバッグ・RPC、C++の`uroa_protocol`等。フィールド処理を生成化し、ACK・転送状態・機能固有検査を残す。 |
| 通信経路との混在（`manual_transport_mixed`） | 8 | 3,228 | 3,103 | BLE／Wi-FiアダプターとC++のBLE・Wi-Fi・ControlTransport。窓口ごとの分岐は置換候補、認証・通信API・接続寿命は維持する。 |
| 機能・UIとの混在（`manual_feature_mixed`） | 17 | 5,369 | 5,143 | DeviceConnection、センサーブロック、main、Receiver／Debugger／Rpc、カメラ等。引数の読出し・応答作成を置換し、UI・機器・VM・所有管理を維持する。 |
| 周辺の生成元・利用先（`support_only`） | 6 | 4,632 | 4,343 | `block.ts`・`remote.ts`・カメラ取得・Wi-Fi画面・VM。必要な接点だけを変更し、VMやPython解析全体を削減対象にしない。 |

手書き保守対象の基準は`manual_*`の36ファイル・11,317物理行（非空10,858行）。この値には機能・UI・状態管理が含まれ、通信処理だけで11,317行を削除できるという意味ではない。周辺6ファイルはこの小計から除外する。個々のファイルと候補範囲の数値はJSONを参照し、以後の段階では実際に削除した部分と追加した共通処理を分けて比較する。

##### 通信別の定義元・送受信・置換候補

以下の関数名は調査時点のもの。既存のバイト配置・版・制約の本文はリンク先のソースコメントを正本とし、ここには生成元から不足している事項と変更箇所を記録する。

| 通信 | 現行の定義元・生成状態 | ブラウザ側 | ESP32側 | 置換候補と維持する責任 |
|---|---|---|---|---|
| 通常指令・Status（サーボ、STREAM、PING、INFO、VM開始・停止） | `.proto`の`CommandPacket`・`StatusPacket`と既存Protocol。APIと実パケットの対応は手書き。 | [control-connection.ts](../../../diagram/ts/ble-wifi/control-connection.ts)の`send()`／`receive()`、[device-connection.ts](../../../diagram/ts/ble-wifi/device-connection.ts)の`rpc`・`hardwareStatus()`・サーボ操作。 | [main.cpp](../../../../esp32/app/diagram-control/src/main.cpp)の`receive()`→`handle()`／`status()`、[uroa_protocol.cpp](../../../../esp32/lib/protocol/src/uroa_protocol.cpp)の`command()`／`valid()`／`status()`。 | 操作と実パケットの対応、引数の符号・単位変換、復号・応答作成を生成する。ACK待ち・接続世代・有効CH・VMやサーボの処理本体を残す。 |
| DeviceInfo | [device-telemetry.ts](../../../diagram/ts/ble-wifi/device-telemetry.ts)の説明とブロック側の`writeDeviceInfo()`。共通APIの`device.register`は図からの登録操作であり、一覧の通信型そのものではない。 | `DeviceConnection.sendDeviceInfo()`、[servo.ts](../../../diagram/ts/hardware/servo.ts)・[imu.ts](../../../diagram/ts/hardware/imu.ts)・[ultrasonic.ts](../../../diagram/ts/hardware/ultrasonic.ts)・[block.ts](../../../diagram/ts/block.ts)のレコード書込み。 | mainの`receiveDeviceInfo()`／`handleDeviceInfo()`。 | 種別ごとの可変長レコードと一覧の読み書きを生成する。図からの収集順・ブロック参照・全件受理後の置換とSTREAM再要求を維持する。 |
| センサー通知 | `.proto`の`TelemetryHeader`・`ImuRecord`・`DistanceRecord`はあるが、混在通知全体の生成は未接続。 | `parseDeviceTelemetry()`→`DeviceConnection.sampleChanged()`→IMU／距離ブロックの`readStatus()`。 | mainの`publishDeviceTelemetry()`→`Protocol::deviceTelemetry()`→[ControlTransport](../../../../esp32/app/diagram-control/src/control_transport.cpp)の通知配送。 | ヘッダー・レコードの読み書きと種別分岐を生成する。登録順の照合、計測、物理量・ポートへの反映を分けて残す。 |
| プログラムの一括転送とResult | [bytecode-transfer.ts](../../../diagram/ts/ble-wifi/bytecode-transfer.ts)の`uploadBytecode()`が中心契約。`.proto`には上位のUpload要求があるが、転送フレームと最終結果の実形式は未定義。 | `ControlConnection.sendBytecode()`、`uploadBytecode()`、経路別の`openBytecode()`。 | [bytecode_receiver.cpp](../../../../esp32/app/diagram-control/src/bytecode_receiver.cpp)の`enqueue()`／`adopt()`／`publishResult()`とmainの検証後開始。 | フレーム・一括本体ヘッダー・PC列・結果の読み書きを生成する。分割手順・進捗・CRCの共通処理と、バイトコード／PCの意味検証・RAM所有・開始条件を区別して残す。バイトコード命令形式自体の生成し直しは対象外。 |
| デバッグの一覧設定・継続／ステップ・ACK | [debug-protocol.ts](../../../diagram/ts/ble-wifi/debug-protocol.ts)の`PythonDebugTransport`。 | `sendPcList()`／`request()`／`execute()`。 | [bytecode_debugger.cpp](../../../../esp32/app/diagram-control/src/bytecode_debugger.cpp)の`handle()`／`reply()`。 | 操作ごとの引数と結果の読み書きを生成する。PC検証、停止ID・所有コードの照合、ステップ実行を機能側に残す。 |
| デバッグEvent | 同ファイルの`parseEvent()`。共通APIの`debug.state`は復号後の通知であり、実Eventの定義ではない。 | `parseEvent()`と状態監視、DeviceConnectionのデバッグ購読。 | `BytecodeDebugger::publishState()`、BLEのEvent Read／NotifyとWi-FiのEvent読出し。 | 状態によって異なるEventの解釈と書込みを生成する。実行状態・進捗の取得と公開タイミングは機能側に残す。 |
| Snapshot・選択チャンク | 同ファイルの`decodeSnapshot()`とVMの直列化処理。`.proto`の`Snapshot`は既存ホスト型の参照だけ。 | `PythonDebugTransport.download()`／`decodeSnapshot()`。 | Debuggerの選択処理に加え、[bytecode_vm.cpp](../../../../esp32/app/diagram-control/src/bytecode_vm.cpp)の`snapshotValue()`／`BytecodeVM::copyDebugSnapshot()`が生成元。 | Snapshotのヘッダー・値スロット・文字列・選択データの読み書きを生成する。Paused中の値取得・文字列の列挙・VM／GC参照の寿命は残す。VM内部のアドレスや本体参照の直接転送へ変えない。 |
| Python RPCの公開定義登録 | [rpc-protocol.ts](../../../diagram/ts/ble-wifi/rpc-protocol.ts)の登録形式と、[remote.ts](../../../diagram/ts/python/remote.ts)の公開定義生成。 | `encodeRpcConfiguration()`／`RpcTransport.configure()`、[remote-session.ts](../../../diagram/ts/python/remote-session.ts)からの登録。 | [bytecode_rpc.cpp](../../../../esp32/app/diagram-control/src/bytecode_rpc.cpp)の`configure()`／`handle()`／`result()`。 | 登録表・転送フレーム・Resultの読み書きを生成する。Pythonからの公開署名抽出、API指紋の照合、動的nativeへの結合は維持する。 |
| Python RPCの要求・Worker受付確認 | 同ファイルのEvent／ACK。`.proto`の`RemoteRequest`は既存型への参照であり、Eventの実形式を表さない。 | `RpcTransport.read()`／`acknowledge()`、`RemoteBleSession.deliver()`→Worker受付。 | `BytecodeRpc::invoke()`→要求キュー、`publish()`／`handle()`／`result()`。 | 要求・受付確認の符号化・復号・配送を生成する。要求キュー・nonce・要求IDとWorker寿命は残す。メソッドの戻り値やFuture配送は、まだ追加しない。 |
| BLE経由のWi-Fi設定・検索・設定結果 | [robot-wifi.ts](../../../diagram/ts/ble-wifi/robot-wifi.ts)の`BLEWifiSetup`とESP32の設定処理。`.proto`のEndpoint等はホスト型の参照。 | `request()`／`info()`／`scan()`／`configure()`、Wi-Fi画面からの共通API呼出し。 | [uroa_ble.cpp](../../../../esp32/lib/ble/src/uroa_ble.cpp)の`Configuration::onWrite()`／`onRead()`→[uroa_wifi.cpp](../../../../esp32/lib/wifi/src/uroa_wifi.cpp)の`configure()`。 | 分割設定フレームとJSONの要求・結果型、操作名の対応を生成する。ペアリング認証・資格情報の寿命・Wi-Fiタスク・NVS操作を残す。 |
| Wi-Fi認証・制御権・HTTP／WebSocketの外側の形式 | `RobotWifi`と`WifiNetwork`。既存バイト列の16進表現・署名付き要求／応答等の扱いは手書き。 | `json()`／`connectSocket()`／`writeControl()`／`receive()`／`poll()`／`readControlValue()`。 | `claimReply()`／`dispatchControl()`／`controlHTTP()`／`controlValueHTTP()`／`eventsHTTP()`／`socketEvent()`。 | JSONの型・窓口・応答種別とその対応付けを生成する。HMAC、counter、認証済み接続の照合、CORS、制御権の取得・解除は共通経路側に残す。署名対象の表現を生成時に勝手に変えない。 |
| JPEG取得 | `RobotWifi.image()`とカメラ用HTTP。`.proto`の`Image`はBlobへの参照。 | `camera.capture`→`image()`→[camera-feed.ts](../../../diagram/ts/camera/camera-feed.ts)の共有取得。 | `WifiNetwork::imageHTTP()`→[network.cpp](../../../../esp32/app/diagram-control/src/network.cpp)の接続→[camera.cpp](../../../../esp32/app/diagram-control/src/camera.cpp)の`cameraServe()`。 | 取得メソッド・窓口・応答の型の接続を生成する。JPEG本体は既存の生データを維持し、認証、画像フレームの取得・返却とBlobの共有寿命を残す。 |

`connection.connect`／`disconnect`、Wi-Fi画面の開閉、ローカル状態購読・センサーブロックの保持は、機器へ同名RPCを送る操作ではない。`.proto`のローカル操作として扱い、ESP32側の要求振分けや通信パケットを不要に生成しない。ブラウザWorker内のABI、Pythonの解析・VM命令形式、外部AIサービスとの通信、UARTログは本生成化の通信置換対象から除外する。

##### 生成に不足している定義と必要な共通処理

| 不足・注意点 | 次の段階で揃える内容 | 現行の正本・維持する処理 |
|---|---|---|
| APIと既存形式への対応 | メソッドと既存opcode／定数・既定値・引数字段・単位／符号変換、送信方向、UUID／HTTP窓口・結果窓口の対応。APIの要求型をそのまま実パケットと見なさない。 | DeviceConnectionの操作対応、ControlConnection、BLE／Wi-Fiの窓口処理。新たな共通ヘッダーを既存パケットへ追加しない。 |
| 固定長codecの生成範囲 | 版・予約値・種別・結果コード等の通信上の規則と必要な方向を明示し、両側の必要な読出し／書込みを生成する。 | 現状は5種類の配置とC++の5書込み関数まで。対象プロジェクトではStatusとTelemetryヘッダーだけがC++の生成関数へ接続され、Command・IMU・距離の生成書込みは未接続。C++の復号は未生成。TypeScriptは手書きの汎用codecを利用。 |
| 可変長・状態依存の形式 | DeviceInfoの種別別レコード、Telemetryの混在列、Debug Eventの状態別内容、Snapshotの値・文字列等を具体的な通信型として表す。 | 登録順の照合、Pausedの値取得、機器・VM状態や所有権の検査を単なるフィールド検査へ押し込まない。 |
| 分割転送と確認の境界 | 転送フレーム・最終結果・選択チャンク・受付確認の型と、共通の転送手順へ接続するための情報。 | 分割送信、CRC、受信位置、期限、取消、ACK待ち、再構築の共通基盤。コード検証・検証後開始と、Worker受付／メソッド完了の区別は機能側に残す。 |
| `.proto`のホスト型参照 | 14個の`host_type`付きmessageを、ローカル所有参照と実通信のデータ型に分類する。Snapshot・RPC登録／Event・Endpoint・Wi-Fi応答・画像等の実形式を名前だけで省略しない。 | 構造体やBlob、ブロック、Receiptの同一性を保ち、VM内部の借用ポインターを自動的に直列化しない。 |
| 識別子・結果の名前空間 | 共通APIのサービス／メソッド番号・ローカルIDと、既存sequence・転送ID・stopId・実行nonce・Pythonの動的IDの対応箇所。機器側の結果番号と共通エラーの対応。 | 共通APIの32操作／購読は既存パケットの32種類の要求という意味ではない。要求と応答の照合は既存の識別子を使う。 |
| 認証・外側の表現 | Wi-Fi設定のJSONと、認証付きHTTP／WebSocketの型・窓口・署名に使う表現。JPEGは生データとして扱う接続情報。 | HMACとペアリング、CORS、NVS、制御権、接続・認証世代、秘密情報の保存制約は共通処理として維持する。 |
| 優先STOP・実行タスク・期限 | 生成した受信入口も、認証・接続世代の検査とキューへのコピー、優先STOP、loop()での機器・VM処理を通す。通常の形式検査と優先STOPの受理条件の違いを保持する。 | 型付きハンドラーを通信コールバックから直接実行しない。1通信操作・最終確認・転送無進捗・ペアリング待ち等の期限は別の責任であり、単一の`io_timeout_ms`で一律に置換しない。 |

加えて、`uroa_protocol.h`のVM_START説明にある「COMMITだけでは開始しない」は、一括転送の検証後開始フラグを含む現在の経路との適用範囲を明確にする必要がある。開始の中心契約は`bytecode-transfer.ts`とmainの一括転送処理を照合し、該当機能を移行する段階でコメントを揃える。生成化1ではコメントを含めソースを修正していない。

必要な共通ランタイムは、経路と接続世代の照合、有限長の送信待ち列とSTOP優先、既存識別子によるACK／Read結果待ち、期限・取消、購読の寿命、分割・再構築とCRCの処理である。機器操作・VM・Pythonの公開定義・値の所有処理はこれと分け、生成器へ機能ごとの実装文字列を移す方式を避ける。

##### 生成化2へ渡す最初の対象と確認範囲

最初の対象は、ブラウザのCommand符号化・Status復号と、ESP32のCommand復号・Status符号化。既存の配置と通常の形式検査に必要な定義を補い、生成したcodecへ実際の呼出しを接続して、対応する手書き処理を削除する。サーバー全体の操作振分けや機能本体の変更は生成化4で扱い、型付きcodecの導入と混同しない。型・配置表の追加だけ、または未使用の書込み関数追加だけでは生成化2を完了としない。

生成化1では、両リポジトリーのソースと現行定義の読取り、行数・ハッシュ・候補範囲の記録、文書とJSONの整合・リンク・差分確認を行った。ソース・`.proto`・生成物・ファームウェアは変更せず、生成器による再生成、ビルド、自動／模擬テスト、ブラウザ・BLE／Wi-Fi・実機確認は行っていない。上記は現在のソースからの静的な対応付けであり、通信互換や動作の再検証結果ではない。

#### 生成化2の実施記録（2026-11-28）

生成化2完了時点の記録：Command／Statusのcodec生成・呼出し置換と両側ビルドを完了。当時は生成化3〜6とPython RPCの第4段階以降が未着手。仕様の正本は[device.proto](../../../diagram/rpc/device.proto)と[Protocol](../../../../esp32/lib/protocol/include/uroa_protocol.h)等のソースコメントを参照する。

[生成器](../../../diagram/rpc/generate.mjs)に方向指定と通常形式の検査条件を追加し、ブラウザのCommand符号化・Status復号、ESP32のCommand復号・形式検査と既存のStatus符号化へ接続した。Statusは復号した値を機器接続へ渡し、生バイトの二重読出しを削除した。旧手書きの汎用codecを削除し、未使用だったC++のCommand・IMU・距離の符号化関数も生成対象から除いた。Telemetryヘッダーの既存の生成符号化は維持する。

TSの型・メタデータとcodecは別の生成ファイルにし、共通エラー処理との循環依存を避けた。機器の範囲・単位変換、ACK・世代・待ち列、優先STOPとloop()での機器／VM処理は既存の責任として維持した。操作別の要求組立て・送信手順とサーバー全体の振分けは、生成化3・4で扱う。

生成化1の分類・物理行数の数え方で比較した。基準JSONは着手時のまま保存し、削除済みファイルを除き、新しい生成codecを生成物へ加えた。

| 分類 | 生成化1の基準 | 生成化2の結果 | 差分 |
|---|---|---|---|
| 手書き保守対象（`manual_*`） | 36ファイル・11,317行 | 35ファイル・11,237行 | −80行（非空行は10,858→10,781） |
| 定義（`schema`） | 2ファイル・490行 | 2ファイル・505行 | ＋15行 |
| 生成器（`generator`） | 1ファイル・226行 | 1ファイル・351行 | ＋125行 |
| 生成物（`generated`） | 3ファイル・1,930行 | 4ファイル・2,080行 | ＋150行 |

手書きの値には維持するUI・機能本体・共通ランタイムを含む。今回の−80行はコメント・空行を含む差分であり、80行すべてが通信の実行文という意味ではない。定義・生成器・生成物を含む総行数は増えたが、Command／Statusのフィールド読み書き・通常形式検査を手書きで重複保守する箇所を置き換えた。

5種類の既存配置について長さ・位置・整数幅・符号の静的な一致を確認した。生成物の両リポジトリー照合、Webの`npm.cmd run verify`とESP32の現在のdefault_envsビルドを実施した。実行結果とコマンドは[Webの検証記録](../../build-and-test.md)・[ESP32の検証記録](../../../../esp32/docs/build-and-test.md)へ記載する。従来の指定に従いテストを作成・実行しておらず、codecの実行比較、ブラウザ・BLE／Wi-Fi・実機確認とUploadは未実施。

#### 生成化3の実施記録（2026-11-28）

生成化3完了時点の記録：通常指令のクライアント生成・置換と両側ビルドを完了。当時は生成化4〜6とPython RPCの第4段階以降が未着手。契約の正本は[device.proto](../../../diagram/rpc/device.proto)と[共通通信層](../../../diagram/ts/ble-wifi/control-connection.ts)等のソースコメントを参照する。

[生成器](../../../diagram/rpc/generate.mjs)が宣言的なCommand対応から[通常指令のクライアント](../../../diagram/ts/ble-wifi/device-control.generated.ts)を生成する。公開9操作（deviceのINFO／PING、サーボ5操作、programの開始／停止）と内部STREAMを接続した。既存の公開32操作／購読は維持し、内部操作1個を別scopeへ加えた。追加した内部RPC番号を通信パケットへ送る変更ではない。

要求作成、分岐・倍率・符号変換・既定値、優先度・期限とStatus結果への対応を生成元へ移した。手書きの操作別送信関数とそのRPCラッパー、opcodeの診断表・結果メッセージ表を削除した。接続直後のINFO、内部PING、共有STREAMも生成した入口を使い、旧sendControl／send経路は残していない。機能状態はServo／Program単位の型付きフックで扱い、サーボの有効状態・操作世代、所有Receipt・転送準備、停止時の失効と失敗処理を残した。

共通exchangeは現BLE／Wi-Fi経路・接続世代・有限待ち列・sequence照合と期限を所有し、生成した結果処理を呼ぶ。ACKエラーは未完了のWriteを待たず拒否し、書込みと成功ACKの完了後に取消・世代を照合してから機能の確定フックを呼ぶ。取消の境界を共通化したが、開始済みのネイティブWriteや機器処理は中断せず、ACK待ちは応答または期限まで待つ。新しいキュー・自動再送・再接続時の再実行は追加していない。

生成化1と同じファイル分類・物理行数で比較した。基準JSONは保存時のまま維持し、新しい生成ファイルを生成物へ加えている。

| 分類 | 生成化2の結果 | 生成化3の結果 | 今回の差分 |
|---|---|---|---|
| 手書き保守対象（`manual_*`） | 35ファイル・11,237行 | 35ファイル・11,187行 | −50行（非空10,781→10,737） |
| 定義（`schema`） | 2ファイル・505行 | 2ファイル・577行 | ＋72行 |
| 生成器（`generator`） | 1ファイル・351行 | 1ファイル・515行 | ＋164行 |
| 生成物（`generated`） | 4ファイル・2,080行 | 5ファイル・2,409行 | ＋329行 |

手書きは生成化1の基準から累計130行減少した。コメント・空行や維持するUI／機能本体も含む集計であり、通信の実行文だけの削減数ではない。定義・生成器・生成物を含む総行数は増えている。新しい通常指令のwire対応とStatus結果の処理は生成元から生成でき、操作ごとの送信コードをTypeScriptへ別途書く構成を除いた。

両リポジトリーの生成物照合、既存5配置の長さ・位置・整数幅・符号の静的照合、Webの型・公開ビルド・成果物確認とESP32の現在のdefault_envsビルドに成功した。C++の振分け・機能本体は変更せず、番号・指紋等の生成物を更新した。実行コマンドと結果は[Webの検証記録](../../build-and-test.md)・[ESP32の検証記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ・BLE／Wi-Fi・Upload・実機確認は行っていない。

#### 生成化4の実施記録（2026-11-28）

生成化4完了時点の記録：通常指令サーバーの受理・型付き振分け・応答生成を既存の受信経路へ接続し、両側ビルドを完了。当時は生成化5・6とPython RPCの第4段階以降が未着手。仕様の正本は[device.proto](../../../diagram/rpc/device.proto)、[main.cpp](../../../../esp32/app/diagram-control/src/main.cpp)、[呼出しコンテキスト](../../../../esp32/app/diagram-control/include/control_session.h)等のソースコメントを参照する。

既存11 opcodeのサーバー対応を生成元へ揃え、[control_rpc.generated.h](../../../../esp32/app/diagram-control/include/control_rpc.generated.h)・[control_rpc.generated.cpp](../../../../esp32/app/diagram-control/src/control_rpc.generated.cpp)を追加した。クライアントの既定値と受信の受理条件を分け、受理検査・単位／符号変換・機能ハンドラーの選択・応答CH・I/O自発通知とStatusの作成を生成する。通常形式が有効な指令でheartbeatを更新する時点も、細部検査より前に保った。

main.cppの手書きopcode分岐と操作ごとのStatus作成を削除し、Servo／Program／Controlの型付き機能サービスと共有の状態取得・配送窓口を登録した。機器・VM・STREAMの処理本体、ドライバー結果の対応、制御権・停止優先の確認は機能側へ残した。サービス表は必須の関数参照で未登録をコンパイル時に拒否し、静的に保持する。動的確保・新しいキューを追加していない。受信コールバックは復号・コピーまでとし、機器処理はloop()だけで呼ぶ。優先STOPの受理条件・キュー破棄・VM停止順と接続世代の照合は既存経路を維持する。

通常応答・自発通知・優先STOPのStatusを共通の生成処理へ通した。Protocolの既存status()も生成した値組立てへ委譲し、結果番号と速度フラグの手書き定義値を生成定義への参照へ変えた。生成化1で記録したVM_START説明と開始フラグ付きCOMMITのコメントの適用範囲も揃えた。転送や開始処理の動作変更は行っていない。

生成化1と同じ分類・物理行数で比較し、新しいサーバー2ファイルを生成物へ加えた。基準JSONは変更していない。

| 分類 | 生成化3の結果 | 生成化4の結果 | 今回の差分 |
|---|---|---|---|
| 手書き保守対象（`manual_*`） | 35ファイル・11,187行 | 35ファイル・11,255行 | ＋68行（非空10,737→10,788） |
| 定義（`schema`） | 2ファイル・577行 | 2ファイル・642行 | ＋65行 |
| 生成器（`generator`） | 1ファイル・515行 | 1ファイル・676行 | ＋161行 |
| 生成物（`generated`） | 5ファイル・2,409行 | 7ファイル・2,828行 | ＋419行 |

今回は型付きの機能本体・共有状態取得・コンテキストの分離と、その説明コメントにより手書きの物理行数が増えた。opcodeごとの受理・フィールド変換・応答作成は生成側へ置換した。手書きの集計は生成化1から累計62行減だが、UI・機能本体・コメントを含むため通信の実行文だけの削減数ではない。全体の削減確認は生成化6で扱う。

生成物7ファイルの照合、既存5配置の長さ・位置・整数幅・符号の静的照合、Webの型・公開ビルド・成果物確認、ESP32の現在のdefault_envsビルドに成功した。受理条件と応答CH、優先STOP、VM開始・停止の確認順、StatusとI/O自発通知の順序を旧ソースと静的に照合した。コマンドと結果は[Webの検証記録](../../build-and-test.md)・[ESP32の検証記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ・BLE／Wi-Fi・Upload・実機確認は行っていない。

#### 生成化5の実施記録（2026-11-28）

生成化5完了時点の記録：既存通信への生成処理の接続と、生成物照合・ブラウザVM再ビルド・両側ビルドを完了。当時は生成化6とPython RPCの第4段階以降が未着手。通信形式の正本は[device.proto](../../../diagram/rpc/device.proto)・[wire.proto](../../../diagram/rpc/wire.proto)・[transport.proto](../../../diagram/rpc/transport.proto)と各所有者のソースコメントを参照する。

| 対象 | 生成処理へ置換した部分 | 残す機能・所有者 |
|---|---|---|
| DeviceInfo・Telemetry | 機器タグ・サーボ登録の書込み／読出し、混在通知のヘッダー・各値・長さ・制約と全件検証。 | 機器登録の確定、測定、物理単位変換、登録順とポートへの反映。 |
| コード転送 | フレーム・Bundleヘッダー・PC値・Resultの両側codec。 | 命令／PC検証、CRC、連番・位置と確定後開始。コード本体は既存のバイト列を使う。 |
| デバッグ | Control・Result・Event、Snapshotヘッダー・値・文字列ヘッダーのcodec。 | 停止ID・所有コードと状態の検証、GC参照の解釈・文字列列挙、ステップ実行。 |
| Python RPC | 登録表・フレーム・Result・Eventと整数引数のcodec。 | 動的署名・指紋、要求キュー・nonce・接続世代、Worker受付後のACK。メソッド完了やFuture更新は追加していない。 |
| BLE Wi-Fi設定・HTTP／WS | 設定フレーム、JSONフィールドの読出し・構築、経路・サイズ・振分け・Read値の選択・HTTP登録、Wi-FiのBytecode／Debug窓口。 | 資格情報の検査・消去、NVS、HMACと認証・制御権・接続世代・通信タスク。 |
| カメラ | パス・MIME・取得上限、HTTP経路登録の定義。 | 撮影・HTTP取得・取消・Blobの所有。JPEGを生バイトで扱う。 |

[wire-generator.mjs](../../../diagram/rpc/wire-generator.mjs)・[records-generator.mjs](../../../diagram/rpc/records-generator.mjs)・[json-generator.mjs](../../../diagram/rpc/json-generator.mjs)を追加し、TSのwire／JSONとC++のwire／JSONを既存の生成コマンドへ統合した。通常指令を含む生成物は13ファイル。手書きのフィールド別バイト処理、機器別の長さ判定と通知組立て、HTTP経路一覧・振分け・転送窓口の重複を置き換えた。BLEの初期応答とMTU通知、GATT UUIDも生成定義へ接続した。

[wire-transfer.ts](../../../diagram/ts/ble-wifi/wire-transfer.ts)で、コード・PC一覧・RPC設定・BLE Wi-Fi設定の順次分割を共有した。生成した固定領域codecへ可変長本体の借用ビューを渡し、送信用の最終フレームで結合する。可変長全体の所有・CRC・最終ACK・状態遷移は各転送処理へ残し、Snapshotやコード本体を別形式へ変換していない。共通VMが同じSnapshot codecを使うため、ブラウザ用ビルドにも生成C++を加えた。

生成化1の基準JSONは変更せず、同じファイル分類に新規ファイルを加えて集計した。物理行数はコメント・空行を含み、機能本体・UIも含むため通信の実行文だけの削減数ではない。

| 分類 | 生成化4 | 生成化5 | 今回の差分 |
|---|---|---|---|
| 手書き保守対象（manual_*） | 35ファイル・11,255行（非空10,788） | 36ファイル・11,090行（非空10,626） | −165行（非空−162） |
| 定義（schema） | 2ファイル・642行 | 4ファイル・1,210行（非空1,145） | ＋568行 |
| 生成器（generator） | 1ファイル・676行 | 4ファイル・1,018行（非空996） | ＋342行 |
| 生成物（generated） | 7ファイル・2,828行 | 13ファイル・11,550行（非空11,109） | ＋8,722行 |

手書き保守対象は生成化1の11,317行から累計227行減少した。新しい共有分割処理をmanual_sharedへ加えた。今回の内訳はmanual_shared=275行、manual_protocol_mixed=2,293行、manual_transport_mixed=3,180行、manual_feature_mixed=5,342行。基準のsupport_only 6ファイル・4,624行は小計から除外し、基準外のbrowser/build.pyの変更と文書もこの比較へ含めない。新しい固定領域codecは読み書きを広く生成しているため生成物と総行数は増加した。不要な生成方向・残る配置定数や旧ヘルパーの整理と最終削減確認は生成化6で行う。

生成物13ファイルの照合、既存5配置の長さ・位置・整数幅・符号の静的一致、Emscripten 4.0.23によるブラウザVM再ビルド、Webの型・公開ビルド・成果物確認、ESP32の現在のdefault_envsだけのビルドが成功した。既存の認証・署名対象・HTTPとWSのcounter型、分割順序・CRC・検証後開始・Worker受付ACK・JPEGの生配送をソース差分で確認した。コマンド・結果は[Webの記録](../../build-and-test.md)・[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ操作、実BLE／Wi-Fi・JPEG・Upload・実機確認は行っていない。

#### 生成化6の実施記録（2026-11-28）

状態：当時の旧codec・重複定義等の整理、分類別の集計、生成物照合・静的確認・ブラウザVMと両側ビルドを完了。生成化1〜6の実施記録はこの範囲である。今回見直した通信手順の生成化・手書き総量削減は第4段階へ引き継ぎ、Future・配列・Python RPCのWi-Fi配送とともに未着手として扱う。

主な整理：

- [codec-directions.mjs](../../../diagram/rpc/codec-directions.mjs)で方向指定を検査し、wire／JSONにも必要な方向だけを出力した。TSの既存領域へのwriteと最終フレームのencodeを分け、encode内部のwriterは非公開にした。逆方向、意味のある制約を持たないvalidator、未使用のレコード読出し・型・配置表を削除した。
- Telemetryの型・配置をwire生成物へ一本化し、通常指令生成物との二重出力を削除した。生成配置表は利用側に必要な長さ・位置だけを出力する。レコード位置の通信型も生成元を共有し、手書きの同一定義と未使用の通知定数を削除した。
- [wire.proto](../../../diagram/rpc/wire.proto)へ転送・デバッグ・Python RPCの操作／結果／状態、BLE設定操作と機器種別を揃えた。既存番号・文言を維持し、両側の手書きenumや数値定義を生成定義への参照へ置換した。版・署名・レコード長・可変長上限と機器一覧／通知上限も同じ生成定義を使う。
- Protocolの旧read16/readSigned16/write16/write32・command/valid/status、Op/Code/Command/FLAG_SPEEDの互換窓口を削除した。main.cppは生成したCommand型・復号・StatusCodeを直接使う。優先STOPは従来の版とopcodeだけの判定を維持し、通常形式の検査を追加していない。VMに残っていた未使用のwrite32も削除した。
- SnapshotやRegistryの固定領域・値レコード・文字列ヘッダーは生成配置を参照する。VM値の意味は変えず、デバッグの直前Eventは一度復号して再利用する。Wi-Fi設定forgetも生成したJSON構築へ通した。

生成codec関数を通常ソースと生成物から静的に参照調査した。対象はread/write/encode/decode/valid/makeで始まる関数で、生成化5のTS 179個→53個、C++ 145個→55個となった。削除した計216個は不要な方向・検査等であり、残る関数はすべて通常ソースまたは生成物内から参照される。実行時のコード到達や動作を確認したという意味ではない。

基準JSONは変更せず、同じ分類に新しい生成器と共有分割処理を加えて集計した。物理行数はコメント・空行を含む。

| 分類 | 生成化5 | 生成化6 | 今回の差分 |
|---|---|---|---|
| 手書き保守対象（manual_*） | 36ファイル・11,090行（非空10,626） | 36ファイル・10,948行（非空10,493） | −142行（非空−133） |
| 定義（schema） | 4ファイル・1,210行 | 4ファイル・1,401行（非空1,325） | ＋191行 |
| 生成器（generator） | 4ファイル・1,018行 | 5ファイル・1,099行（非空1,077） | ＋81行 |
| 生成物（generated） | 13ファイル・11,550行 | 13ファイル・6,698行（非空6,407） | −4,852行 |

手書きは生成化1の11,317行から累計369行減少した。今回の内訳はmanual_shared=275行、manual_protocol_mixed=2,123行、manual_transport_mixed=3,189行、manual_feature_mixed=5,361行。support_onlyの6ファイル・4,614行と基準外のbrowser/build.pyは手書き小計から除外した。機能本体・UI・コメントも含む集計であり、通信の実行文だけの削減率ではない。

上記4分類の合計は生成化5の24,868行から20,146行へ4,722行減少した。一方、生成化1の合計13,963行より6,183行多い。型・宣言・生成器・生成配置表を加えているため、生成化前より総ソース量が少なくなったという結果ではない。保守時に操作ごとの手書きバイト処理を編集する箇所と、未使用の生成出力を減らした。

残す手書きの責任：

| 場所 | 維持する理由 |
|---|---|
| rpc-client.ts・control-connection.ts・wire-transfer.ts | 接続／実行世代、有限キュー・ACK・優先STOP・期限・取消と分割反復の共通ランタイム。 |
| device-connection.ts・robot-wifi.ts・debug-protocol.ts・rpc-protocol.ts | 機能本体への型付き接続、利用者操作、Receipt／Snapshotの所有・動的署名、CRC・連番・nonce・検証後の確定。単純なフィールド別codecは生成側へ置換済み。 |
| main.cpp・BytecodeReceiver／Debugger／Rpc・ProtocolのTelemetry処理 | loop()と通信タスクの分担、I2C／計測・MPUの軸順、状態機械・コード／PC検証・キュー・停止順。 |
| uroa_wifi.cpp・uroa_ble.cpp・camera.cpp | HMACの計算・署名照合、制御権・暗号化・認証・資格情報／NVS・撮影・バッファーの寿命。 |

生成対象外として残る内容・通信処理も区別する。コード転送の本体に入るVMイメージの命令・関数／型／文字列表は、bytecode.ts・bytecode_format.cpp等の既存ABI定義と検証を維持した。Snapshot値タグの意味、フレーム／GC参照と文字列の列挙はVMとデバッガーの機能処理である。HTTP認証ヘッダーとHMAC文字列の構築／検証も、JSONフィールドcodecと別の認証処理として残した。JPEG本体は生データのままで、JSON／Protobuf化を行っていない。通信に関係するソースすべてを.protoから生成したとは扱わない。

生成物13ファイルの照合に成功した。生成化5の既存5配置と拡張34配置を現在の.protoと静的に比較し、重複分も含む39配置の全長・フィールド位置・整数幅・符号が一致した。公開32操作／購読と内部STREAM、通常の受理条件、優先STOP・接続世代・CRC・Worker受付ACKの意味は維持する。Emscripten 4.0.23による共通VM再ビルド、Webの型・公開ビルド・成果物確認、現在のdefault_envsだけのESP32ビルドが成功した。手順・結果は[Webの記録](../../build-and-test.md)・[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、codecの実行比較、ブラウザ・実BLE／Wi-Fi・JPEG・Upload・実機確認は未実施。

## 4. 段階別計画

第0〜3段階の番号と実施記録、第5〜7段階の機能順序は維持する。第4段階は共通RPC実行基盤の整備と整数Futureを一つの段階へ統合し、4-A→4-B→4-Cの順に進める。4-Aは下記の実施記録の範囲で実装・静的確認・ビルドを完了した。4-Bは機器登録・通知の初回改善まで進行中。4-C以降は未着手であり、計画の記載を実装済みとして扱わない。

| 着手順 | 段階 | 目的・次へ進む条件 |
|---|---|---|
| 1 | 4-A：転送方式の共通化と削減確認 | コード・PC一覧の2経路で、両側の生成処理と共通ランタイムへ切り替え、旧手順を削除する。生成器・定義の増加も含めて増減を確認してから展開する。 |
| 2 | 4-B：既存通信への展開 | 単発要求・デバッグ・登録転送・センサー通知等を生成したRPC実行手順へ接続する。機能本体・UI・認証と通信の重複を切り分ける。 |
| 3 | 4-C：整数Future | 共通基盤へ結果配送・完了通知を追加し、VMの値・GC・完了反映を実装する。 |
| 4 | 第5段階：数値配列・スカラー型・複数要求 | 4-A／4-Bの転送・要求管理と4-Cの結果配送を拡張し、型ごとの通信クラスを増やさない。 |
| 5 | 第6段階：Wi-Fi配送 | 同じ生成済み操作・共通ランタイムへWi-Fiの配送を接続する。 |
| 6 | 第7段階：終了・互換性・仕上げ | 全経路の終了処理・資産・サンプルと、旧実装削除・手書き量の最終評価を揃える。 |

途中の機能は対応範囲を明示し、未対応の型・呼出しを送信前または開始前に拒否する。各段階で実装・生成元・ソースコメント・対象ビルドの整合を確認する。ビルド・静的確認と、実通信・実機の確認は分けて記録する。

### 第0段階：実装境界と公開方法の決定

目的：後続段階で解釈が分かれる事項を確定し、必要な変更を限定する。

状態：2026-11-27、ユーザーが推奨案の採用と次段階への着手を承認したため完了。採用した方針は以下。未実装の実行・通信に関する選択は、対応段階でソースコメントと実装へ反映する。

- 2ソースと解析状態を独立させ、ブラウザの公開署名だけをESP32の外部API定義として使う。構文解析器・意味解析器の実装は共用する。
- 当初はブラウザ用・ESP32用のPythonBlock各1個を1組とし、ESP32側のStartから一組の準備・開始を管理する。ブラウザの準備完了後にESP32を開始する。2ソースUIと所有者の接続は第3段階で行う。
- モジュール直下で静的に生成したRemoteインスタンスを変数名で公開し、ESP32は`from remote import browser`で参照する。公開はメソッドだけとし、両VMの大域値・属性・機器ハンドルを暗黙に共有しない。
- 通常defはNoneを返す通知、async defはスカラーまたはNoneのFutureを返す呼出しとする。公開引数・戻り値には型注釈を必須とし、内部のawait・一般的なコルーチンは導入しない。
- Futureは読取専用のdone・error・valueを持つ。doneは成功・失敗を含む完了判定、errorは0が成功の整数コード、valueは正常完了後だけ参照可能とし、繰返し読取りを許す。第1段階は型・配置だけで、状態更新とvalueの実行時検査は第4段階で行う。
- ブラウザ側の要求は受信順に1件ずつ実行する。初期化終了後も受付を維持する。ESP32の通常終了では受付済み要求を即時破棄せず、Stop・切断では未完了要求を失敗とする。ブラウザVMの実行エラーでは受付を停止し、残るFutureも失敗とする。
- 公開する型はint・float・str・Noneとfloat32／uint8の数値配列に限定する。第1段階はスカラー、配列の注釈・rankと配送は第5段階で具体化する。
- 版・指紋・世代・要求IDを区別し、旧要求の失効と重複実行の防止を行う。キュー・サイズ・期限には上限を設ける。パケット配置・上限の具体値は各実装段階でソースへ記述する。

完了条件を満たした範囲：採用方針と実装順序の決定。RPCの実行・通信・状態管理が実装済みという意味ではない。

### 第1段階：Remote構文・独立した型解析・生成

目的：2ソースを独立して解析・生成し、RPCの公開定義で対応付ける。

主な作業：

- `syntax.ts`・`parser.ts`へRemoteの継承指定とasyncメソッドを追加し、`toString()`・編集表示・診断位置を対応させる。一般的な継承やspawn／awaitは追加しない。
- `semantic.ts`と必要な補助処理へRemote署名・代理型・Future型を追加する。メソッド本体の戻り値型`T`と、ESP32の呼出し式の`Future[T]`を区別する。利用者へジェネリック型注釈を必須にしない。
- 各ソースに個別の構文木・解析結果を作り、名前解決と型照合を独立して行う。共通の実装へ実行先を渡し、ブラウザ側ではESP32機器APIを、ESP32側ではブラウザ専用APIを拒否する。
- ブラウザ側の解析から公開Remoteオブジェクトと署名を抽出する。ESP32側では生成した公開定義を外部APIとして読み、代理オブジェクトの参照と呼出しを解決する。登録情報に構文木やメソッド本体を含めない。
- `bytecode.ts`は各ソースの解析結果からそれぞれの生成物・デバッグ情報を作る。RPC登録情報の指紋で両成果物の対応を確認する。未接続の機能を通常Startで誤実行しないよう、実行入口で未対応を明示する。
- 変更する命令・型表・関数表・ABIと、受信検証・PC走査・デバッガーへの影響を洗い出し、必要な更新を同じ段階へ含める。

完了条件：2ソースの解析状態が独立し、Remote本体がESP32で実行されず、ESP32専用APIがブラウザへ紛れ込まない生成・診断経路が揃う。ブラウザの公開定義変更によるESP32側の型不一致と、古い登録情報の利用を検出する経路がある。署名・登録情報・生成コードの対応を静的に確認できる。通信とRemote実行はまだ未接続と明記する。

実施内容：`Remote`・`async def`の構文木と再文字列化、実行先別のAPI解決、スカラーの公開署名抽出、ESP32側の代理・読取専用Future型、公開定義と両コードの指紋、個別のPC情報を接続した。入口・対応範囲・生成物の扱いは[remote.ts](../../../diagram/ts/python/remote.ts)、生成の拒否境界は[bytecode.ts](../../../diagram/ts/python/bytecode.ts)を参照する。

既存のCALL_NATIVEとrecord型表を使うため、この段階では命令形式・機器API生成物・ESP32ソースを変更しない。専用APIで作る成果物は`executable: false`で、通常のStart・転送用生成入口はRPC解析結果を拒否する。RPC用のAPI指紋も既存ファームウェアの登録表と異なる。

検証：`npm.cmd run build:all`と`npm.cmd run verify`が成功し、型・公開ビルド・配布資産を静的に確認した。既存のgame import混在2件とBinaryenのNode分岐外部化の警告は継続。テスト・構文再生成の実行確認・RPCサンプルの解析／生成の実行試験・ブラウザ・通信・実機確認は行っていない。ESP32ソース・配布用VM資産は変更せず、ファームウェアビルド・Uploadも未実施。第2〜7段階は未接続。

### 第2段階：ブラウザVMのRPC受付とメソッド実行入口

状態：実装・ビルド完了。ブラウザ上の動作確認は未実施。

目的：ブラウザ側にRemoteオブジェクトを保持し、登録済みメソッドを要求単位で実行できるようにする。

主な作業：

- `browser/host.cpp`と共通VMへ、登録済みメソッドの引数設定、実行開始、tick、RET時の結果取得を接続する入口を追加する。HALTを通常実行の終端とRPC受付の終了に一律に使わない。
- Remote実体・メンバーをGCの根として保持し、要求ごとの引数・一時値・結果の解放を分ける。VM内部のアドレスをWorkerメッセージへ公開しない。
- `browser-vm-worker.ts`・`browser-abi.ts`へ準備完了、要求受付、実行完了、失敗、停止のメッセージを追加する。
- `browser-runtime.ts`の実行終了によるWorker破棄を見直し、Remote公開中は受付を維持する。通常のブラウザ単独実行は従来の終了動作を維持する。
- 1件ずつ実行する有限長キューと、実行中のtick間でイベントループへ戻る処理を用意する。同期CALL_KERNEL中は停止・通信処理もその復帰を待つ境界を維持する。

完了条件：ブラウザ側の準備・受付・終了が別の状態として表現され、登録外メソッド・不正引数を拒否できる実装が揃う。メソッド終了後も次の要求を受け付ける構造となる。ブラウザ上の実行確認は別途記録する。

実施内容：共通VMへブラウザ専用の外部呼出し・RETでの停止・結果取得・要求間GCを追加した。Remoteは大域変数を根として保持し、ホストは本体のポインターを保持しない。[browser-runtime.ts](../../../diagram/ts/python/browser-runtime.ts)の`BrowserRemoteRuntime`と[Worker](../../../diagram/ts/python/browser-vm-worker.ts)へ準備・受付・結果・失敗・停止を接続した。スカラーの範囲・上限・メッセージは[browser-abi.ts](../../../diagram/ts/python/browser-abi.ts)、C接続は[browser/host.cpp](../../../../esp32/app/diagram-control/browser/host.cpp)の仕様コメントを参照する。

専用Runtimeは第1段階の生成物からブラウザ側だけを起動する。通常のブラウザ単独実行は従来どおり終了時に破棄する。ESP32配送・Future更新・2ソースUIは第3段階以降で、同期C計算中の停止はその復帰後に処理する。

検証：Emscripten 4.0.23でVMのJS／Wasmと`assets.json`を再生成した。Webの`npm.cmd run verify`と、現在の`default_envs`（`supermini_esp32s3`）だけのPlatformIOビルドが成功。テスト・ブラウザの受付／連続呼出し／状態保持／GC／Stopの実行試験、BLE／Wi-Fi通信、Upload、実機確認は行っていない。詳細は[Web側の記録](../../build-and-test.md)と[ESP32側の記録](../../../../esp32/docs/build-and-test.md)を参照する。

### 第3段階：BLEで戻り値なしのRPCを通す

状態：実装・ビルド完了。ビルド・静的確認の結果は下記記録を参照する。ブラウザ・BLE実配送・実機確認は未実施。

目的：ESP32 → ブラウザの最小の呼出し経路を完成させる。対象は整数引数と`def ... -> None`。

主な作業：

- RPC専用の双方向配送窓口をBLEと共通通信層へ接続する。既存のセンサー通知・Status・デバッグACKへ混在させない。
- ESP32は送信データを所有するキューへ登録後、Noneを返して次へ進む。送信失敗・キュー満杯・未準備を黙って破棄しない。
- BLEの通知は要求の読出し契機として利用する場合も、未処理要求を上書きしない保持・取得・受付確認を用意する。通知受信やWrite完了とメソッド完了を区別する。
- `python-block.ts`と実行の所有者へ、ブラウザソースの解析・RPC登録情報生成、ESP32ソースの解析、ブラウザ準備・Remote登録、ESP32開始を順に行う経路を接続する。途中の失敗では開始済み資源を後片付けする。
- 通信コールバックではデータをコピーして引き渡し、ESP32のVM操作は`loop()`に集約する。切断・Stop・旧世代要求の失効はこの段階から扱う。

完了条件：通知呼出しがブラウザの完了を待たない経路、ブラウザ側のprint等による受信表示、送信エラーの通知が接続される。通常のESP32単独実行を維持する。BLE実配送・実機VMの確認はビルドと分ける。

実施内容：[rpc-protocol.ts](../../../diagram/ts/ble-wifi/rpc-protocol.ts)に中心契約を置き、専用BLE窓口・公開定義の登録・ESP32の整数要求キュー・Worker受付後の確認を接続した。ESP32はキューへコピーしてNoneを返し、ブラウザの終了は待たない。満杯・未準備・配送期限・メソッド失敗を黙って破棄せず、VMエラーまたはブラウザの表示と一組の停止へ伝える。

[PythonBlock](../../../diagram/ts/python/python-block.ts)は両ソースを個別に診断し、ESP32側のStartからブラウザ準備、公開定義の登録、ESP32コードとPC一覧の一括送信・開始を行う。[remote-session.ts](../../../diagram/ts/python/remote-session.ts)がブラウザVMを所有し、ESP32の通常終了後も通知を配送する。Stop・切断・開始失敗では両側を片付け、ESP32の停止指令は同期C計算の復帰を待たずに送る。ブラウザWorkerの解放はCの復帰後となる。

現在の操作例（実行未確認）：

1. 図にPythonBlockを2個置き、一方の実行先をブラウザ、もう一方をESP32にする。他のPythonBlockは置かない。
2. Openからブラウザ側へ[rpc-notify-browser.py](../../../public/diagram/python/rpc-notify-browser.py)、ESP32側へ[rpc-notify-esp32.py](../../../public/diagram/python/rpc-notify-esp32.py)を読み込む。一覧は既存のViteによる自動列挙を使う。
3. 対応ファームウェアのESP32へBLE接続し、ESP32側のCheck、Startを手動で操作する。ブラウザ側の出力欄へ受信値を表示する実装となっている。
4. 終了時はどちらかのStopで一組を停止する。実行中の接続・要求・Workerは保存せず、再読込や再接続で自動再開しない。

検証記録：[Web側](../../build-and-test.md)と[ESP32側](../../../../esp32/docs/build-and-test.md)を参照する。第4段階のFuture更新へは進めない。Plotly.js・Three.js連携はRPC完了後とする。

### 第4段階：共通RPC実行基盤とFutureによるスカラー結果の取得

状態：4-Aは実装・静的確認・ビルド完了（共通段階転送と結果照合・返信・期限まで接続）。4-Bは機器登録・通知とPython RPC登録転送・Result／要求Eventの生成接続、動的指紋の削除とSnapshot共通受信まで進行中、4-Cは未着手。従来の第4段階の整数Futureは4-Cとして維持し、その前に今回の通信手順の生成化・削減確認を行う。段階番号を繰り上げたり、第3段階の整数通知をFuture実装済みとして扱ったりしない。

目的：機器制御・センサー・コード転送・デバッグ等の通信を、`.proto`の宣言から実際に送受信するコードまで生成し、手書きの操作別手順を削除する。その基盤を使い、`result = browser.calc(value)`でESP32を止めず、完了後に`result.value`を取得できるようにする。最初のFutureは整数戻り値・同時未完了1件に限定する。

#### 教材としての単純化を優先する改訂方針（2026-11-28）

作業案内とコーディング規約の教材方針を本計画にも適用する。下位通信が保証する誤り検出・再送と、Startごとに両ソースを再解析して同じ生成結果から登録・転送する通常フローを利用し、それと重なる検査を削除する。実装上の誤りを想定して多重の防御を増やすことを目標にしない。

- 4-Aでは、コード・PC一覧・Snapshot・Python RPC登録の通信CRCの計算／照合と、デバッグ要求の自動再送・再送のための直前要求保持を削除する。コードとデバッグ対象の対応は実行セッション・programRevision／stopId・長さで扱う。必要な長さ・容量・受信位置、完了／エラー、切断・停止は維持する。
- 不要な検査を残すための汎用方式設定や、旧ファームウェアへの自動フォールバックは作らない。変更した通信は生成元と両側を揃え、版で非対応を拒否する。既存のバイト枠を予約領域として維持する場合も、計算や機能側の扱いは削除して生成codecへまとめる。
- 4-Bでは動的Remote署名の型情報を維持しつつ、公開定義のハッシュ計算・送信・再照合を省く。登録表と両バイトコードを一つの生成結果として保持し、動的APIの選択をその実行へ結び付ける。固定機器API／VM形式の互換性の確認は別に扱い、同じ確認を複数箇所へ置かない。
- 共通化はコード転送とPC一覧の実際の重複から始める。大きな汎用エンジンを先に作らず、短い共通の転送処理と、生成した要求・応答の接続で十分か確認する。Future・配列対応にはまだ進めない。

この改訂は、前節までの「CRC・個別の再送を維持する」という旧方針に優先する。各実装で変更した仕様は生成元と担当ソースのコメントへ記載し、本書には作業範囲と結果を記録する。

#### 第4段階で共用する分担

| 層 | 追加・変更するもの |
|---|---|
| `.proto`の宣言 | 既存service/rpcの論理的な要求・応答へ、既存フレームとの対応、応答照合・完了条件、単発要求・転送・購読の方式を追加する。標準構文に加える独自オプションの具体名・値は実装時に生成元へ記述する。 |
| 生成コード | 操作別の要求作成・送信、復号値の応答照合への接続、型付きの戻り値、サーバーの形式検査・振分け・応答／通知作成と返送。共通ランタイムの呼出しと機能ハンドラーの接続も生成する。 |
| 共通ランタイム | 有限の要求管理、要求番号、応答待ち、期限・取消・世代失効、分割・受信位置・確定の共通手順。追加の通信CRCや自動再送は持たない。既存ControlConnectionの待ち列と優先STOPを利用し、別の並行BLE待ち列を追加しない。 |
| 手書き機能 | 機器操作・計測、VMイメージ／PCの意味検証、コード採用、Snapshot作成、VM再開、FutureとGC、UI・保存・ポート反映、認証と制御権。型付きの入出力で共通通信基盤へ接続する。 |

方式は当面、単発要求、分割アップロード、Snapshot等の分割ダウンロード、通知／購読の小さな共通手順に限定する。任意のJavaScript／C++実装文字列や複雑な状態機械を独自オプションへ埋め込まず、宣言されたフィールド参照・対応表と共通規則から生成する。通常指令の既存生成処理も利用し、同じ規則を別の生成器へ重複実装しない。

既存操作の番号・UUID・HTTP窓口は原則として維持する。冗長な検査を除くために通信の意味・形式を変える場合は、対応する版を更新して両側を同時に切り替える。第4-C・第5段階で必要になる未実装の結果・配列配送は、生成元と両側を同じ段階で拡張し、必要な版・互換性をそのソースで定める。既存操作への共通サービスID／呼出しIDの追加や、コード・JPEG本体のJSON化は前提にしない。

#### 4-A：コード・PC一覧の転送方式を共通化し、削減を確認する

状態：実装・静的確認・ビルド完了。段階転送・結果照合・返信生成・期限を生成定義と共通処理へ接続し、4-A着手前より手書き総量が減少した。実転送・実機での一致は未確認。全体の削減目標は4-Bで引き続き評価する。

最後の継続作業では、結果の対応キー・完了待ち条件・確定後の値の確認を宣言から生成し、機能側の個別照合を削除した。返信の定数・予約領域も生成側で埋め、受信期限・結果待ち期限・Read間隔を生成した転送接続表へ集約した。新たな再送や通信形式の変更は加えていない。

2026-11-29の継続作業：コードとPC一覧の操作番号・固定領域・位置の単位・受付確認の差を`.proto`から生成し、小さな共通の送信手順と受信領域へ接続する。接続世代・転送ID・VM操作の担当は維持する。結果待ちの共通化も実装と削減量を確認して進め、生成器・定義・新設ファイルを含む増加を隠さない。

同日の調査で、ブラウザの型表・関数表・文字列表等の検査が複数層で繰り返され、ESP32の採用前検証とも重複していた。送信入口では転送長・対応版だけを一度確認し、詳細な意味検証はESP32へ集約する。転送用コピーも共通入口のスナップショットだけを所有し、内部で再コピーしない。

主な作業：

- `uploadBytecode()`・`sendPcList()`と、ESP32の`BytecodeReceiver::enqueue/process`・`BytecodeDebugger::handle`から、要求作成・受付照合・分割・受信順序・期限・応答作成を機能単位で切り出す。既存の画像／命令・PC検証やVM操作と、移行後に削除する通信手順を対応付ける。
- `.proto`へアップロード方式の宣言を追加する。位置のバイト／要素単位、チャンク上限、段階ごとの要求・応答、処理結果の取得時点、確定・中断時の接続先を表す。CRC方式や自動再送方式を選択する設定は追加しない。
- ブラウザの要求・応答照合、分割アップロードと、ESP32の受理・蓄積・確定通知を共通ランタイムへ集約する。生成コードがその手順と型付き機能ハンドラーを接続する。`forWireChunks()`で反復だけを共有して、BEGIN／DATA／COMMITや結果待ちを各ファイルへ残す実装から進める。
- ESP32の通信コールバックはコピー・蓄積・キューへの引渡しまでとし、コード／PC検証・確定・VM操作はloop()で行う。既存の必要な所有バッファーを受け渡し、全体コピー・無制限の要求表・不要な動的確保を追加しない。
- デバッグの自動再送と、そのための重複実行防止用の直前要求コピーを削除する。長い転送中も操作境界で待ち列を返し、PING・STOPを妨げない。
- 実接続への切替と同時に旧送信ループ・個別の応答待ち・受信分岐を削除する。旧処理を生成コードの外側へそのまま残したり、生成器の文字列へ移したりするだけでは完了としない。

完了条件：コード転送とPC一覧の両側が生成した接続と共通転送を使い、機能側に同じBEGIN／DATA／COMMIT・照合・応答作成が残らない。受付・検証後開始・中断と、削除したCRC・再送の責任範囲を静的に確認し、生成物照合と対象ビルドを完了する。下記の方法で機器側・uroa側・生成器・定義を含む増減を示し、移行前より手書き総量が減ることを確認してから4-Bへ進む。増加する場合は生成規則・共通手順・責任分担を見直し、単に対象数を増やして解消を先送りしない。実転送の一致は実通信で確認した場合だけ確認済みとする。

##### 4-A初回改善の実施記録（2026-11-28）

[AGENTS.md](../../../AGENTS.md)と[コーディング規約](../../coding-style.md)に、生徒が処理を追えるシンプルな設計を最優先し、下位通信や同じ生成結果の管理と重なる検査を省く方針を明記した。本計画の改訂後に、次の変更を実装した。

- コード一括転送、PC一覧、Snapshot、Python RPC登録表のCRC計算・送信・照合と、そのためだけのメンバーを両側から削除した。
- デバッグ要求の400msごとの自動再送、ESP32側の直前要求コピーと再送時の応答再掲を削除した。単発送信後の結果Read・期限・取消は維持する。
- `.proto`と関連ソースコメントを更新し、両側codecを再生成した。変更した通信の版を揃え、旧版への自動切替は設けていない。ブラウザとファームウェアは同時に更新する。正確な配置・版は[wire.proto](../../../diagram/rpc/wire.proto)を参照する。
- 全長・容量・受信位置、プログラム世代・停止ID、コード命令・PCの意味検証、認証と停止処理は維持した。Startは両ソースを再解析した同一生成結果から登録・転送する。

コメントと空行を除く同一範囲の集計は次のとおり。生成物と補助ファイルを除き、生成器・定義は別行と総量へ含めた。生成化1の基準JSONは変更していない。

| 手書きの区分 | 今回の変更前 | 初回改善後 | 増減 |
|---|---:|---:|---:|
| uroa側の保守対象 | 3,384 | 3,362 | -22 |
| ESP32側の保守対象 | 3,848 | 3,783 | -65 |
| 保守対象の小計 | 7,232 | 7,145 | -87 |
| `.proto`定義（uroa） | 1,260 | 1,242 | -18 |
| 生成器（uroa） | 1,028 | 1,028 | 0 |
| 生成器・定義を含む総量 | 9,520 | 9,415 | -105 |

今回の総量は105行減少したが、生成化1の8,191行より多い。これは冗長な処理の削除の効果であり、転送手順の生成化が完了したことや、当初の総量削減目標を達成したことを意味しない。

生成物13ファイルの照合、Webの型・公開ビルド・成果物確認、現在の`default_envs`のESP32ビルド、Emscripten 4.0.23によるブラウザVM再ビルドに成功した。詳細は[Webの記録](../../build-and-test.md)と[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ操作、実BLE／Wi-Fi・Upload・実機確認は行っていない。

初回改善時点の残作業（後述の継続作業で対応）：コード／PC転送のBEGIN・DATA・COMMITと結果待ち、受信側の受付・蓄積・確定通知を小さな共通手順と生成した接続へ置き換える。動的署名の型情報は必要であり、ハッシュによるAPI選択も現在は残っている。ハッシュの計算・送信・再照合を同一生成結果と実行セッションの所有へ置き換える作業は4-Bで行う。4-A全体が完了するまで4-B・Future・配列対応へ進めない。

##### 4-A継続作業の実施記録（2026-11-29）

`.proto`の`upload`宣言からコード・行PC・ステップPCの接続表を両側へ生成した。[wire-transfer.ts](../../../diagram/ts/ble-wifi/wire-transfer.ts)がBEGIN／DATA／COMMITと受付数の確認・中断・結果Readの待機を共有する。ESP32は[WireUpload](../../../../esp32/app/diagram-control/include/wire_upload.h)へ領域確保・位置と残容量の確認・コピー・COMMITの封印を集約した。旧送信ループと個別の蓄積処理を置換し、不要になったDebug Begin/Dataの復号と一覧body生成も削除した。通信の版・バイト配置は今回変更していない。仕様の正本は[wire.proto](../../../diagram/rpc/wire.proto)と担当ソースコメントを参照する。

ブラウザの詳細な型表・関数表・文字列／UTF-8検証を削除し、送信入口で長さ・対応版を一度確認する形にした。ESP32の採用前の詳細検証は維持する。PCの昇順・命令境界はCOMMIT時に一括して確認し、DATAごとの同じ検査を持たない。UI層・内部送信層の再検査とコード全体のコピーを削除し、共通入口が所有するスナップショットを内部で借用する。

次は重複しない関数範囲の、コメント・空行を除く実測値。宣言・波括弧を含み、受信関数はVM固有操作等も含む。この表だけでは新設の共通処理・生成器の費用を含まないため、総量は次の表で判定する。

| 関数 | 今回の変更前 | 継続作業後 |
|---|---:|---:|
| uroa `checkBytecodeTransfer()` | 98 | 9 |
| uroa `uploadBytecode()` | 86 | 75 |
| uroa `PythonDebugTransport.request()` | 45 | 41 |
| uroa `sendPcList()` | 33 | 15 |
| ESP32 `BytecodeReceiver::enqueue()` | 86 | 68 |
| ESP32 `BytecodeDebugger::handle()` | 149 | 104 |

全体では前回の比較対象へ、新設の共通受信ヘッダー・実装と生成器を加えた。生成化1の基準JSONは変更していない。

| コメント・空行・生成物を除く区分 | 前回改善後 | 継続作業後 | 今回の増減 |
|---|---:|---:|---:|
| uroa側の保守対象 | 3,362 | 3,286 | -76 |
| ESP32側の保守対象 | 3,783 | 3,782 | -1 |
| 保守対象小計 | 7,145 | 7,068 | -77 |
| `.proto`定義（uroa） | 1,242 | 1,263 | +21 |
| 生成器（uroa） | 1,028 | 1,080 | +52 |
| 手書き総量 | 9,415 | 9,411 | -4 |

共通ランタイムの増加126行（既存`wire-transfer.ts`の増加51行、新設ESP32ヘッダー15行・実装60行）は保守対象小計へ含めた。補助6ファイルは3,066行で変更なし。4-A着手前の生成化6と比べると、保守対象は7,232→7,068行、手書き総量は9,520→9,411行。ただし生成化1の8,191行を下回る目標は未達で、今回単独の総量減少も4行にとどまる。関数の削減だけを全体の削減として扱わない。

生成物13ファイルの照合、Webの型・公開ビルド・成果物確認、現在のdefault_envsだけのESP32ビルド、Emscripten 4.0.23によるブラウザVM再ビルドに成功した。コマンド・結果は[Webの記録](../../build-and-test.md)と[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機は未確認。

前回継続作業時点の残作業（次項で対応）：機能側にある転送ID／要求番号・プログラム世代と結果の対応、確定結果・ACKの作成、受信期限の接続を、生成した操作別の接続と短い共通処理へ整理する。メモリ／内容の所有、コード・PCの意味検証、VMの開始・再開と接続世代の照合は所有者に残す。この時点では4-Aを進行中として記録し、動的指紋・既存機器への展開の4-Bと整数Futureの4-Cには進めなかった。

##### 4-Aの結果照合・返信・期限の接続と完了判定（2026-11-29）

[wire.proto](../../../diagram/rpc/wire.proto)の結果宣言から、コード転送とデバッグのResult照合を生成した。別の転送ID／要求番号のRead値は待ち、対応するエラーは拒否し、COMMIT・必要な状態になるまで待ってから受信長・プログラム世代等を確認する。Queryは現在世代を問い合わせる操作なので、要求時の世代を一致条件へ加えない。この対応を機能側で重複記述するコードは削除した。

ESP32の通常返信とBLEの初期Read値も、生成した返信生成関数から作る。版・予約領域は生成定義、状態・値は機能本体が担当する。受信無進捗・結果待ち・Read間隔を転送宣言へまとめ、共通受信器と結果待ちが参照する。単一I/Oの期限とPC転送のフレーム上限も既存の生成定義を参照する。

この区間で`uploadBytecode()`は75→63行、`request()`は41→25行、`publishResult()`は27→20行になった。ただし、これらの減少だけで新しい定義・生成器・共通処理の費用を除外しない。コメント・空行・生成物を除く全体は次のとおり。

| 区分 | 4-A着手前（生成化6） | 前回の継続作業後 | 今回 | 今回の区間増減 |
|---|---:|---:|---:|---:|
| uroa側の保守対象 | 3,384 | 3,286 | 3,256 | -30 |
| ESP32側の保守対象 | 3,848 | 3,782 | 3,775 | -7 |
| 保守対象小計 | 7,232 | 7,068 | 7,031 | -37 |
| `.proto`定義（uroa） | 1,260 | 1,263 | 1,279 | +16 |
| 生成器（uroa） | 1,028 | 1,080 | 1,129 | +49 |
| 手書き総量 | 9,520 | 9,411 | 9,439 | +28 |

今回の区間は、照合・返信生成と期限の宣言により手書き総量が28行増加した。4-A全体では81行減少しており、本段階の「移行前より減る」は4-A着手前との比較で満たす。生成化1の8,191行を下回る全体目標は未達。現存する保守対象38ファイル（削除済みファイルも0行として比較）と全生成器・定義を含み、補助6ファイル3,066行は変更なし。基準JSONは変更していない。

完了判定：コード・PC一覧は生成接続表から共通の段階送受信を使い、結果の対応・完了・確定値照合と返信の定数も生成した処理へ移した。機能側には、転送ID／要求番号の寿命・接続世代、状態の所有、コード・PC検証、VMの開始・再開、排他と型付き値の引渡しを残す。これらを無理に一つの汎用状態機械へまとめない。4-Aを実装・静的確認・ビルドまで完了とし、4-Bへ進める状態とする。実通信の完了を意味しない。

生成物13ファイルの照合、Webの型・公開ビルド・成果物確認、現在のdefault_envsだけのESP32ビルド、Emscripten 4.0.23のブラウザVM再ビルドに成功した。既存TS 25配置・C++ 28配置は、今回の変更前と全長・フィールド位置が静的に一致した。コマンドと結果は[Webの記録](../../build-and-test.md)と[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ・実BLE／Wi-Fi・Upload・実機確認は行っていない。4-B・整数Future・配列・Python RPCのWi-Fi配送は未着手。

#### 4-B：機器・デバッグ・登録・通知を同じ生成方式へ接続する

状態：進行中。機器登録・センサー通知の型付き接続を両側へ実装し、静的確認とビルドを完了した。ブロックは型付きの登録情報と測定値だけを扱い、バイト位置・レコード長・列全体の復号／検証を生成処理へ集約した。ESP32の一覧確定・STREAM停止、機器の計測・物理量変換・UI反映は所有者に残す。動的指紋の削除とSnapshot共通受信も継続実施記録へ記載する。操作別の生成接続・振分け等は残作業として扱う。

継続作業ではPython RPCの登録転送・Result／要求Eventを既存の共通手順へ接続し、静的確認と両側ビルドを完了した。16ビットの全長・位置は生成した幅で扱い、ESP32は既存の固定登録バッファーを共通受信器へ渡す。要求の整数コピー・キュー、nonce・接続世代とWorker受付後だけのACKは維持する。その後、動的指紋による表の選択も登録と開始セッションへの結付けへ置き換えた。VMのFuture等にはまだ進めない。結果は各継続実施記録を参照する。

主な作業：

- 単発要求の生成を、要求番号・応答照合・期限・エラー変換まで接続する。既存の`PythonDebugTransport.request()`・`RpcTransport.send()`にある個別実装を共通交換処理へ置換する。要求の受付、処理の完了、通知を宣言と型で区別する。
- ESP32のデバッグ・登録等も、操作判別・形式検査・引数復号・型付き振分け・返信を生成する。機能側にはPC適用・Snapshot選択・VM再開・同じ生成結果の実行への結付け等を残す。動的署名のハッシュによる再照合を削除し、個別の操作番号分岐や返信組立てを重複記述しない。
- Snapshotの分割取得を共通ダウンロードへ接続する。チャンク選択のACK後にDataを読む順序と、取得中のstopId・revision・長さの一貫性を維持する。CRCの計算・照合は削除する。Snapshotの値タグ・文字列・GC参照の意味解釈はVMとデバッガーが担当する。
- Python RPC登録表は4-Aのアップロードを利用する。要求取得・Worker受付ACKは生成した操作と共通交換を使い、メソッド完了通知として流用しない。動的Remote署名は従来どおりPython解析結果から生成し、利用者定義を`.proto`へ手作業で重複記述しない。
- サーボの機器固有の通信接続・入力変換・受付結果を既存の生成クライアントとサービスへ集約する。機器一覧とセンサー通知は、生成した登録・復号・購読の接続から型付き値をブロックへ渡す。各ブロックに残っていた`writeDeviceInfo()`・`readStatus()`のバイト処理を通信側へ移し、UI・保存・単位変換・実機計測を機能側に残す。
- BLE／Wi-Fiの既存機器制御・転送・デバッグとWi-Fi設定の外側は共通基盤へ接続する。認証・CORS・HMAC・制御権、JPEGの取得とバッファー寿命は既存所有者が扱う。Python RemoteのWi-Fi実配送は第6段階まで未対応として維持する。
- 置換した旧アダプター・要求待ち・通知復号・受信分岐を削除し、未移行の処理を列挙する。`device_native.cpp`のVM内ローカル呼出しや機器ドライバーのI2C／PWM処理を、ブラウザとの通信コードの削減へ混算しない。

今回の継続作業は動的指紋の削除を対象とした。Pythonの型付き公開定義・両コード・登録表を同じ生成結果として所有し、RPC表をnonce・接続世代が一致する次の1回のVM開始へ結び付ける処理へ変更した。基本機器APIの互換性は従来のバイトコード内の固定ABIで確認し、登録転送へ同じ指紋を重複送信しない。登録形式を短縮するためRPC通信をversion 3へ更新して両側を揃えた。Snapshot取得・操作別振分け・Future等は今回に含めない。結果は動的指紋削除の実施記録を参照する。

Snapshot取得も既存の共通処理へ接続した。位置・長さとステップ再開の停止IDは既存の返信照合宣言から生成し、共通のResult待ちがACK確認後にDataを読んで最終領域へ1回だけコピーする。分割は既存のチャンク反復を使い、新たな汎用状態機械は作っていない。全体・チャンク上限は定義から両側へ生成する。停止ID・実行世代・取得中断と取得完了後の意味解釈はデバッガーが所有する。操作別要求の生成接続・ESP32の振分け等は別の残作業とする。結果はSnapshot共通受信の実施記録を参照する。

デバッグ要求の生成接続を代表経路として実装した。wire.protoのservice/rpcで既存の要求型・操作・PC転送との対応を宣言し、TypeScriptの要求組立て・応答の対応キーと、C++の形式検査・振分けを同じ宣言から生成する。C++は静的な呼出しで型付きの機能ハンドラーへ渡し、追加の実行時状態機械・仮想関数・受信バッファーは作っていない。要求番号・接続世代、停止ID・PC・VMの操作は所有者に残す。代表経路の型・ESP32ビルドを確認し、メモリー不足で未完だったWeb公開ビルド・成果物の静的確認も再実行で完了した。Python RPCの操作別接続等は次の一括移行の残作業とする。

##### 4-B内の進め方の改訂：最小の共通基盤を先に揃える（2026-11-29）

個別通信の小さな置換と基盤追加を交互に繰り返す進め方を改める。codecの生成だけでは、要求組立て・応答対応・サーバー振分けが手書きに残り、同じ機能の再調査・再実装が生じていた。以降は次の順序とし、第4-CのFuture等へはまだ進めない。

| 順序 | 作業 | 完了の判定 |
|---|---|---|
| 1：共通基盤を一通り接続 | 宣言から要求組立て・応答照合、共通の期限・取消・世代失効、型付きサーバー振分け・返信までつなぐ。分割転送・Snapshot受信・通知は既存の小さな共通処理を使う。デバッグを代表経路として接続する。 | デバッグの単発操作・PC転送・Snapshot選択・再開が同じ宣言と共通処理でつながり、両側ビルドを確認できる。未対応の共通要件は列挙してから次へ進む。実通信の確認状況は別に示す。 |
| 2：分野ごとにまとめて移行 | サーボ・センサー・コード転送・Python RPC・Wi-Fi設定等の残る接続を、生成定義と型付きの機能ハンドラーへまとめて移す。基盤を毎回作り直さない。既存の通信形式とI/O・VMの所有境界を保つ。 | 各分野に残る手書きの通信形式・組立て・振分けが一覧と対応し、移行した旧コードを削除できる。必要な基盤修正は共通部分として一度実施する。 |
| 3：削除と最終評価 | 未使用codec・アダプターを削除し、同じ範囲で両側・定義・生成器・共通処理の総量を比較する。 | 残す機能本体と通信処理を区別し、総量削減目標の達否と未移行を報告する。 |

現行通信で共有する汎用RPC基盤を先に完成させる。汎用化そのものが大規模化を意味するわけではない。対象は単発要求、分割送受信、通知と、それらに必要な要求生成・応答照合・形式検査・振分け・返信・期限・取消・世代失効とする。現行で使わない通信方式・動的サービス探索・複数版の互換モード等を追加せず、実際の共通処理を小さく揃える。実装の小さな変更ごとに一式の文書・行数・全ビルドを繰り返すのではなく、機能の接続が一通り揃った単位でまとめて確認・記録する。ただし型エラー等を早期発見するための必要な局所確認は行う。従来のテスト不要指定は維持する。

完了条件：機器・転送・デバッグ・登録・通知について、宣言、生成クライアント／サーバー、共通手順、型付き機能ハンドラーが一続きで対応し、各通信形式を生成元と手書きの両方で管理しない。旧実装の削除・機能別と両側の行数比較・生成器等を含む総量・残す理由を報告する。手書き総量の目標は、既存機能を維持して生成化1の基準を下回ることとする。未達の場合は未達として残し、生成物照合・ビルドだけで手書き削減の完了とは扱わない。

##### 4-B初回：機器登録・センサー通知の型付き接続（2026-11-29）

[wire.proto](../../../diagram/rpc/wire.proto)の既存レコード定義から、ブラウザの機器一覧の一括生成、センサー通知の型付き復号・検証、ESP32の一覧全件の復号・検証を生成した。ブロックの`writeDeviceInfo()`・`readStatus()`と未使用の`writeCommand()`を削除し、[FunctionBlock](../../../diagram/ts/block.ts)の`deviceInfo()`・`applyDeviceSample()`へ設定値・測定値だけを渡す形にした。サーボはCH・モードを返し、センサーの登録は基底の種別だけを使う。

通知は共通層で全件復号・検証し、DeviceConnectionで登録件数・順序を全件照合してから各ブロックへ渡す。距離の未測定値は既存のsentinel宣言から生成処理で`undefined`へ変換する。ブロックはDataView・バイト位置・予約値の再解釈を持たない。IMUの物理量変換とポート反映は処理本体として残す。旧HTTP入口の距離入力には引き続き範囲検査が必要なため、検証済みのRPC通知を反映する入口と分け、同じ値を再検査しない。

ESP32のmainには生成した登録値の一時配列を渡し、全件成功した場合だけ一覧を確定してSTREAMを停止する。失敗した一時出力は採用しない。機器ドライバー・計測周期・ARM・PWM・I2C処理は変更していない。既存通信の版・長さ・バイト位置と、登録だけでは機器を有効化しない境界は維持する。仕様の正本は生成元と[共通通知のコメント](../../../diagram/ts/ble-wifi/device-telemetry.ts)・[main.cpp](../../../../esp32/app/diagram-control/src/main.cpp)を参照する。

コメント・空行・生成物を除く同一範囲の集計は次のとおり。基準JSONは変更していない。

| 区分 | 4-B着手前 | 初回改善後 | 増減 |
|---|---:|---:|---:|
| uroa側の保守対象 | 3,256 | 3,228 | -28 |
| ESP32側の保守対象 | 3,775 | 3,748 | -27 |
| 保守対象小計 | 7,031 | 6,976 | -55 |
| `.proto`定義（uroa） | 1,279 | 1,286 | +7 |
| 生成器（uroa） | 1,129 | 1,168 | +39 |
| 手書き総量 | 9,439 | 9,430 | -9 |
| 補助ファイル（上記総量の対象外） | 3,066 | 3,064 | -2 |

サーボ・IMU・距離の3ブロック全体は514→502行で、内訳はサーボ304→303、IMU109→101、距離101→98。ESP32のmain.cpp全体は750→723行、DeviceConnectionは888→878行、ControlConnectionは442→439行、共通通知は16→13行。生成器の増加39行を含めた総量の減少は9行であり、機能ファイルだけの減少を全体の減少として扱わない。補助のFunctionBlockは815→813行。機器ドライバーは従来どおり集計対象外で、今回は変更していない。

13生成物の照合、既存TS 25配置・C++ 28配置の全長・フィールド位置の静的一致、Webの型・公開ビルド・成果物確認、現在のdefault_envsだけのESP32ビルド、Emscripten 4.0.23のブラウザVM再ビルドが成功した。手順と結果は[Webの記録](../../build-and-test.md)・[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は行っていない。

残作業：単発要求・Snapshot・Python RPC登録／要求／受付ACK、ESP32の操作別振分け、動的署名のハッシュ照合を同一生成結果と実行の所有へ置き換えること等を進める。機器固有のUI状態・入力・受付結果の接続も残りを調べて整理する。4-B全体と、生成化1の8,191行を下回る総量削減目標は未達であり、Future・配列・Python RPCのWi-Fi配送には進めていない。

##### 4-B継続：Python RPCの登録転送・Result／要求Eventの生成接続（2026-11-29）

[wire.proto](../../../diagram/rpc/wire.proto)へ既存RPC登録の転送接続とResult／要求Eventの照合条件を宣言し、コード・PC一覧と同じ[共通段階転送](../../../diagram/ts/ble-wifi/wire-transfer.ts)・[WireUpload](../../../../esp32/app/diagram-control/include/wire_upload.h)へ接続した。[rpc-protocol.ts](../../../diagram/ts/ble-wifi/rpc-protocol.ts)の専用BEGIN／DATA／COMMIT、結果Read待ち、Eventのバイト復号後の個別照合を削除した。RPCの既存16ビットの全長・位置は生成した幅から扱い、DATA／COMMIT中の失敗・取消では既存ENDで部分受信を片付ける。動的公開定義のPython解析・登録レコードの意味検証は引き続き所有者が担当する。

ESP32は既存の固定登録バッファーを共通受信器へ渡し、追加の領域確保・全体コピーを行わない。Result・EventとBLE初期Read値は生成した返信関数から作り、受付／要求配送の期限・キュー上限も定義の生成値を参照する。接続世代・nonce・操作連番、loop()でのVM操作、整数の要求キューとWorker受付後だけのACKは維持した。動的指紋のハッシュ照合は今回削除しておらず、同じ生成結果と実行の所有へ結び付ける残作業として扱う。

コメント・空行・生成物を除く同一範囲の集計は次のとおり。生成元と共通処理の拡張も含め、基準JSONは変更していない。

| 区分 | 今回着手前 | 今回改善後 | 増減 |
|---|---:|---:|---:|
| uroa側の保守対象 | 3,228 | 3,202 | -26 |
| ESP32側の保守対象 | 3,748 | 3,748 | 0 |
| 保守対象小計 | 6,976 | 6,950 | -26 |
| `.proto`定義（uroa） | 1,286 | 1,294 | +8 |
| 生成器（uroa） | 1,168 | 1,174 | +6 |
| 手書き総量 | 9,430 | 9,418 | -12 |
| 補助ファイル（上記総量の対象外） | 3,064 | 3,064 | 0 |

`rpc-protocol.ts`は119→84行、`bytecode_rpc.h/.cpp`は計368→360行、BLE本体は334→332行。共通転送は61→70行、共通受信器はヘッダー・実装の計79→89行で、16ビット位置・固定領域借用への対応分が増えた。この増加と相殺するため、ESP32側の保守対象小計は減っていない。定義8行・生成器6行の増加も含めた総量減少は12行である。4-B着手前の9,439行からは21行減ったが、生成化1の8,191行を下回る全体目標は未達。

13生成物の照合、継続利用するTS 23配置・C++ 25固定配置の全長・位置の静的一致、Webのverify、現在のdefault_envsだけのESP32ビルド、Emscripten 4.0.23のブラウザVM再ビルドが成功した。未使用になったTSの2本体用codecとC++の2復号codecを削除し、RPC BEGIN／DATAの生成元のフィールド配置は維持した。C++の固定配置の数には実行時接続表`UploadLayout`を含めない。Webの初回ビルドはVite変換中に異常終了したが再実行は成功した。詳細は[Webの記録](../../build-and-test.md)・[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、バイト列の実行比較、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は行っていない。

残作業：単発要求の作成・振分けと共通交換への接続、Snapshot取得、動的署名のハッシュ照合の置換、機器固有の入力・受付結果の接続等を進める。4-Bは進行中で、Future・配列・Python RPCのWi-Fi配送は未着手。

##### 4-B継続：動的指紋を削除し、登録を開始セッションへ結び付ける（2026-11-29）

[remote.ts](../../../diagram/ts/python/remote.ts)の公開定義・動的APIのSHA-256生成、比較用正規化、以前の指紋を受け取る未使用引数と再照合を削除した。両解析・コード・登録表は同じ生成結果として保持し、[remote-session.ts](../../../diagram/ts/python/remote-session.ts)とPythonBlockの専用Startが順に登録・転送・開始する。ブラウザRuntime／Workerへ送っていた公開定義の指紋も削除した。Pythonメソッドの型付き署名・代理型・引数検査は維持する。

[BytecodeRpc](../../../../esp32/app/diagram-control/src/bytecode_rpc.cpp)はイメージの動的指紋から表を選ぶ処理を削除し、有効な登録と同じ接続・世代の次のVM開始へRPC表を1回だけ結び付ける。登録途中・旧接続・使用済み登録・障害は拒否する。未登録の通常実行は基本表を使い、RPC登録中から通常実行へ戻す場合は先にStopする。Stop・切断で表と要求を破棄し、通常終了後の未ACK要求保持とWorker受付後だけのACKは維持した。

基本機器APIとの互換性は従来のバイトコード内の固定ABIとVMで確認する。登録転送へ基本API・動的API・公開定義の3指紋を送る処理を削除し、[wire.proto](../../../diagram/rpc/wire.proto)の登録ヘッダーを100→4バイト、固定登録領域の上限を420→324バイトへ短縮した。RPCのControl／Result／Event・登録表をversion 3へ更新したため、ブラウザとファームウェアを一緒に更新し、Pythonを再ビルド・送信する。旧版への自動切替は追加しない。通信の正本は[rpc-protocol.ts](../../../diagram/ts/ble-wifi/rpc-protocol.ts)のコメントを参照する。

コメント・空行・生成物を除く、従来と同一範囲の集計は次のとおり。基準JSONと範囲は変更していない。

| 区分 | 今回着手前 | 今回改善後 | 増減 |
|---|---:|---:|---:|
| uroa側の保守対象 | 3,202 | 3,195 | -7 |
| ESP32側の保守対象 | 3,748 | 3,736 | -12 |
| 保守対象小計 | 6,950 | 6,931 | -19 |
| `.proto`定義（uroa） | 1,294 | 1,291 | -3 |
| 生成器（uroa） | 1,174 | 1,174 | 0 |
| 手書き総量 | 9,418 | 9,396 | -22 |
| 補助ファイル（上記総量の対象外） | 3,064 | 3,033 | -31 |

保守対象の内訳は`rpc-protocol.ts` 84→77行、`bytecode_rpc.cpp` 296→286行、`main.cpp` 723→721行。補助の`remote.ts`は257→226行。従来の集計に含めない変更先も別途数え、`browser-runtime.ts`は361→358行、`browser-abi.ts`は94→93行、Workerは399行のまま、`bytecode.ts`はコメント変更だけで1,291行のままだった。今回変更した手書きソース全体では定義を含め57行減少したが、比較範囲を変えて過去の総量へ混算しない。従来範囲での生成化1の8,191行を下回る目標は引き続き未達。

13生成物を照合し、TS 23配置・C++ 25固定配置のうち、登録ヘッダーだけが短縮され、他の配置の全長・位置は変わらないことと、RPCの7ヘッダーの版が3で揃うことを静的に確認した。Webのverify、現在のdefault_envsだけのESP32ビルド、Emscripten 4.0.23のブラウザVM再ビルドも成功した。ホストのメモリー不足へは一時的な並列数・メモリー上限の調整で対応し、ビルド設定ファイルは変更していない。詳細・未確認範囲は[Webの記録](../../build-and-test.md)・[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ・実BLE／Wi-Fi・Upload・実機確認は行っていない。Snapshot取得・操作別振分け等の4-Bは進行中で、Future・配列・Python RPCのWi-Fi配送は未着手。

##### 4-B継続：Snapshotのチャンク受信・確定値照合の共通化（2026-11-29）

[wire.proto](../../../diagram/rpc/wire.proto)の既存返信宣言へ`value`・`extra`の任意照合を加え、Snapshotのチャンク位置・長さと、再開操作が消費した停止IDの照合を生成した。[debug-protocol.ts](../../../diagram/ts/ble-wifi/debug-protocol.ts)の個別照合を削除し、専用の分割ループを既存の`forWireChunks()`へ接続した。[wire-transfer.ts](../../../diagram/ts/ble-wifi/wire-transfer.ts)のResult待ちは、ACK確定後にDataを読んで指定された最終領域へコピーする。Dataの実長とACKの対応は別々に確認し、Dataのコピーが終わるまで論理要求の待ち列を保持する。

チャンクごとの中間バッファーと二重コピーを削除した。全体・チャンク上限を定義から両側へ生成し、ESP32のチャンク選択と共通VMのSnapshot長計算も同じ生成値へ接続した。停止ID・実行世代と取得中断、最後のEvent再読取り、Snapshotの値・文字列・フレームの解釈は所有者に残した。確定したEventの長さで確保して全件受信した領域の外枠を再比較する検査と、常に0へ正規化した進捗用フィールドを再検査する到達不能な条件は削除した。内部の個数・文字列長等の範囲検査は維持する。

通信のバイト配置・版は変更していない。Debug Control／Result version 2、Event version 3、Snapshot version 6、Python RPC version 3を維持する。新しい生成器・状態機械・再送機構は追加していない。CHUNK要求の組立てへの接続、ESP32の操作別振分け・Snapshot選択と返信呼出しは手書きが残り、4-Bの全生成接続を完了したとは扱わない。

コメント・空行・生成物を除く、同一範囲の集計は次のとおり。基準JSONは変更していない。

| 区分 | 今回着手前 | 今回改善後 | 増減 |
|---|---:|---:|---:|
| uroa側の保守対象 | 3,195 | 3,186 | -9 |
| ESP32側の保守対象 | 3,736 | 3,738 | +2 |
| 保守対象小計 | 6,931 | 6,924 | -7 |
| `.proto`定義（uroa） | 1,291 | 1,295 | +4 |
| 生成器（uroa） | 1,174 | 1,174 | 0 |
| 手書き総量 | 9,396 | 9,393 | -3 |
| 補助ファイル（上記総量の対象外） | 3,033 | 3,033 | 0 |

`debug-protocol.ts`は387→370行、共通転送は70→78行、ESP32のデバッガーは308→310行。補助の共通VMは1,630行のままで、上限の参照先だけを変更した。生成器・定義を含めた総量の減少は3行にとどまり、機能ファイルの17行削減だけを効果として報告しない。生成化1の8,191行を下回る目標は引き続き未達。

13生成物を照合し、既存TS 23配置・C++ 25固定配置の全長・位置が同一であることを静的に確認した。最終変更後のWeb verify、現在のdefault_envsだけのESP32ビルド、Emscripten 4.0.23のブラウザVM再ビルドも成功した。詳細と未確認範囲は[Webの記録](../../build-and-test.md)・[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、バイト列の実行比較、ブラウザ・実BLE／Wi-Fi・Upload・実機確認は行っていない。4-Bは操作別の生成接続・振分け、機器固有の入力・受付結果等が残る進行中で、Future・配列・Python RPCのWi-Fi配送には進めていない。

##### 4-B共通基盤：デバッグ要求生成とサーバー振分けの接続（2026-11-29）

[wire.proto](../../../diagram/rpc/wire.proto)の内部Debugサービスに、Query・Chunk・Clear・Executeと2種類のPC転送を宣言した。[wire-commands-generator.mjs](../../../diagram/rpc/wire-commands-generator.mjs)は要求型・操作・既存upload表から、TypeScriptの要求組立てと応答の対応キー、C++の長さ・版の検査と型付きハンドラー呼出しを生成する。転送操作は既存表を参照し、同じ操作番号を再定義していない。

TypeScriptのQueryのrevision=0、共通ヘッダーと追加引数の連結を呼出元から削除した。CHUNK・再開は全要求を直接生成し、中間の本体用codecを削除した。待ち列に置く要求はその時点のコード世代・停止IDを保持し、別の実行へ付け替えない。期限・取消・ACK後のData取得は既存共通処理を使い、要求番号と論理要求の直列化は所有者に残す。

C++の振分けは教材側の[control_rpc.generated.h/.cpp](../../../../esp32/app/diagram-control/include/control_rpc.generated.h)へ出力する。ヘッダーは宣言、実装は.cppとし、Protocolライブラリーから教材クラスへ依存させない。[BytecodeDebugger](../../../../esp32/app/diagram-control/src/bytecode_debugger.cpp)は要求番号・プログラム世代の受付と、Snapshot選択・VM再開・PCの意味検証／適用を担当する。旧handle()の操作別形式分岐・復号を削除した。追加の仮想関数・コールバック表・実行状態・受信バッファーは持たない。

コメント・空行・生成物を除く、今回着手時からの同一範囲の集計は次のとおり。基準JSONは変更していない。

| 区分 | 今回着手前 | 今回改善後 | 増減 |
|---|---:|---:|---:|
| uroa側の保守対象 | 3,186 | 3,190 | +4 |
| ESP32側の保守対象 | 3,738 | 3,720 | -18 |
| 保守対象小計 | 6,924 | 6,910 | -14 |
| `.proto`定義（uroa） | 1,295 | 1,326 | +31 |
| 生成器（uroa） | 1,174 | 1,258 | +84 |
| 手書き総量 | 9,393 | 9,494 | +101 |
| 補助ファイル（上記総量の対象外） | 3,033 | 3,033 | 0 |

`debug-protocol.ts`は370→374行、ESP32のヘッダーは54→62行、実装は310→284行。要求を生成する呼出しと型付きハンドラーの宣言は残る。共通生成器80行の追加等により、定義・生成器を含む総量は101行増えた。基盤の追加による増加を除外して削減完了とは扱わない。以降はこの基盤への接続をまとめて行い、最終的に旧接続を削除して総量を再評価する。生成化1の8,191行を下回る目標は未達。

13生成物の照合、最終変更後の型ビルド、既定環境だけのESP32ビルドが成功した。既存TSの継続22配置・C++の25固定配置は同一で、TSに加えた2つの全要求の配置は既存C++と静的に一致した。通信の版・バイト配置は維持する。Web公開ビルドは一度ホストのメモリー不足で止まったが、同日の再実行で型・公開ビルド・成果物の静的確認まで完了した。共通VMの実装と生成C++の実行コードに変更はなく、Wasmの再ビルドは行っていない。詳細は[Webの記録](../../build-and-test.md)・[ESP32の記録](../../../../esp32/docs/build-and-test.md)を参照する。テストの作成・実行、ブラウザ・実BLE／Wi-Fi・Upload・実機確認は未実施。代表経路の静的確認・ビルド記録が揃ったため、次にPython RPCや機器等の残る接続をまとめて移行する。Future等は未着手。

#### 4-A／4-Bの測定・判定方法

コメント・空行・生成コードを除く同一の数え方を使い、変更した通信関数群の重複しない範囲と、比較対象ファイル全体の両方を集計する。機能別、uroa側、ESP32側、新しい共通ランタイム、生成器、`.proto`定義を区別する。共通化に伴う新設ファイルを集計へ加え、ファイル移動・改名やコードを生成器へ移すだけで削減したことにしない。

2026-11-28に再集計した比較基準は次のとおり。生成化1の[基準JSON](rpc-generation-baseline.json)に対応するGit上のソースと、生成化6完了時のソースから算出した。基準JSON自体は変更しない。

| コメント・空行を除く範囲 | 生成化1の基準 | 生成化6完了時 |
|---|---:|---:|
| uroa側の手書き保守対象 | 3,546 | 3,384 |
| ESP32側の手書き保守対象 | 3,986 | 3,848 |
| 手書き保守対象小計 | 7,532 | 7,232 |
| 生成器 | 195 | 1,028 |
| `.proto`定義 | 464 | 1,260 |
| 手書き総量（上記小計＋生成器＋定義） | 8,191 | 9,520 |

7,232行は比較対象36ファイルの全体で、通信専用の実行文だけの値ではない。UI・機能本体・宣言・波括弧も含む。サーボ・センサーブロック514行はuroa側の3ブロックだけで、`device_native.h/.cpp`や`lib/servo/src/uroa_servo.cpp`等の機器ドライバーは対象外である。補助6ファイルは3,080→3,066行として別記する。これらの対象外・補助ファイルを変更した場合も、変更理由と行数を別欄へ出し、削減の都合で除外範囲を変えない。

コード転送752→756行、デバッグ876→875行等の従来値は機能ファイル全体の集計である。4-Aの着手時には、その中の送受信手順・共通手順・機能本体を切り分け、削除した箇所を明示する。削減率は実測後に記録し、事前に特定の割合を保証しない。第4-C以降の新機能追加と既存通信の削減は別欄で示し、両方を含む実際の手書き総量も報告する。

#### 4-C：共通基盤に整数Futureの結果配送を追加する

共通API化後の作業方針：4-A／4-Bの基盤と既存第3段階を維持して、結果・エラー・完了通知の定義を`.proto`へ追加する。要求と結果の通信型、codec、送信・受信、照合・振分けは生成コードと共通ランタイムを使い、Future専用の別の要求待ち・分割・エラー配送を手書きで追加しない。JavaScriptのPromise完了、Worker受付ACK、ESP32 VMのFuture完了を別々に扱う。

生成する部分は配送・照合・型付き結果であり、Futureの値・GC・根・スロットへの反映はVM側の機能本体として実装する。未実装のasync宣言の実行を許可する変更も、結果配送・完了反映と同時に行う。

主な作業：

- 呼出し時に要求を一度だけ発行してFutureを返す。`done`の読取りやVMのtickで同じRPCを再発行しない。NativePendingで応答まで呼出し命令を止める実装にはしない。
- 応答を接続・実行世代・要求IDで照合し、ESP32の実行ループでFutureへ反映する。値またはエラーを設定してから完了状態にする。
- FutureをVM所有の値として管理し、未完了要求が必要とする参照だけをVM内の根として保持する。完了・失敗・期限切れで要求管理の保持を解除し、利用者が保持する結果は引き続き参照できるようにする。
- 未完了／失敗時のvalue参照、不正な属性代入、同時件数超過を扱う。破棄されたFutureと再利用した管理領域を古い応答で更新しない。
- 失敗・タイムアウト・切断をFutureへ届け、ブラウザのメソッド失敗と通信失敗を識別する。正常終了後の読み直しで要求を復活させない。
- デバッガーの停止PC・Snapshot表示を確認し、Futureを通常の機器ハンドルや数値へ誤変換しない。停止中に届く応答の反映時点も定める。

4-Cの完了条件：単一RPCのPending → 成功／失敗の実装と、done確認・値取得が一貫する。結果待ちの間もESP32の別の通常処理と通信を進める構造となる。実際の継続動作・遅延応答の確認は別途記録する。

第4段階全体の完了条件：4-A・4-Bの旧通信手順削除・削減評価と、4-Cの単一整数Futureがすべて揃う。生成コードが呼ぶ共通手順と機能本体の責任をソースコメントへ反映し、両側と必要なブラウザVM資産のビルド結果を記録する。実通信・実機が未確認の場合は、その境界を維持する。

### 第5段階：数値配列・スカラー型・複数要求への拡張

状態：未着手。第4段階全体の完了後に着手する。

目的：当初の`calc(data)`に必要なデータと、上限内の複数Futureを扱う。

統合後の作業方針：引数・結果の型、dtype・shape、上限と転送方式を生成元へ反映し、第4段階の要求・応答・アップロード／ダウンロードを拡張する。配列や型ごとの手書き送受信クラス・別の分割ループは追加しない。現在のホスト型参照や既存コード転送の利用だけで、VM間の配列配送が実装済みとは扱わない。共通クライアントの同時呼出し上限、ESP32の要求キュー、VMの未完了Future数はそれぞれ別に管理する。

生成・共通化する部分：スカラー／配列の通信表現、転送単位と上限検査、分割・再構築への接続、型付き引数／結果と要求の対応付け。動的なPython署名は引き続き解析結果から生成する。手書き部分：VM値の読出し・確保・変換、GCの根と寿命、Future反映。転送中のデータ保持とコピーの責任を境界で明確にし、codecの外側へ型別の同じ通信処理を残さない。

主な作業：

- 第1段階で型解析・生成するfloat・文字列・`async ... -> None`を、実際の引数配送・完了応答へ接続する。対応範囲とエラーを引数・戻り値で揃える。
- float32・uint8の数値ndarrayを引数・戻り値へ接続する。まず1次元を通し、複数次元を今回含めるかは第0段階の選択に従う。
- dtype・shape・要素データを境界で検証し、サイズ上限・空配列・分割・再構築を扱う。VM間で参照共有せず、呼出し受付時点の内容を独立した転送データとして保持する。
- 非同期配送へ渡すコピーは必要なものに限定する。転送中の元配列変更・GC・関数終了がデータを変えないようにし、結果は受信側VMで確保する。
- 未完了数を有限の上限へ拡張し、要求とFutureを対応付ける。ブラウザ側は当初の直列実行を維持し、複数の未完了要求を並列実行と混同しない。
- 配列転送やキュー待ちが期限・通常指令・Stopを圧迫しないように配送量を制限する。重複要求は自動的に再実行せず、保持する重複判定情報にも上限を設ける。

完了条件：第4段階の共通基盤を使って数値配列RPCと複数Future、転送・結果保持・GCの解放点が接続される。新しい型ごとに要求待ち・転送手順を手書きで重複実装していないこと、生成物と機能本体の境界と追加行数を確認する。object配列・リスト・ユーザーオブジェクトの転送は未対応として明示する。メモリー量と転送時間は実測がある場合だけ報告する。

### 第6段階：Wi-Fiへ同じRPCを接続

状態：未着手。第5段階までの値・結果配送を両経路で利用できるようにする。

目的：BLEとWi-Fiで同じRemote／Futureの契約を利用する。

統合後の作業方針：第4〜5段階の生成済み操作・応答照合・転送・結果配送を、認証済みWi-FiのRead／Write／イベントへ接続する。`RemoteBleSession`等の経路選択を整理し、Remote／Futureの意味と要求管理を経路別に複製しない。Wi-Fiの実配送と`.proto`の対応経路・生成物・利用条件を同じ段階で揃える。

生成・共通化する部分：Python RPC用のHTTP／WebSocket窓口の対応、要求・結果・通知の外側の読書きと配送接続。手書き部分：既存のHMAC・Origin等の検査、制御権、接続確立・切断。機器制御・デバッグ等の既存Wi-Fi対応と、ここで追加するPython RPCの双方向配送を区別する。

主な作業：

- `robot-wifi.ts`、ESP32の`network.cpp`・`lib/wifi`へRPCの配送を追加する。HMAC認証・制御権・接続世代の照合を既存経路と揃える。
- WebSocket経路と、既存のHTTP経路を使う場合の要求取得・応答送信を接続する。HTTPで必要な継続取得は未処理要求を取りこぼさない方式とする。
- 共通のRPC API・既存アダプターを使い、Python RPCの復号・要求ID・キュー・期限・エラー処理を両経路へ接続する。共通APIのエラーをFutureの結果へ対応付ける箇所を明確にし、経路ごとにRemoteやFutureの意味を変えない。
- BLE／Wi-Fi切替で旧要求を失効させ、同じ要求を新経路へ暗黙に再送しない。再接続後は新しい実行として明示的に準備する。
- カメラHTTP、Plotly.js、Three.jsには変更を加えない。

完了条件：両経路が同じ生成済み操作と共通ランタイムを利用し、配送・照合・転送手順の経路別重複がない。両経路に実配送の実装が揃い、経路切替・切断がFutureの永久待機を残さない構造となる。HTTP／WebSocket／BLEの実通信確認はそれぞれ独立して記録する。

### 第7段階：終了・互換性・サンプルの仕上げ

状態：未着手。第4〜6段階の通信生成化と機能拡張をまとめて確認する。

目的：途中段階で対応した停止・失効処理を全経路で揃え、RPCの実装完了を判断できる状態にする。

主な作業：

- Stop、通常終了、実行エラー、再実行、どちらかのソース変更、ブロック削除、Clear、図読込、非表示、pagehide・破棄で、Remote・要求・Future・Worker・転送データの終了を揃える。ソース変更時には該当成果物とRPC登録情報の対応を再確認する。
- ESP32のトップレベル終了時に未完了要求がある場合と、ブラウザのトップレベル初期化終了後の受付寿命を区別する。古い応答で新しい実行を変更しない。
- 通知呼出しの実行失敗をブラウザ側の表示へ届ける。取消は新たな結果反映を止めるもので、実行済みの副作用を巻き戻す保証にはしない。
- 対応するVM・通信・固定APIの版を境界で確認する。動的登録と両ソースの対応は同じ生成結果・実行セッションで保証し、同じ内容を複数の指紋で再照合しない。共通`.proto`の生成物照合は開発時に行う。VM用JS／Wasmと`assets.json`を同じ生成物として更新し、古い資産の混用を防ぐ。
- 通常のESP32実行、ブラウザ単独実行、print、NumPy、数値カーネル、F9・ステップ・停止表示への影響を確認する。
- `public/diagram/python/`へ戻り値なし・整数Future・数値配列・失敗処理の教材用サンプルを、ブラウザ用とESP32用の2ソースの組で追加し、既存の一覧登録方式へ接続する。2ソースの対応は保存・復元でも維持し、実行中のFutureや接続IDは図へ保存しない。
- 生成済み通信が旧手順へ迂回する経路、未使用の生成方向、手書きの重複codec・待機・転送・応答作成を最終確認し、移行済みの旧実装を削除する。残る機能本体・ランタイム・認証・未移行の通信は個別に列挙する。
- 4-A／4-Bと同じ計測を繰り返し、uroa／ESP32・機能別・生成器・定義・共通ランタイム・生成物・補助ファイルを分けて最終値を示す。Future・配列等の機能追加分と、既存通信の削減分を区別し、手書き総量の削減目標の達否を明記する。
- 各リポジトリーのビルド記録・README等は操作と検証結果を更新し、実装仕様はソースコメントを参照させる。

完了条件：対象機能の実装、版・資産・コメント、サンプル、終了処理と通信生成化・旧実装削除・最終削減評価が揃い、残る未移行・未確認・未達項目を列挙できる。「実装・ビルド完了」と「実通信・実機確認完了」は分けて報告する。Plotly.js／Three.jsの連携はこの後に別計画で着手する。

## 5. ビルド・確認の進め方

初回の計画書作成では文書のリンク・現行ソースとの対応・差分だけを確認した。第1段階以降は各段階の実施記録に、実装と実際に実行した確認を追記する。Uploadは依頼された場合だけ行う。

実装時も従来のテスト不要指定を引き継ぎ、自動テスト・模擬テストを作成・実行しない。以下の実行確認候補は、実装を確認する際の観点として残し、実施した結果だけを記録する。

| 確認区分 | 対象・記録する境界 |
|---|---|
| 文書・ソースの静的確認 | コメントと実装の一致、リンク、型・ID対応、生成物の整合、`git diff --check`。 |
| 共通RPC APIの生成・照合 | `.proto`を変更した場合は生成器を実行し、Webと変更対象のESP32生成物を照合する。新しい実行手順の生成物も照合対象へ含め、単位・型・受付と完了・既存バイト列／窓口との静的対応を確認する。具体的なコマンドは[生成・検証記録](../../build-and-test.md)を参照する。生成物を手編集せず、配列やFutureの実配送確認とは区別する。 |
| 旧実装削除・手書き削減 | 第4段階の測定方法で同一範囲を比較し、両側・機能別・新共通ランタイム・生成器・定義・補助ファイルを報告する。新設ファイルを含む手書き総量と削除箇所を確認し、生成行数・関数数の減少やビルド成功だけで目的達成としない。 |
| Webビルド | uroaで`npm.cmd run verify`。型・公開ビルド・資産の静的確認であり、RPCの実行確認ではない。 |
| ブラウザ用VMビルド | 共通VM・`browser/host.cpp`・C公開関数を変更した段階で[ブラウザVMのビルド手順](../../../../esp32/app/diagram-control/browser/README.md)に従いJS／Wasmとマニフェストを再生成する。生成済みJS／Wasmを手編集しない。 |
| ESP32ビルド | 実行直前に`platformio.ini`の`default_envs`を読み、diagram-controlで下記コマンドを実行する。`-e`で別環境へ上書きしない。 |
| ブラウザ実行候補 | 初期化後の受付継続、2回目の呼出し、戻り値、エラー表示、Stop・再実行。ブラウザで実行していなければ未確認とする。 |
| 実通信・実機候補 | BLE／Wi-Fiごとの整数・配列RPC、結果待ち中のESP32処理継続、切断・遅延・期限切れ・旧応答、通知呼出しの順序、上限時の失敗。ビルド結果から動作済みとは判断しない。 |
| 既存機能の確認候補 | ESP32／ブラウザ単独実行、print、NumPy、カーネル、デバッグ、通常指令・センサー通知。試験を実施しない場合は静的確認の範囲を明記する。 |

```powershell
# uroaリポジトリー
Set-Location D:\usr\prj\uroa
npm.cmd run verify

# ESP32：現在のdefault_envsだけでビルドする。Uploadは含まない。
Set-Location D:\usr\prj\esp32\app\diagram-control
& C:\Users\hamad\.platformio\penv\Scripts\platformio.exe run
```

2026-11-27の静的確認時点の`default_envs`は`supermini_esp32s3`。将来の実行対象を固定する根拠にはしない。`bin/build.ps1`はUploadを含むため、ビルドだけの確認では使用しない。

各段階の完了報告には、生成した通信手順と削除した旧実装、残す手書きの理由、分類別の行数・削減の達否、変更内容と仕様コメントの場所、実行したビルドと対象、未実施のブラウザ・通信・実機確認、次段階へ残す項目を記載する。部分対応の段階をRPC全体の完了とは扱わない。

## 6. 進捗記録

各行の「未接続」はその段階を完了した時点の範囲を示す。現在のPython RPCの到達点は第3段階であり、その後の共通API化は補足行へ記録する。

| 段階 | 状態 | 実施結果 |
|---|---|---|
| 第0段階：境界・公開方法 | 完了 | 推奨案の採用をユーザーが承認。実行・配送の詳細は対応段階で具体化する。 |
| 第1段階：構文・独立解析・生成 | 実装・ビルド完了 | スカラーの専用解析・未実行成果物まで。RPC実行と2ソースUIは未接続。解析／生成の実行試験は未実施。 |
| 第2段階：ブラウザ受付・メソッド入口 | 実装・ビルド完了 | 専用Runtimeのスカラー受付、順次実行、要求間GCと停止まで。ブラウザ実行・実通信は未確認。 |
| 第3段階：BLE通知呼出し | 実装・ビルド完了 | 整数0〜1引数・None戻り値、専用BLE窓口と2ソース開始・停止を接続。サンプル1組を追加。実配送・実機は未確認。 |
| 補足：共通RPC API導入時（2026-11-28） | 呼出しAPIの実装・ビルド完了 | 導入時の範囲として`.proto`からの型・操作表と一部codecの生成、既存BLE／Wi-Fi処理への対応付けを追加し、第3段階のPython RPCも接続した。型・Web公開ビルド・生成物照合・既定環境のESP32ビルドが成功。送受信処理の生成・置換による手書き削減は未完了。実行・実通信・実機は未確認。第4〜7段階の完了には含めない。 |
| 補足：従来の生成化1〜6 | codec等の実装・ビルド完了、総量削減目標は未達 | 通常指令・既存の固定領域／レコード・JSON／経路等を生成し旧codec等を整理した。手書き保守対象7,532→7,232行に対し、生成器・定義を含む手書き総量は8,191→9,520行。通信手順の改善は第4段階へ統合する。実通信は未確認。 |
| 第4段階：共通RPC実行基盤・整数Future | 進行中 | 4-Aは実装・静的確認・ビルド完了。4-A→4-B→4-Cの全体で完了を判定する。 |
| 4-A：転送方式の共通化・削減確認 | 実装・静的確認・ビルド完了 | コード・PCの共通送受信、結果照合・返信・期限まで生成接続。手書き総量は着手前9,520→9,439行。実通信は未確認。 |
| 4-B：既存通信への展開 | 進行中 | 共通基盤を先行する順序へ改訂。デバッグ代表経路の要求生成・型付き振分けを実装し、型・ESP32ビルドを確認。Web公開ビルド・成果物の静的確認も再実行で完了。残る分野を一括移行する。 |
| 4-C：整数Future | 未着手 | 結果配送を共通基盤へ追加し、VMのFuture・GC・完了反映を接続する。 |
| 第5段階：数値配列・複数要求 | 未着手 | 共通の転送・結果配送を拡張し、型別の通信手順を重複させない。 |
| 第6段階：Wi-Fi配送 | 未着手 | 同じ生成済み操作・共通ランタイムへ認証済みWi-Fiの実配送を接続する。 |
| 第7段階：終了・互換性・仕上げ | 未着手 | 終了・資産・サンプル、旧実装削除と手書き量の最終評価を揃える。 |

2026-11-28の計画統合時は、本書だけを更新し実装には着手しなかった。その後、教材としての設計原則を作業案内・規約に明記し、本計画の改訂後に4-A初回改善のCRC・デバッグ再送削除を実装・ビルドした。転送手順の生成・共通化は引き続き4-A、既存通信への展開と動的指紋の整理は4-B、Futureは4-Cで行う。2026-11-29には接続表生成と共通段階転送・受信領域・Read待ちに加え、結果照合・返信・期限を生成定義へ接続し、4-Aを実装・静的確認・ビルドまで完了した。続いて4-Bの機器登録・センサー通知を型付き接続へ置換し、Python RPC登録転送・Result／要求Eventも生成接続した。さらに動的指紋を削除して登録を開始セッションへ結び付け、Snapshotのチャンク受信・確定値照合も共通化した。実施範囲・行数・確認結果は各実施記録を参照する。従来のビルド結果を今回の再検証として扱わず、ブラウザ・実通信・実機は未確認とする。

関連する現行の作業案内・ビルド・終了処理は、[ESP32連携ガイド](../esp32-integration.md)、[Webのビルドと確認](../../build-and-test.md)、[起動・終了](../../app-lifecycle.md)、[オブジェクト・配列対応の経緯](object-array-change-map.md)を参照する。過去のビルド・実機結果を今回のRPCの検証結果として扱わない。
