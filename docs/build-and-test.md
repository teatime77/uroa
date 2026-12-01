# ビルドと回帰テスト

## BLE接続時のINFO未送信・Read占有の修正（2026-11-30）

ESP32の移動後、ユーザーの実機ログでBLE接続・認証・Status購読・MTU交渉まで進むことを確認した。一方、ブラウザーはINFO応答確認でタイムアウトし、ESP32にはStatusのReadだけが繰り返し記録され、指令Writeがなかった。

[control-transport.ts](../diagram/ts/transport/control-transport.ts)のtickは、I/O完了を解放した直後に次のReadを開始していた。Readが取得周期以上かかると同じ窓口が毎回期限到達となり、Rpcが送信を開始できなくなる。I/O完了の周回は接続状態の更新後にRpcへ順番を渡し、処理したRead窓口はMapの末尾へ回すよう修正した。これにより送信と他のRead窓口の機会を確保する。タイムアウト値・通信形式・認証は変更していない。

最終の型ビルドと33メソッド・20生成物の照合は成功した。Web公開ビルドも、Nodeヒープ1024MiB・GOMAXPROCS=2で成功した（Vite 30.47秒）。check:distはルートと5アプリ、ローカルJS／CSS参照、92 WebGPU資産を確認した。最初のnpm起動はホストのメモリー不足で失敗したため、Nodeを直接起動して確認を分けた。768MiB設定のViteはヒープ上限へ到達した。既存のgame import混在とBinaryen外部化の警告は継続する。ログはtmp/rpc-io-fairness-typecheck.logとtmp/rpc-io-fairness-web.log。ビルド確認時点では、修正後の実機再接続は未確認だった。テスト・模擬テストは作成・実行していない。今回の変更はブラウザー側だけで、ESP32の再ビルド・書き込みは行っていない。

2026-12-01追記：ユーザーから、修正後に「実機で簡単なテストは動作しました」との報告を受けた。確認範囲はこの簡単な実機テストとし、個別の試験内容・対象機能は未記録。

## 共通Protocol・transport・Rpcと既存機能の移行（2026-11-30）

両側の対称な共通基盤を実装し、機器操作・通知、コード／PC／Snapshot／登録転送、Browser通知、Wi-Fi設定を接続した。ESP32のサービス・VM・カメラをlibへ移し、app/srcから通信実装を削除した。詳細な配置と現在行数は[完成形仕様](diagram/python/rpc-specification.md)、残る言語・VM拡張は[計画](diagram/python/rpc-implementation-plan.md)を参照する。

```powershell
node diagram/rpc/generate.mjs --check --esp32
python -B diagram/python/generate-device-api.py --check
$previousNodeOptions=$env:NODE_OPTIONS
$previousGoMaxProcs=$env:GOMAXPROCS
try {
    $env:NODE_OPTIONS=($previousNodeOptions + ' --max-old-space-size=1024').Trim()
    $env:GOMAXPROCS='2'
    npm.cmd run verify
}
finally {
    $env:NODE_OPTIONS=$previousNodeOptions
    $env:GOMAXPROCS=$previousGoMaxProcs
}
```

最終変更を含む型・Web公開ビルド・成果物の静的確認が成功した（Vite 25.07秒）。`check:dist`はルートと5アプリ、ローカルJS／CSS参照、92 WebGPU資産を確認した。gameのimport混在2件とBinaryenのNode組込み外部化の既存警告は継続する。生成物は33メソッド・20ファイルが一致し、VMの機器API生成3ファイルも移動後の場所で一致した。両リポジトリーの`git diff --check`と旧`lib/protocol-legacy`に変更がないことも確認した。ログは作業用の`tmp/rpc-web-final.log`。

共有VMのWasmは移動後の`browser/build.py`で再ビルド成功し、`public/diagram/runtime/v1`の配布資産に差分はなかった。ESP32の最終ビルド結果と使用した一時メモリー設定は[ESP32の記録](../../esp32/docs/build-and-test.md)を参照する。

テスト・模擬テストの作成／実行、ブラウザー操作、実BLE／Wi-Fi、Upload・実機確認は行っていない。共通Rpcの値・結果配送の実装と、後続のPython Future構文・VM値・Workerへの結果反映は区別する。以下の過去記録の旧配置・未実装表記は、それぞれの記録時点の状態である。

## 対称なProtocolの単体コンパイル（2026-11-30）

新しい`diagram/ts/protocol`とESP32の`lib/protocol`を実装し、次を確認した。

```powershell
node node_modules/typescript/bin/tsc --strict --target ES2022 --module ESNext --moduleResolution bundler --noEmit diagram/ts/protocol/protocol.ts
node diagram/rpc/generate.mjs --check --esp32

New-Item -ItemType Directory -Force tmp/protocol-core-build | Out-Null
$protocolCompiler = 'C:\Users\hamad\.platformio\packages\toolchain-xtensa-esp32s3\bin\xtensa-esp32s3-elf-g++.exe'
foreach ($protocolSource in @('uroa_protocol', 'protocol_codec_support', 'protocol_codec.generated')) {
    & $protocolCompiler -std=gnu++11 -Os -Wall -Wextra -Werror -I ../esp32/lib/protocol/include -c "../esp32/lib/protocol/src/$protocolSource.cpp" -o "tmp/protocol-core-build/$protocolSource.o"
    if ($LASTEXITCODE -ne 0) {
        throw "Protocol compile failed: $protocolSource"
    }
}
& $protocolCompiler -r -nostdlib tmp/protocol-core-build/uroa_protocol.o tmp/protocol-core-build/protocol_codec_support.o tmp/protocol-core-build/protocol_codec.generated.o -o tmp/protocol-core-build/protocol-core.o
```

Protocolとその依存だけのTypeScript型確認、ESP32-S3用ツールチェーンによる3ソースのオブジェクト生成と再配置可能オブジェクトへの結合に成功した。新しい7生成物を含む20生成物が一致し、旧13生成物と`lib/protocol-legacy`に変更がないことを差分で確認した。`git diff --check`も両リポジトリーで成功した。

transport・RPC本体・機能側の移行は未実施。アプリ全体・Web公開ビルド・ファームウェアの最終ビルド、テストの作成・実行、ブラウザ・BLE／Wi-Fi・Upload・実機確認は行っていない。

## RPC共通基盤：Web公開ビルドの再確認完了（2026-11-29）

前回メモリー不足で止まった、現在の作業ツリーのWeb公開ビルドを再実行した。開始前の空き仮想メモリーは約5.9GiBまで回復していた。ソース・ビルド構成は変更せず、前回と同じ一時設定で次を実行した。

```powershell
$previousNodeOptions=$env:NODE_OPTIONS
$previousGoMaxProcs=$env:GOMAXPROCS
try {
    $env:NODE_OPTIONS=($previousNodeOptions + ' --max-old-space-size=1024').Trim()
    $env:GOMAXPROCS='2'
    npm.cmd run verify
}
finally {
    $env:NODE_OPTIONS=$previousNodeOptions
    $env:GOMAXPROCS=$previousGoMaxProcs
}
node diagram/rpc/generate.mjs --check --esp32
```

型・公開ビルド・成果物の静的確認まで成功した（Vite 23.47秒）。`check:dist`でルート・5アプリの入口、ローカルJS／CSS参照、92 WebGPU資産を確認し、13生成物の照合も成功した。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続する。前回記録の公開ビルド未完了は今回解消した。確認ログは作業用の`tmp/rpc-web-completion-verify.log`。

今回はWebの再確認と文書更新だけを行い、ESP32・Wasmは再ビルドしていない。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は未実施。デバッグ代表経路の静的確認・両側のビルド記録が揃ったことと、RPC全体の移行・総量削減の完了は区別する。

## RPC共通基盤：要求生成・デバッグ振分けの代表経路（2026-11-29）

[段階別計画](diagram/python/rpc-implementation-plan.md)の4-Bの進め方を、最小基盤の接続・代表経路の確認を先行し、その後に分野ごとにまとめて移行する順序へ改訂した。[wire.proto](../diagram/rpc/wire.proto)の内部Debugサービスから、要求組立て・応答の対応キーとC++の形式検査・型付きハンドラー呼出しを生成し、Query・Snapshot選択・再開・PC転送を接続した。ライブラリーから教材への依存と仮想関数を増やさず、サーバーは教材側の生成.h/.cppへ分離した。仕様は生成元と[生成器](../diagram/rpc/wire-commands-generator.mjs)・担当ソースコメントを参照する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
$previousNodeOptions=$env:NODE_OPTIONS
try {
    $env:NODE_OPTIONS=($previousNodeOptions + ' --max-old-space-size=1024').Trim()
    npm.cmd run build:all
}
finally {
    $env:NODE_OPTIONS=$previousNodeOptions
}
```

13生成物の照合と、最終変更後の型ビルドは成功した。型ビルドの最初の通常実行ではNodeのメモリー不足が発生したが、上記の一時設定で成功した。既存TSの継続22配置とC++の25固定配置は変更前と静的に一致した。不要なTSの本体用codecを削除し、追加した全要求2配置も既存C++の位置・長さと一致した。通信の版・バイト配置は変更していない。ESP32のビルドは[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

**初回時点ではWeb公開ビルドは未完了（上記の再確認で解消）。** `npm.cmd run verify`は型確認後、Viteの変換中に`Zone Allocation failed - process out of memory`で終了した。ホストで空き仮想メモリー約0.7GBを確認した。単独Vite実行にしてGCの並列度・Go側のメモリーを抑え、Nodeの384MiB／512MiB設定でも再試行したが、ヒープ上限または異常終了で完了しなかった。プロジェクトのビルド設定は変更しておらず、最新公開成果物のcheck:distも未実施。この時点では公開ビルド確認を完了と扱わず、上記の再確認で成功を記録した。

共通VMの実装・Wasmへ含む生成C++の実行コードに変更はなく、後者の差分は空行削除のみ。Wasmの再ビルドは行っていない。テストの作成・実行、ブラウザ・実BLE／Wi-Fi・Upload・実機確認も未実施。

今回着手時から、保守対象は6,924→6,910行、定義・生成器を含む手書き総量は9,393→9,494行。共通生成器等の追加を含め101行増えており、総量削減目標は未達。基盤の確認後に残る接続を一括で移行し、旧実装を削除して再評価する。内訳と残作業は段階別計画を参照する。

## 通信簡略化4-B：Snapshot共通受信と確定値照合（2026-11-29）

[段階別計画](diagram/python/rpc-implementation-plan.md)の4-Bを継続した。[wire.proto](../diagram/rpc/wire.proto)の既存返信宣言から、チャンク位置・長さと再開時の停止IDの照合を生成した。[共通転送](../diagram/ts/ble-wifi/wire-transfer.ts)がACK確認後にDataを読み、最終受信領域へ直接コピーする。ブラウザの個別照合・分割ループ・中間コピーを削除し、全体・チャンク上限も両側の生成値へ接続した。停止世代・全件取得とSnapshotの内容解釈はデバッガーが所有する。仕様は生成元と担当ソースコメントを参照する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
$previousNodeOptions=$env:NODE_OPTIONS
$previousGoMaxProcs=$env:GOMAXPROCS
try {
    $env:NODE_OPTIONS=($previousNodeOptions + ' --max-old-space-size=1024').Trim()
    $env:GOMAXPROCS='2'
    npm.cmd run verify
}
finally {
    $env:NODE_OPTIONS=$previousNodeOptions
    $env:GOMAXPROCS=$previousGoMaxProcs
}
```

13生成物の照合と、最終変更後の型・公開ビルド・成果物確認に成功した（Vite 22.05秒、92 WebGPU資産）。前回のホストのメモリー不足を踏まえ、今回もビルド時だけ上記の一時設定を使い、ビルド構成は変更していない。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続する。TS 23配置・C++ 25固定配置の全長・位置は変更前と静的に一致し、通信の版も維持した。Emscripten 4.0.23の共通VM再ビルドも成功し、配布JS／Wasm／assets.jsonに差分はなかった。ESP32のコマンド・結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

コメント・空行を除く保守対象は6,931→6,924行（uroa -9、ESP32 +2）。定義は1,291→1,295行、生成器は1,174行で同じ、手書き総量は9,396→9,393行（3行減少）。補助ファイルは3,033行で同じ。全体削減目標は未達。CHUNK要求の生成接続・ESP32の操作別振分け等は残作業で、4-Bは進行中。テストの作成・実行、バイト列の実行比較、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は行っていない。Future・配列・Python RPCのWi-Fi配送は未着手。

## 通信簡略化4-B：動的指紋の削除と開始セッションへの結付け（2026-11-29）

[段階別計画](diagram/python/rpc-implementation-plan.md)の4-Bを継続し、Python公開定義・動的APIのハッシュ生成、転送、再照合とWorkerへ渡す指紋を削除した。公開定義・両コード・登録表は同じ生成結果から作り、ESP32は登録と同じ接続世代の次のVM開始へRPC表を1回だけ結び付ける。型付き署名と基本APIの固定ABIは維持する。生成した登録ヘッダーを100→4バイトへ短縮し、RPC通信をversion 3へ更新した。両側を一緒に更新し、Pythonを再ビルド・送信する。仕様は[remote.ts](../diagram/ts/python/remote.ts)・[rpc-protocol.ts](../diagram/ts/ble-wifi/rpc-protocol.ts)・[wire.proto](../diagram/rpc/wire.proto)のコメントを参照する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
# 今回のホストのメモリー不足に対応した一時設定。既存の環境変数は終了後に復元する。
$previousNodeOptions=$env:NODE_OPTIONS
$previousGoMaxProcs=$env:GOMAXPROCS
try {
    $env:NODE_OPTIONS=($previousNodeOptions + ' --max-old-space-size=1024').Trim()
    $env:GOMAXPROCS='2'
    npm.cmd run verify
}
finally {
    $env:NODE_OPTIONS=$previousNodeOptions
    $env:GOMAXPROCS=$previousGoMaxProcs
}
```

13生成物の照合、型・公開ビルド・成果物確認に成功した（Vite 19.36秒、92 WebGPU資産）。通常設定での初回と単独再実行は、型確認後のVite出力段階で終了コード`0xC0000409`により異常終了した。ESP32の並列ビルドにもメモリー不足が発生し、ホストの空き仮想メモリーは約2GBだった。Webの直接の終了原因は未特定だが、上記の一時設定と個別実行ではverifyが完了した。プロジェクトのビルド設定は変更していない。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続する。

TS 23配置・C++ 25固定配置を変更前と静的に照合し、登録ヘッダーだけが100→4バイトに短縮され、他の全長・位置は同一だった。RPCの7ヘッダーの版が3で揃うことも確認した。通信の互換性を実行確認した結果ではなく、旧RPC版を受け付ける変更でもない。ESP32・ブラウザVMのコマンドと結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

従来と同じ範囲の保守対象は6,950→6,931行（uroa -7、ESP32 -12）。定義は1,294→1,291行、生成器は1,174行で同じ、手書き総量は9,418→9,396行（22行減少）。補助のremote.tsは別集計で31行、範囲外のブラウザRuntime・ABIは計4行減少した。変更した手書きソース全体では57行減だが、過去の比較範囲を拡張して総量へ混算しない。集計と残作業は段階別計画を参照する。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は行っていない。4-Bの操作別振分け・Snapshot等は残作業で、Future・配列・Python RPCのWi-Fi配送は未着手。

## 通信簡略化4-B：Python RPC登録・Result／要求Eventの生成接続（2026-11-29）

[段階別計画](diagram/python/rpc-implementation-plan.md)の4-Bを継続し、Python RPC登録をコード・PC一覧と共通の段階転送へ接続した。[wire.proto](../diagram/rpc/wire.proto)の宣言から16ビットの全長・位置、Resultの対応照合、Eventの世代・空・要求・エラー判定と返信を生成する。専用の登録手順・結果待ち・個別照合を削除し、ESP32は既存の固定登録バッファーを共通受信器へ渡す。動的指紋・要求キュー・Worker受付ACKは引き続き所有者が管理する。仕様は生成元と[rpc-protocol.ts](../diagram/ts/ble-wifi/rpc-protocol.ts)等のソースコメントを参照する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

13生成物の照合、型・公開ビルド・成果物確認に成功した。継続利用するTS 23配置・C++ 25固定配置の全長・位置は静的に一致した。未使用のTS本体用2 codec・C++復号2 codecを削除し、RPC BEGIN／DATAの生成元のフィールド配置は同一。C++の固定配置数から実行時接続表`UploadLayout`は除く。バイト列の実行比較は行っていない。Emscripten 4.0.23のブラウザVM再ビルドも成功し、配布JS／Wasm／assets.jsonに差分はなかった。ESP32のコマンド・結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

Webの初回verifyは型確認後、Vite変換中に終了コード`0xC0000005`で異常終了した。原因は未特定。ソースを変えずに再実行したverifyは成功（Vite 34.02秒、92 WebGPU資産）。取消検査を連番確保前へ移して欠番を作らない最終調整後のverifyも成功した（Vite 26.25秒、92 WebGPU資産）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続する。

コメント・空行を除く保守対象は6,976→6,950行（uroa 3,228→3,202、ESP32 3,748→3,748）。生成器は1,168→1,174行、定義は1,286→1,294行、合計した手書き総量は9,430→9,418行（12行減少）。ESP32の専用処理削除は共通受信器の拡張分と相殺している。補助ファイル3,064行は同じ。4-Bは進行中で、単発要求の作成・振分け、Snapshot・動的指紋等は残る。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は行っていない。Future・配列・Python RPCのWi-Fi配送は未着手。

## 通信簡略化4-B：機器登録・センサー通知の型付き接続（2026-11-29）

[段階別計画](diagram/python/rpc-implementation-plan.md)の4-Bに着手し、機器登録の一括生成と通知の型付き復号・検証を`.proto`から生成した。ESP32も機器一覧の復号・検証を生成処理へ置換した。ブロックの旧バイト処理を削除し、設定値と検証済みの測定値を受け渡す。距離の未測定値も生成処理で`undefined`へ変換する。旧HTTP入口の検査は維持する。仕様は[wire.proto](../diagram/rpc/wire.proto)・[共通通知](../diagram/ts/ble-wifi/device-telemetry.ts)等のソースコメントを参照する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

生成物13ファイルの照合と、型・公開ビルド・成果物確認に成功した（Vite 27.59秒、92 WebGPU資産）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。既存TS 25配置・C++ 28配置の全長・フィールド位置は変更前と静的に一致した。Emscripten 4.0.23の共通VM再ビルドも成功し、JS／Wasm／assets.jsonに差分はなかった。ESP32のコマンド・結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

コメント・空行を除く保守対象は7,031→6,976行（uroa -28、ESP32 -27）。生成器・定義を含む手書き総量は9,439→9,430行（9行減少）。補助FunctionBlockは別集計で2行減少した。4-Bは機器登録・通知の初回改善までの進行中で、単発要求・Snapshot・Python RPC登録・動的指紋等は未移行。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は行っていない。Future・配列・Python RPCのWi-Fi配送は未着手。

## 通信簡略化4-A：結果照合・返信・期限の生成接続（2026-11-29）

[段階別計画](diagram/python/rpc-implementation-plan.md)の4-Aの残作業を実施した。[wire.proto](../diagram/rpc/wire.proto)の宣言から、コード転送・デバッグの結果照合とESP32の返信生成を追加した。機能側の個別照合を削除し、受信無進捗・結果待ち・Read間隔も生成した接続表へ集約した。単一I/Oの期限とPC転送の上限は既存の生成定義を参照する。仕様は生成元と担当ソースコメントを参照する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

13生成物の照合、型・公開ビルド・成果物確認が成功した（Vite 18.50秒、92 WebGPU資産）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。既存TS 25配置・C++ 28配置を変更前と静的に照合し、全長・フィールド位置は同一だった。値を実行して比較する試験は行っていない。Emscripten 4.0.23の共通VM再ビルドも成功し、配布JS／Wasm／assets.jsonに差分はなかった。ESP32の結果・コマンドは[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

今回区間の保守対象は7,068→7,031行、生成器・定義を含む手書き総量は9,411→9,439行（28行増加）。4-A着手前からは7,232→7,031行、総量9,520→9,439行で81行減少した。4-Aを実装・静的確認・ビルドまで完了とし、生成化1の8,191行を下回る全体目標は未達として残す。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機は未確認。4-B・Future・配列・Python RPCのWi-Fi配送は未着手。

## 通信簡略化4-A：共通段階転送への接続（2026-11-29）

[段階別計画](diagram/python/rpc-implementation-plan.md)の4-Aを継続した。コード・行PC・ステップPCの接続表を`.proto`から生成し、共通段階送信・結果Read待ちとESP32の共通受信領域へ接続した。ブラウザの詳細検証の重複と内部コピーを削除し、採用前の詳細検証はESP32へ集約した。仕様は[wire.proto](../diagram/rpc/wire.proto)と[共通転送](../diagram/ts/ble-wifi/wire-transfer.ts)等のソースコメントを参照する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

生成物13ファイルの照合、型・公開ビルド・成果物確認に成功した（Vite 30.70秒、92 WebGPU資産）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。Emscripten 4.0.23で共通VMと生成C++も再ビルドし、JS／Wasm／assets.jsonに差分はなかった。ESP32のコマンド・結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

コメント・空行を除く保守対象は7,145→7,068行（uroa -76、ESP32 -1）。新設共通処理126行の増加と生成器・定義も含む総量は9,415→9,411行で、4行の減少にとどまる。生成化1からの総量削減目標は未達。4-Aは照合・返信・期限の生成接続が残る進行中として記録した。テストの作成・実行、ブラウザ操作・実BLE／Wi-Fi・Upload・実機確認は行っていない。

## 通信簡略化4-A：冗長検査・再送の削除（2026-11-28）

[段階別計画](diagram/python/rpc-implementation-plan.md)を教材の単純化方針に沿って改訂した後、4-Aの初回改善を実装した。コード・PC一覧・Snapshot・Python RPC登録表の追加CRCと、デバッグの自動再送・直前要求保持を削除した。正本は[wire.proto](../diagram/rpc/wire.proto)と担当ソースのコメントを参照する。変更した通信はブラウザとファームウェアの同時更新が必要。転送手順そのものの生成・共通化、動的指紋の整理、Future等は未完了／未着手。

uroaルートで生成・照合と型・公開ビルド・成果物確認に成功した。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

13生成物の照合に成功。WebビルドはVite 39.58秒、92 WebGPU資産を含む成果物確認も成功した。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。Emscripten 4.0.23で共通VMと生成codecも再ビルドした。配布JS／Wasm／assets.jsonに差分は生じなかった。コマンド・ESP32の結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

手書き保守対象はコメント・空行を除く同一範囲で7,232→7,145行（uroa 22行、ESP32 65行減少）。定義・生成器を含む総量は9,520→9,415行。生成化1時点よりは増加しており、転送方式共通化の完了・総量削減目標達成とは扱わない。内訳は計画書へ記録した。テストの作成・実行、ブラウザ・実BLE／Wi-Fi・Upload・実機確認は行っていない。

## RPC生成化6：旧実装の整理と削減確認（2026-11-28）

[生成化計画](diagram/python/rpc-implementation-plan.md)の生成化6を実施した。生成方向の指定を[共通検査](../diagram/rpc/codec-directions.mjs)へ集約し、未使用のwire／JSON codec・検査・型・配置表を削除した。Telemetryの二重生成、Protocolの旧APIと汎用読書き、手書きの通信enum・重複定義を整理した。仕様は.protoと各ソースコメント、残す手書きと集計は計画書の実施記録を参照する。

uroaルートで以下に成功した。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

13生成物を照合し、生成化5の5通常配置＋34拡張配置を現在の.protoと静的に比較した。重複分を含む39配置で長さ・位置・幅・符号が一致した。公開32操作／購読と内部STREAMは維持した。生成codec関数の参照調査ではTS 179→53個、C++ 145→55個に減少し、残る対象関数に未参照のものはなかった。型・ソース参照の静的確認であり、codecの実行比較は行っていない。

Web最終ビルドは成功（Vite 19.68秒、92 WebGPU資産を含む成果物確認）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。Emscripten 4.0.23でも共通VMと整理後の生成C++を再ビルドし、JS／Wasm／assets.jsonは既存配布資産と同一だった。ESP32のビルド結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

手書き保守対象は今回142物理行、生成化1から累計369行減少した。生成物は生成化5から4,852行減少したが、定義・生成器を含めた総行数は生成化1より増加している。基準JSONは変更していない。生成化1〜6は実装・静的確認・ビルドまで完了し、従来の指定に従ってテストは作成・実行していない。ブラウザ・実BLE／Wi-Fi・JPEG・Upload・実機確認、Python Future・配列・Wi-Fi配送は未実施／未着手。

## RPC生成化5：既存通信への展開（2026-11-28）

[生成化計画](diagram/python/rpc-implementation-plan.md)の生成化5を実施した。機器一覧・混在通知・コード転送・デバッグ／Snapshot・Python RPCとBLE Wi-Fi設定の固定領域、JSON・HTTP経路・Wi-Fi転送窓口へ生成処理を接続した。生成元は[wire.proto](../diagram/rpc/wire.proto)・[transport.proto](../diagram/rpc/transport.proto)、状態・所有と認証の責任は各ソースのコメントを参照する。既存形式とJPEGの生配送を維持する。

uroaルートで以下を実行し、生成物13ファイルの照合、型・公開ビルド・成果物の静的確認に成功した。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

Emscripten 4.0.23でも共通VMへ生成C++を含めて再ビルドした。JSは9,771バイト、Wasmは46,474バイトで、配布資産とassets.jsonに差分は生じなかった。ESP32側のコマンドと結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

既存5配置の長さ・位置・整数幅・符号は生成化4と静的に一致した。認証、HMAC対象・counter型、転送順序・CRC・検証後開始、Worker受付ACKの意味とJPEG取得をソース差分で確認した。Web最終ビルドは成功（Vite 21.77秒、92 WebGPU資産を含む成果物確認）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。手書き保守対象は今回165物理行、基準から累計227行減少した。定義・生成物を含む総行数は増加し、内訳は計画書へ記録した。

従来の指定に従いテストは作成・実行していない。codecの実行比較・ブラウザ操作・実BLE／Wi-Fi・JPEGの取得・Upload・実機確認は未実施。現在のdefault_envsはSuperMiniであり、XIAO専用のカメラ実装は今回ビルド対象に含まれない。生成化6とPython Future・配列・Wi-Fi配送は未着手。


## RPC生成化4：サーバー振分け・応答（2026-11-28）

[生成化計画](diagram/python/rpc-implementation-plan.md)の生成化4を実施した。[device.proto](../diagram/rpc/device.proto)のサーバー対応からESP32の[型付きサービスと振分け](../../esp32/app/diagram-control/include/control_rpc.generated.h)を生成し、既存11 opcodeの受理・変換・結果通知をloop()へ接続した。main.cppの機能本体と状態取得は維持し、opcode分岐と応答作成を生成処理へ置き換えた。仕様本文は生成元と各ソースのコメントを参照する。

uroaルートで生成・照合とWebの型・公開ビルド・配布資産確認に成功した。`--esp32`は共有codecに加え、教材側のサービスヘッダーと実装も生成・照合する。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

既存5配置の長さ・位置・整数幅・符号は変更前と静的に一致した。公開32操作／購読と内部1操作は維持した。旧ソースの受理条件、未使用フィールドの扱い、応答CH、通常形式の受理時刻、優先STOPの別経路、VM操作の条件と確認順、I/O自発通知とACKの順序を静的に確認した。生成物7ファイルの照合も成功。

Webの公開ビルドは成功（Vite 33.44秒、92 WebGPU資産を含む成果物確認）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。ESP32の結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。今回の手書き物理行数は型付き機能本体・共有状態・コメントの追加で68行増加し、基準からは累計62行減少した。分類別の内訳は計画書へ記録した。

従来の指定に従いテストは作成・実行していない。ブラウザ・実BLE／Wi-Fi、受理・応答順や停止・期限の実動作、Upload・実機確認は未実施。生成化5・6、Python Future・配列・Wi-Fi配送は未着手。

## RPC生成化3：通常指令クライアント（2026-11-28）

[生成化計画](diagram/python/rpc-implementation-plan.md)の生成化3を実施した。[device.proto](../diagram/rpc/device.proto)の宣言的なCommand対応から[クライアント](../diagram/ts/ble-wifi/device-control.generated.ts)を生成し、公開9操作と内部STREAMへ接続した。要求作成・数値変換・期限・優先度とStatusの結果対応を生成し、操作別の手書き送信とRPCラッパーを削除した。機能状態のフックは[DeviceConnection](../diagram/ts/ble-wifi/device-connection.ts)、ACK・世代・待ち列は[ControlConnection](../diagram/ts/ble-wifi/control-connection.ts)が所有する。仕様は生成元と各ソースのコメントを参照する。

uroaルートで以下を実行し、両リポジトリーの生成物照合、型・公開ビルド・配布資産の静的確認に成功した。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

既存5配置の長さ・位置・整数幅・符号は変更前の生成物と静的に一致した。公開APIは32操作／購読を維持し、内部STREAMの1操作を別scopeへ定義した。操作別の要求、結果番号・未知のエラー番号、ACKとWriteの完了順、停止時の状態失効、呼出元・機能・接続世代の照合をソースで確認した。取消は共通exchangeの境界で確認し、開始済みの機器処理を中断しない。

Webの公開ビルドは成功（Vite 21.79秒、92 WebGPU資産を含む成果物確認）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。ESP32は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。手書き保守対象は生成化2から50物理行、基準時点から累計130物理行減少した（コメント・空行を含む）。定義・生成器・生成物を含む総行数は増加している。

従来の指定に従いテストは作成・実行していない。ブラウザ、実BLE／Wi-Fi、優先順・取消・期限・再接続の実動作、Upload・実機確認は未実施。サーバーの振分け等を扱う生成化4以降とPython Future・配列・Wi-Fi配送は未着手。

## RPC生成化2：Command／Status codecの置換（2026-11-28）

[生成化計画](diagram/python/rpc-implementation-plan.md)の生成化2を実施した。[device.proto](../diagram/rpc/device.proto)から、実際に使う方向のTS／C++ codecと通常形式の検査を生成し、[共通通信層](../diagram/ts/ble-wifi/control-connection.ts)とESP32の指令復号へ接続した。TSのcodecは[別の生成ファイル](../diagram/ts/ble-wifi/device-rpc-codec.generated.ts)へ分けた。旧手書きcodecとStatusの重複読出しを削除し、未使用のC++書込み関数を生成対象から除外した。契約は生成元と各ソースのコメントを参照する。

uroaルートで以下を実行し、両リポジトリーの生成物照合、型・公開ビルド・配布資産の静的確認に成功した。

```powershell
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

既存の5配置について、変更前の生成物と長さ・フィールド位置・整数幅・符号が一致することを静的に確認した。Commandの通常受理条件、優先STOPの別判定、速度値のビット列と単位変換、Statusの未知の結果番号を保持する扱いをソースで照合した。最終Webビルドは成功（Vite 24.06秒、92 WebGPU資産を含む成果物確認）。game import混在2件とBinaryenのNode分岐外部化の既存警告は継続。ESP32の結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

手書き保守対象は基準JSONと同じ集計で80物理行減少した。定義・生成器・生成物は別集計で、総行数が減ったという意味ではない。従来の指定に従いテストは作成・実行せず、codecの実行比較、ブラウザ・実BLE／Wi-Fi・Upload・実機確認は未実施。生成化3以降とPython Future・配列・Wi-Fi配送は未着手。

## .protoからの機器RPC API生成（2026-11-28）

呼出し契約の正本を[device.proto](../diagram/rpc/device.proto)と[options.proto](../diagram/rpc/options.proto)へ置き、[generate.mjs](../diagram/rpc/generate.mjs)でTypeScriptの型・32操作/購読・5固定長配置とC++の番号・配置・書込みを生成する。仕様本文と既存形式への対応範囲は定義と各ソースのコメントを参照する。[機器接続](../diagram/ts/ble-wifi/device-connection.ts)が既存処理へ対応付け、サーボ・センサー・Python・Wi-Fi設定・カメラの呼出元を共通APIへ移した。

uroaルートで実行する。通常のWebビルドは生成物を照合し、不一致なら生成し直すまで失敗する。隣接するESP32への書込みは`--esp32`で明示する。生成済みC++を保存するため、ESP32だけを取得したビルドではNode.jsやProtobufは不要。

```powershell
npm.cmd run generate:rpc
npm.cmd run check:rpc
node diagram/rpc/generate.mjs --esp32
node diagram/rpc/generate.mjs --check --esp32
npm.cmd run verify
```

既存のprotobuf.js 7.6.6を生成時の依存として明示した。今回のオフラインnpm installはキャッシュ不足で失敗したため、既存の同版とlockfileのパッケージ記録を維持してルートの直接依存を追加した。`npm.cmd ls protobufjs --depth=0`で一致を確認した。新規のクリーンインストールは未確認。

生成物の両リポジトリー照合、Webの型・公開ビルド・成果物確認に成功。既存のgame import混在2件とBinaryenのNode分岐外部化の警告は継続。ESP32のビルド結果は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

従来のテスト不要指定に従い、テストは作成・実行していない。生成codecの実行比較、RPCの取消・期限・満杯・優先順・再登録、ブラウザ操作、実BLE/Wi-Fi、JPEG、Upload・実機確認は未実施。指紋は生成物の整合用で、既存INFOへ相手との指紋交換を追加したものではない。Python RemoteのFuture・配列・Wi-Fi配送は引き続き未対応。

## RPC 第3段階：BLE整数通知と2ソース開始（2026-11-27）

[PythonBlock](../diagram/ts/python/python-block.ts)からブラウザ用・ESP32用の各1個を選び、独立した診断と生成、ブラウザ準備、公開定義の登録、ESP32の一括送信・開始へ接続した。ESP32は戻り値なし・整数0〜1引数の要求を所有キューへコピーして次へ進み、[remote-session.ts](../diagram/ts/python/remote-session.ts)がWorkerの受付後に確認する。通常終了後も通知を配送し、停止・切断・開始失敗では一組を片付ける。通信の正本は[rpc-protocol.ts](../diagram/ts/ble-wifi/rpc-protocol.ts)。Future・配列・Wi-Fi配送、Plotly.js・Three.jsは後続段階。

Openで選べる[rpc-notify-browser.py](../public/diagram/python/rpc-notify-browser.py)・[rpc-notify-esp32.py](../public/diagram/python/rpc-notify-esp32.py)を追加した。既存の公開Pythonフォルダーのignore規則にはこの2ファイルだけ例外を追加し、Viteの既存自動一覧へ接続した。操作は[計画書](diagram/python/rpc-implementation-plan.md)の第3段階に記載した。

`npm.cmd run build:all`と`npm.cmd run verify`の型・公開ビルド・成果物の静的確認が成功。既存のgame import混在2件とBinaryenのNode分岐外部化の警告は継続。共通VMのNativeCallへ呼出しIDを追加したため、Emscripten 4.0.23でブラウザVMを再生成し、JS 9,771バイト・Wasm 46,474バイトと対応するSHA-256を反映した。ESP32側は[ビルド記録](../../esp32/docs/build-and-test.md)を参照する。既存のバイトコードversion 7/8・転送version 1と基本機器APIのID・指紋は維持し、RPC登録表とRPCコードには合成した指紋を使う。

従来のテスト不要指定に従い、テストは作成・実行していない。サンプルの解析・生成の実行試験、ブラウザの開始・print・連続呼出し・停止・通常実行、BLE実配送・切断・期限・満杯時、Upload・実機確認は未実施。第4段階へは進めず、commit・pushは行っていない。

## RPC 第2段階：ブラウザVM受付（2026-11-27）

[BrowserRemoteRuntime](../diagram/ts/python/browser-runtime.ts)から、第1段階の生成物のブラウザ側だけを起動する専用経路を追加した。初期化後のVM・公開オブジェクト・イメージを保持し、[Worker](../diagram/ts/python/browser-vm-worker.ts)でスカラー要求を順次実行する。共通VMのブラウザ専用入口で最外RETを止め、結果コピー後に大域を残して一時値を回収する。準備完了・受付・結果・失敗・停止を分離し、通常のブラウザ単独実行の終了動作は維持する。仕様は[browser-abi.ts](../diagram/ts/python/browser-abi.ts)と各処理のコメントを参照する。ESP32との通信、ESP32側のFuture更新、2ソースUI、Plotly.js・Three.js連携は未接続。

Emscripten 4.0.23でVMを再生成し、JSは9,771バイト、Wasmは46,463バイトとなった。`assets.json`の実バイト数・SHA-256も更新した。`npm.cmd run build:all`と`npm.cmd run verify`の型・公開ビルド・配布資産の静的確認に成功。既存のgame import混在2件とBinaryenのNode分岐外部化の警告は継続。ESP32リポジトリーでも現在の`default_envs`（`supermini_esp32s3`）だけでビルド成功を確認した。変更箇所を整形し、コメント・リンク・差分を確認した。

テスト不要指定に従い、テストは作成・実行していない。RPC生成物の実行、ブラウザの初期化・連続呼出し・引数／戻り値・状態保持・GC・停止・エラー終了、通常実行の再確認、実BLE／Wi-Fi、Upload・実機確認は未実施。ビルド成功はこれらの動作確認を意味しない。

## RPC 第0・1段階：方針決定と独立した解析・生成（2026-11-27）

[段階別計画](diagram/python/rpc-implementation-plan.md)の第0段階で推奨案の採用を確認し、第1段階のフロントエンドを追加した。[remote.ts](../diagram/ts/python/remote.ts)からブラウザ／ESP32の2ソースを個別に解析し、ブラウザの公開定義から代理・Future型と未実行の生成物を作る。構文・型・生成の契約は各ソースのコメントを正本とする。通常のStart・転送用の生成入口はRPC解析結果を拒否する。2ソースのUI、ブラウザVMのRPC受付、BLE／Wi-Fi配送、Future更新、配列転送は後続段階。Plotly.js・Three.jsの連携は行っていない。

uroaルートで`npm.cmd run build:all`と`npm.cmd run verify`が成功し、型・公開ビルド・配布資産の静的確認を完了した。既存のgame import混在2件とBinaryenのNode分岐外部化の警告は継続。リンク・差分・空白も確認した。

従来のテスト不要指定に従い、テストは作成・実行していない。RPCサンプルの解析・生成や構文再生成の実行試験、ブラウザ、通信、VMの実行・GC・Futureの実動作は未確認。ESP32ソース・バイトコードの命令形式・機器API生成物・配布用VM資産は変更せず、ファームウェアビルド・Upload・実機確認も行っていない。

## ブラウザVMのprint接続（2026-11-27）

`print("hello world")`がチェックを通る一方、StartでNativeUnavailable（14）となる報告に対応した。[ブラウザ用ホスト](../../esp32/app/diagram-control/browser/host.cpp)へ文字列1引数・None戻り値のprintを登録する。nativeIdとAPI指紋は同じPythonAnalysisからWorkerへ渡し、VMは開始・呼出し時に指紋を照合する。生成済み機器APIとそのIDは変更していない。Workerは長さ付きUTF-8を文字列へコピーし、改行を付加してtick終了時に出力を転送する。PythonBlockは到着したprint出力を保持し、正常終了時にはその後ろへ大域変数の値を表示する。

Emscripten 4.0.23によるVM再ビルドに成功。VMのJSは9,347バイト、Wasmは43,346バイトとなり、assets.jsonのSHA-256と一緒に配布先へ反映した。`npm.cmd run verify`の型・公開ビルド・配布資産の静的確認に成功。既存のgame import混在とBinaryenのNode分岐外部化の警告は継続。従来のテスト不要指定に従い、ブラウザでのprint・改行・連続実行・エラー時の出力保持の実行試験は行っていない。ESP32向けのビルド・Upload・実機確認は未実施。

## コンパイルWorkerの準備待ちと進捗通知（2026-11-27）

ユーザーから「CをWebAssemblyへコンパイルしています」のまま変化しない報告があった。[コンパイルWorker](../diagram/ts/python/browser-kernel-worker.ts)で、受信処理の登録より先にBinaryenの非同期初期化を待つ構成を修正した。Binaryenを要求受信後の動的importに変更し、受信設定後にreadyを通知する。[実行所有処理](../diagram/ts/python/browser-runtime.ts)はreadyを待ってから要求を送る。進捗通知は完了応答と区別し、資産取得・展開、成果物照合、wcc実行、Binaryen初期化・最適化・出力の段階を表示する。Workerの通信エラーと、準備・コンパイル待ちの取消も待機元へ伝える。計算用WorkerのC実行を中断する処理は追加していない。

`npm.cmd run verify`の型・公開ビルド・成果物の静的確認に成功。コンパイルWorker本体は約225KBとなり、約14.8MBのBinaryenは要求処理中に別モジュールとして読み込む構成になった。配布資産のハッシュ照合も成功。従来のテスト不要指定に従い、ブラウザでの症状の再現・再実行、Cカーネルの実行試験は行っていない。実際に停止していた段階は未確認であり、追加した進捗表示で切り分ける。

## ブラウザVMのpublic資産読込み修正（2026-11-27）

ユーザーのブラウザ実行で、Vite開発サーバーがpublic配下のpython-vm.mjsへの動的importを拒否した。[実行Worker](../diagram/ts/python/browser-vm-worker.ts)を修正し、JSとWasmを静的資産として取得してSHA-256を照合する。JSはBlob URLから読み込み、EmscriptenにはwasmBinaryと絶対URLを返すlocateFileを渡す。初期化終了時にはBlob URLを解放する。詳細は該当処理の仕様コメントを参照する。

`npm.cmd run verify`の型・公開ビルド・成果物の静的確認に成功。既存のgame import混在とBinaryenのNode分岐外部化の警告は継続。差分・空白・リンクを確認した。従来のテスト不要指定に従い、ブラウザでの再実行とカーネルの実行試験は行っていない。VMとコンパイラーの生成済み資産は変更していない。

## 数値カーネル 第7段階：ブラウザへの組込み（2026-11-27）

[ブラウザ実行の所有処理](../diagram/ts/python/browser-runtime.ts)、[コンパイルWorker](../diagram/ts/python/browser-kernel-worker.ts)、[実行Worker](../diagram/ts/python/browser-vm-worker.ts)と[共通VMのブラウザ用ホスト](../../esp32/app/diagram-control/browser/README.md)を追加した。PythonBlockで「ブラウザ」を選び、StartからC生成・wcc・Binaryen・VM実行・結果表示を接続する。カーネル付きのブラウザ専用入口はversion 8、既存ESP32向け入口はversion 7を使う。Colab用ホストとESP32へのカーネル組込みは後回しとした。契約は各ソースの仕様コメントを正本とする。

固定コミットのwcc資産・標準ライブラリーのビルドと、Emscripten 4.0.23による共通C++ VMのWasmビルドに成功。VM用Wasmは42,886バイト、JSは9,134バイト、wccfiles.zipは163,911バイト。これらの長さとSHA-256をassets.jsonに記録した。ブラウザ用Workerは遅延読込みする。公開ビルドのコンパイルWorkerは約15.1MB、実行Workerは約209KBであり、通信量・初回時間・実行性能は未計測。

固定依存とロックファイルを更新し、28パッケージのライセンス・告知を生成した。`npm.cmd run verify`の型・公開ビルド・成果物の静的確認に成功。静的確認にはWorker、固定版、VMとコンパイラー資産のハッシュ、ライセンスの配置を含む。既存gameのimport混在警告2件に加え、BinaryenのNode専用分岐にあるnode:moduleの外部化警告が出る。ソース上、この分岐はglobalThis.process.versions.nodeがある場合だけ使う。

従来の指定に従いテストは作成・実行していない。ブラウザのUI操作、Cカーネルのコンパイル・数値実行試験、停止・再実行の実行試験、性能計測、ESP32のPlatformIOビルド・Upload・実機確認は未実施。ブラウザ用ホストの共有VM変更は__EMSCRIPTEN__の条件付き経路で、ESP32へのカーネル登録は追加していない。

## 数値カーネル 第4段階：中間表現・C生成（2026-11-27）

[型付き中間表現](../diagram/ts/python/kernel-ir.ts)と[共通C・登録情報の生成](../diagram/ts/python/kernel-c.ts)を追加した。1要素関数、要素ループの公開ラッパー、到達するスカラーヘルパー、集合ハッシュとマニフェストを生成する。[開発用入口](../diagram/ts/python/parser.ts)からIR・C・登録情報を表示できる。仕様とAPIの使用例は各ソースのコメントを参照する。VMの実行接続は後続工程であり、既存バイトコードversion 7の生成入口ではカーネルを含むプログラムを引き続き拒否する。

uroaルートで`npm.cmd run build:all`と`npm.cmd run verify`に成功し、型・公開ビルド・成果物を静的に確認した。既存gameのimport混在警告2件は残る。差分・空白と文書リンクを確認した。従来の指定に従いテストは作成・実行していない。生成処理・ハッシュの実行試験、生成Cのコンパイル・実行、ブラウザー操作、ESP32ビルド・Upload・実機確認は未実施。ESP32のC++ソースは変更していない。

## 数値カーネル 第3段階：構文・型解析（2026-11-27）

`@kernel`・型注釈・`launch()`を構文木と意味解析へ接続した。カーネル本体とスカラーヘルパーの制約、配列の読書きモード、launchの引数を静的に診断する。仕様の正本は[カーネル解析](../diagram/ts/python/kernel.ts)と[意味解析](../diagram/ts/python/semantic.ts)のコメント。C生成・実行接続は後続段階のため、[コード生成入口](../diagram/ts/python/bytecode.ts)でカーネルを含むプログラムを拒否する。バイトコードversion 7とESP32のソースは変更していない。

uroaルートで`npm.cmd run verify`の型・公開ビルド・成果物の静的確認に成功。既存gameのimport混在警告2件は残る。差分・空白と文書リンクを確認した。従来の指定に従いテストは作成・実行していない。診断の実行試験、ソース再生成のラウンドトリップ、ブラウザー操作、C/Wasm実行、ESP32ビルド・Upload・実機確認は未実施。

## Python VMのGC簡略化（2026-11-25）

[コンパイラー](../diagram/ts/python/bytecode.ts)へメインループの回収点と根の範囲を追加し、[VM](../../esp32/app/diagram-control/src/bytecode_vm.cpp)の再帰マークと[ヒープ](../../esp32/app/diagram-control/src/bytecode_heap.cpp)のスイープへ整理した。C++の根登録、確保中のGC・再試行、GC統計と本体IDを削除した。本体のSnapshot転送・展開を削除し、既存のスカラー・文字列・フレーム表示は維持する。仕様の正本と変更先は[共有文書](diagram/python/object-array-change-map.md)から参照する。

API生成器を実行し、JSON・C++の`--check`一致確認に成功した。`npm.cmd run verify`の型・公開ビルド・成果物の静的確認は成功。既存gameのimport混在警告2件は残る。ESP32は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)のとおりsupermini_esp32s3だけでビルドした。

バイトコードversion=7、API schema・呼出し規約=6、stringPolicyVersion=3、Snapshot=6とABI指紋へ更新した。Webとファームウェアを更新し、Pythonバイトコードを再生成・再送信する。文書リンク・コメント・差分を確認した。テストは作成・実行せず、ブラウザー、Upload、通信、VM実行、回収・GC時間の実機確認は未実施。commit・pushは行っていない。

## オブジェクト・NumPy対応 第5段階：object配列（2026-11-25）

`np.empty(..., dtype=object)`と`np.object_`を[意味解析](../diagram/ts/python/semantic.ts)・[コード生成](../diagram/ts/python/bytecode.ts)から[NumPyのC++実装](../../esp32/app/diagram-control/src/numpy_native.cpp)へ接続した。要素型の推論と統合、None初期化、参照格納・GC探索、共有・循環・配列要素を含むSnapshotと表示を更新した。Noneの属性・メソッド呼出し前の検査も追加した。実装範囲と正本の参照先は[段階一覧](diagram/python/object-array-change-map.md)にまとめた。

uroaルートで`C:\Users\hamad\.platformio\penv\Scripts\python.exe -B diagram/python/generate-device-api.py`を実行してJSON・C++を更新し、`--check`の生成物一致確認は成功。`npm.cmd run verify`の型・公開ビルド・成果物の静的確認は成功し、既存gameのimport混在警告2件は残る。ESP32は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)のとおりsupermini_esp32s3だけをビルドした。

バイトコードversion=6・本体型表・API schema/呼出し規約=5・Snapshot=5とABI指紋を更新した。文字列規約・モジュール定義・Control/Event・転送フレームの版は維持する。Webとファームウェアを更新し、Pythonバイトコードを再生成・再送信する。

文書リンク・コメント・差分を確認した。ユーザー指定によりテストは作成・実行していない。型推論・構文・意味診断の実行試験、READMEの例の実行、ブラウザー、Upload、転送、VM実行、共有・循環の回収と実機GC時間は未確認。全5段階の実装を接続した段階で止め、commit・pushはユーザーが行う。

## オブジェクト・NumPy対応 第4段階：数値NumPy配列（2026-11-25）

float32・uint8のzeros/emptyと、実行時shape・全軸添字・属性・lenを[意味解析](../diagram/ts/python/semantic.ts)・[コード生成](../diagram/ts/python/bytecode.ts)から[NumPyのC++処理](../../esp32/app/diagram-control/src/numpy_native.cpp)へ接続した。GCから数値データを探索せず、関数・引数・戻り値・メンバーで本体を共有する。対応範囲・既定値・初期化・変換の正本は各ソースコメント、現在地は[段階一覧](diagram/python/object-array-change-map.md)を参照する。

uroaルートで`C:\Users\hamad\.platformio\penv\Scripts\python.exe -B diagram/python/generate-device-api.py`を実行し、JSON・C++を再生成した。`--check`の一致確認と、`npm.cmd run verify`の型・公開ビルド・成果物の静的確認は成功。既存gameのimport混在警告2件は残る。ESP32の確認は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)のとおりsupermini_esp32s3だけで行った。

バイトコードversion=5・本体型表・API schema/呼出し規約=4・Snapshot=4とABI指紋を更新した。文字列規約・モジュール定義・Control/Event・転送フレームの版は維持する。Webとファームウェアを更新し、Pythonバイトコードを再生成・再送信する。

文書リンク・ソースコメント・差分を確認した。ユーザー指定によりテストは作成・実行していない。構文・意味診断の実行試験、ブラウザー、Upload、転送、VM実行、配列・GCの実機動作と時間は未確認。object配列の第5段階へは進めず、commit・pushはユーザーが行う。

## オブジェクト・NumPy対応 第3段階：オブジェクト・メソッド（2026-11-24）

ユーザークラス・コンストラクタ・メソッド・属性アクセスを[意味解析](../diagram/ts/python/semantic.ts)と[コード生成](../diagram/ts/python/bytecode.ts)からESP32 VMへ接続した。既存recordのGC参照化、文字列保持、共有・循環を含むSnapshotと表示も更新した。変更箇所と残りの段階は[共有文書](diagram/python/object-array-change-map.md)、仕様の正本は各ソースのコメントを参照する。

uroaルートで`C:\Users\hamad\.platformio\penv\Scripts\python.exe -B diagram/python/generate-device-api.py`を実行し、JSON・C++を再生成した。`--check`の生成物一致確認と`npm.cmd run verify`の型・公開ビルド・成果物の静的確認は成功。既存gameのimport混在警告2件は残る。ESP32は[別リポジトリーの記録](../../esp32/docs/build-and-test.md)のとおりsupermini_esp32s3だけでビルドした。

バイトコード・API呼出し規約・文字列規約・SnapshotとABI指紋を更新したため、Webとファームウェアをそろえ、Pythonバイトコードを再生成・再送信する。ユーザー指定によりテストは作成・実行していない。構文・意味診断の実行試験、ブラウザー、Upload、転送、VM実行、実機GC動作・時間は未確認。NumPy実行の第4段階へは進めず、commit・pushはユーザーが行う。

## オブジェクト・NumPy対応 第2段階：ヒープ管理・GC基盤（2026-11-24）

ESP32側へGCヒープとVMの根登録を追加した。実装・ビルド結果・未確認の範囲は[ESP32の記録](../../esp32/docs/build-and-test.md)、GC採用後の全5段階と変更箇所は[共有文書](diagram/python/object-array-change-map.md)を参照する。実装済み仕様はESP32のソースコメントを正本とする。

今回uroa側は文書だけを更新し、リンク・記述・差分を確認した。TypeScript・API宣言・生成物は変更せず、Webビルドは行っていない。ユーザー指定によりテストは作成・実行せず、第3段階へは進めない。

## オブジェクト・NumPy対応 第1段階：共通定義・構文解析（2026-11-24）

[device.pyi](../diagram/python/device.pyi)にNumPyの宣言を追加した。定義の解析は[module_api.py](../diagram/python/module_api.py)、JSONの検証と引数対応は[module-api.ts](../diagram/ts/python/module-api.ts)を参照する。[syntax.ts](../diagram/ts/python/syntax.ts)・[parser.ts](../diagram/ts/python/parser.ts)にクラス宣言、キーワード引数、複数添字を追加した。クラスとNumPy関数の実行は未実装として、意味診断によりコード生成を止める。

`C:\Users\hamad\.platformio\penv\Scripts\python.exe -B diagram/python/generate-device-api.py`でJSON・C++を再生成し、`--check`の一致確認が成功した。API指紋を更新したため、使用時にはWeb側の定義とファームウェアをそろえ、Pythonバイトコードを再生成・再送信する。`npm.cmd run verify`で型・公開ビルド・成果物の静的確認が成功した。既存のgameに関するimport混在警告2件は残る。ESP32のビルドは[別リポジトリーの記録](../../esp32/docs/build-and-test.md)を参照する。

ユーザー指定によりテストは作成・実行していない。構文解析・意味診断の実行試験、ブラウザー操作、Upload、通信、VM・実機確認は行っていない。第2段階へは進めず、ユーザーのレビューとcommit・pushを待つ。

## Python VMの旧形式削除・形式解釈の共通化（2026-11-24）

意味解析済みの生成入口へ統一し、バイトコード版1・2と旧Event／Snapshotの受信を削除した。現行の参照先は[バイトコード案内](diagram/python/bytecode.md)、今後のオブジェクト・NumPy対応の変更先は[変更箇所一覧](diagram/python/object-array-change-map.md)を参照する。新しいオブジェクト・配列機能そのものは今回追加していない。

`npm.cmd run verify`でTypeScript・公開ビルド・成果物の静的確認が成功した。既存のgameに関する動的／静的import混在の警告2件は残る。文書リンクと両リポジトリーの差分も確認した。ESP32は[別リポジトリーの確認記録](../../esp32/docs/build-and-test.md)のとおり、`default_envs = supermini_esp32s3`だけでビルドした。

ユーザー指定によりテストは作成・実行していない。Upload、ブラウザー操作、BLE／Wi-Fiでの転送、VM実行、実機の確認は行っていない。

## Pythonのabs追加（2026-11-19）

宣言は[device.pyi](../diagram/python/device.pyi)、仕様は[生成スタブのinvokeFloatUnary](../../esp32/app/diagram-control/src/device_api.generated.cpp)、生成元は[device_api_cpp.py](../diagram/python/device_api_cpp.py)を参照する。`C:\Users\hamad\.platformio\penv\Scripts\python.exe diagram/python/generate-device-api.py`でJSONとC++を再生成し、`--check`による一致確認は成功した。既存IDを維持してabsを33に登録し、ABIハッシュを更新した。

ESP32のdefault_envs（supermini_esp32s3）だけでビルド成功。コマンドとメモリー量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)を参照する。テストは作成・実行せず、Webビルド・他ボード・Upload・ブラウザー操作・VMからのabs実行と実機確認は行っていない。

## Python数値関数8個の追加（2026-11-19）

API宣言は[device.pyi](../diagram/python/device.pyi)、生成と標準関数への接続は[device_api_cpp.py](../diagram/python/device_api_cpp.py)、単項・二項の数値関数と小数部だけを返すmodfの仕様は[生成スタブのinvokeFloatUnary／invokeFloatBinary](../../esp32/app/diagram-control/src/device_api.generated.cpp)を参照する。`C:\Users\hamad\.platformio\penv\Scripts\python.exe diagram/python/generate-device-api.py`でJSONとC++を再生成し、`--check`による一致確認は成功した。既存の数値IDは維持し、追加分を25〜32に登録した。API追加でABIハッシュを更新したため、JSONとファームウェアをそろえてバイトコードを再ビルド・送信する。

ユーザー指定のESP32 default_envs（supermini_esp32s3）だけでビルド成功。コマンドとメモリー量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)へ記載した。テストは作成・実行せず、Webビルド・他ボード・Upload・ブラウザー操作・VMからの関数実行と実機の戻り値確認は行っていない。

## ネイティブスタブの共通化と数学関数の直接接続（2026-11-19）

生成・命名・標準関数への接続は[device_api_cpp.py](../diagram/python/device_api_cpp.py)、三角関数の仕様は[生成スタブのinvokeFloatUnary](../../esp32/app/diagram-control/src/device_api.generated.cpp)を参照する。`C:\Users\hamad\.platformio\penv\Scripts\python.exe diagram/python/generate-device-api.py`で再生成し、`--check`による一致確認は成功した。公開JSON・数値ID・ABIハッシュは変更なし。

ユーザー指定のESP32 default_envs（supermini_esp32s3）だけでビルド成功。コマンドとメモリー量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)へ記載した。テストは作成・実行せず、Webビルド・他ボード・Upload・ブラウザー操作・VMからの三角関数呼出しと実機確認は行っていない。

## VM開始表示と実行進捗（2026-11-18）

PythonBlockのStart完了時に取得済みの実行状態を開始受付で上書きする処理を修正した。状態表示は[python-block.ts](../diagram/ts/python/python-block.ts)、Event v2のPC・命令数・VMエラーの通信仕様は[debug-protocol.ts先頭](../diagram/ts/ble-wifi/debug-protocol.ts)、ブラウザーの[Python VM]ログは[device-connection.ts](../diagram/ts/ble-wifi/device-connection.ts)を参照する。

ユーザー指定のESP32 default_envs（supermini_esp32s3）だけでビルド成功。コマンドとメモリー量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)へ記載した。両リポジトリーの差分チェックは成功。Webビルド・他ボード・模擬/単体/ブラウザーテスト・Upload・実機確認は未実施で、モーターが動かない実機の原因は未確定。


## BLE送信時の切断診断（2026-11-18）

切断理由・画面非表示時の切断表示は[device-connection.ts](../diagram/ts/ble-wifi/device-connection.ts)、転送段階・最終op/sequence・送信サイズ・例外のログは[control-connection.tsのsendBytecode()](../diagram/ts/ble-wifi/control-connection.ts)を参照する。既存の非表示時切断とタイムアウト方針は維持した。

ESP32のResult同時更新を修正し、default_envsのsupermini_esp32s3だけでビルド成功。コマンドとメモリー量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)を参照する。両リポジトリーの差分チェックは成功。Webビルド・他ボード・模擬テスト・Upload・実BLEでの安定性は未確認で、ユーザー報告の切断原因の確定結果ではない。


## Python一括転送と最終状態確認（2026-11-18）

送信・受信・開始の共通仕様は[bytecode-transfer.ts先頭](../diagram/ts/ble-wifi/bytecode-transfer.ts)、PythonBlockの開始と状態監視は[python-block.ts](../diagram/ts/python/python-block.ts)を参照する。

ユーザー指定に従いビルドはESP32の`default_envs = supermini_esp32s3`だけを実行し、成功した。コマンドとメモリー量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)に記載する。両リポジトリーの差分チェックは成功。Webの型・公開ビルド、他ボード、模擬・単体・ブラウザーテスト、Upload、実BLE/Wi-Fi・速度・停止/切断時の実動作は未確認。


更新日: 2026-11-10。公開用ビルドはuroaルートのTypeScript・Viteビルドに統一する。既存の5アプリ回帰テストは `tests/test.py` に置く。

## サーボ角度範囲の拡張（2026-11-10）

Webの入力検査は[DeviceConnection::moveAngle()](../diagram/ts/ble-wifi/device-connection.ts)、表示は[ServoMotorBlock](../diagram/ts/hardware/servo.ts)、受付範囲とパルス換算の正本は[ESP32のconfig.h](../../esp32/app/diagram-control/include/config.h)の仕様コメントを参照する。ローカルのsin波Pythonサンプルは位相と間隔を維持して振幅を更新した。同サンプルの保存先は既存のGit除外対象。

`npm.cmd run verify`でTypeScript・公開ビルド・成果物の静的確認が成功した。既存gameのimport併用警告2件は継続。ESP32は`default_envs`のみでビルドし、結果は[同リポジトリーの検証記録](../../esp32/docs/build-and-test.md)に置く。テスト・Upload・ブラウザー操作・実BLE／Wi-Fi・実機の回転角と端点確認は行っていない。

## Pythonのsin・cos・tan（2026-11-10）

API宣言は[device.pyi](../diagram/python/device.pyi)、単位・精度・不正値と生成APIの分担は[生成スタブのinvokeFloatUnary](../../esp32/app/diagram-control/src/device_api.generated.cpp)を参照する。

uroaルートで`C:\Users\hamad\.platformio\penv\Scripts\python.exe diagram/python/generate-device-api.py`を実行し、JSONとC++の3成果物を再生成した。`--check`による一致確認と`npm.cmd run verify`は成功し、配信されたdevice-api.jsonのSHA-256は生成元と一致した。既存gameのimport併用警告2件は継続。ESP32は`default_envs`だけでビルドし、結果は[同リポジトリーの検証記録](../../esp32/docs/build-and-test.md)に置く。テスト・Upload・ブラウザー操作・実BLE／Wi-Fi・VMからの三角関数実行と実機の戻り値確認は行っていない。

## Pythonのtime（2026-11-10）

API宣言は[device.pyi](../diagram/python/device.pyi)、起点・精度・VMとの分担は[DeviceNative::function_time](../../esp32/app/diagram-control/src/device_native.cpp)を参照する。ユーザー指定により既存のfloat32を維持した。

初回実装ではuroaルートで`C:\Users\hamad\.platformio\penv\Scripts\python.exe diagram/python/generate-device-api.py`を実行し、JSONとC++の3成果物を再生成した。`--check`による一致確認と`npm.cmd run verify`は成功した。既存gameのimport併用警告2件は継続。ESP32ビルドの結果は[同リポジトリーの検証記録](../../esp32/docs/build-and-test.md)に置く。テスト・ブラウザー操作・実BLE／Wi-Fi・実機の戻り値確認・Uploadは行っていない。

同日、ユーザー指定で経過時間へ変更した。宣言のコメントを更新し、シグネチャを維持した3成果物の`--check`は成功した。ESP32は`default_envs`だけでビルドし、結果は上記の検証記録に追記した。今回のWeb公開ビルド・テスト・実機確認は行っていない。

## BLE接続後のWi-Fi設定認証（2026-11-06）

ESP32の認証開始は[uroa_ble.cpp](../../esp32/lib/ble/src/uroa_ble.cpp)、Not pairedの案内は[robot-wifi.ts](../diagram/ts/ble-wifi/robot-wifi.ts)を参照する。ユーザー指定により確認は`xiao_esp32s3`のビルドだけとし、成功した。コマンドとメモリー量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)に置く。テスト・uroaのビルド・Upload・WindowsのペアリングとWi-Fi接続の実機確認は行っていない。

## Pythonの再開・ステップ操作（2026-11-06）

要求・ACK・停止ID・PC表・停止理由の正本は[debug-protocol.ts](../diagram/ts/ble-wifi/debug-protocol.ts)、同一生成のステップ用PCは[bytecode.ts](../diagram/ts/python/bytecode.ts)、操作と取消・所有権は[PythonBlock](../diagram/ts/python/python-block.ts)、アイコンの有効化は[debugger-view.ts](../diagram/ts/python/debugger-view.ts)、VM制御は[bytecode_vm.cpp](../../esp32/app/diagram-control/src/bytecode_vm.cpp)を参照する。

変更した7ソースをTypeScript Compiler APIの`noEmit`で静的確認し、型診断は0件。ESP32はこの会話で指定された`esp32dev`だけをビルドし、結果は[ESP32の検証記録](../../esp32/docs/build-and-test.md)に置く。差分・空白・追加リンクも静的確認した。テストは作成・実行せず、公開ビルド・Upload・ブラウザー操作・実BLE／Wi-Fi・再帰・ループ・ネイティブ待機・取消・再送・最大PC表とSnapshotの実機確認は行っていない。

## Pythonデバッグ情報の右側パネル（2026-11-06）

エディタと右側パネルの配置・最大化は[python-block.ts](../diagram/ts/python/python-block.ts)、操作アイコン・各情報欄・スクロール・数値表記は[debugger-view.ts](../diagram/ts/python/debugger-view.ts)の仕様コメントを参照する。

変更した2ソースをTypeScript Compiler APIの`noEmit`で静的確認し、型診断は0件。差分・空白・追加リンクも確認した。テストは作成・実行していない。公開ビルド・ESP32ビルド・ブラウザーでの配置やスクロールの確認は実行していない。

## PythonBlockのOpen・Download（2026-11-06）

読込・ファイル名・ダウンロードの契約は[python-block.tsのopenSource()・downloadSource()](../diagram/ts/python/python-block.ts)、選択画面と取得の取消は[source-dialog.ts](../diagram/ts/python/source-dialog.ts)、一覧の開発時配信・ビルド時出力は[vite.config.tsのdiagramFileListPlugin()](../vite.config.ts)を参照する。

uroaルートの`npm.cmd run verify`が成功し、TypeScript・公開ビルド・配信成果物を静的確認した。`dist/diagram/python-list.json`は`a.py`・`b.py`を含み、配信された両ファイルの内容も生成元と一致した。既存gameのimport併用警告2件は継続。テストは作成・実行していない。ブラウザーでの選択・取消・ファイル名表示・prompt・ダウンロード・保存復元は未確認。

## 共通接続APIの名称整理（2026-11-06）

共通窓口は[device-connection.ts](../diagram/ts/ble-wifi/device-connection.ts)のDeviceConnection／DeviceConnectionState／DeviceConnectionPhase、共有インスタンスはdiagramDevice、ブロックはDeviceConnectionBlockへ改名した。保存型の互換と機能別の責任は同ソースの仕様コメントを参照する。参照元・表示・サンプル・アイコン・ESP32の参照文書を更新し、作業中のデバッガ変更は保持した。

ユーザー指定に従い、ビルドはESP32のesp32devだけで成功した。結果は[ESP32の検証記録](../../esp32/docs/build-and-test.md)に記載する。uroaはTypeScript Compiler APIのnoEmitでdiagramの46ソースを静的確認し、型診断0件。公開ビルド・npmのverify・テストは実行していない。ブラウザー表示、旧図の読込み・新規保存、実BLE／Wi-Fi、Uploadは未確認。

## Pythonブレークポイントとデバッグ表示（2026-11-06）

同一コンパイルのバイナリとデバッグ情報は[bytecode.ts](../diagram/ts/python/bytecode.ts)、行指定の検証は[debug-info.ts](../diagram/ts/python/debug-info.ts)、停止時の最大化・購読・失効は[PythonBlock](../diagram/ts/python/python-block.ts)、大域・局所・構造体・Call Stack・全スロットの表示は[debugger-view.ts](../diagram/ts/python/debugger-view.ts)、通信形式は[debug-protocol.ts](../diagram/ts/ble-wifi/debug-protocol.ts)を正本とする。

ユーザー指定に従い、ビルドはESP32のesp32devだけで成功した。コマンドと使用量は[ESP32の検証記録](../../esp32/docs/build-and-test.md)を参照する。uroaはTypeScript Compiler APIの`noEmit`で変更した7ソースの静的な型診断0件を確認した。公開ビルド・`npm.cmd run verify`は実行せず、テストも作成・実行していない。両リポジトリーの差分・空白・更新リンクも静的確認した。

ブラウザーのF9・自動最大化・Call Stack選択、実BLE／Wi-Fi、構造体・動的文字列・再帰の実機表示、切断・取消・通信期限・最大Snapshotの通信時間と動的RAM、Uploadは未確認。

## プログラム・VM・デバッグ通信のBLE／Wi-Fi共通化（2026-11-05）

プログラム転送の共通契約は[bytecode-transfer.ts](../diagram/ts/ble-wifi/bytecode-transfer.ts)、デバッグの共通契約は[debug-protocol.ts](../diagram/ts/ble-wifi/debug-protocol.ts)、通信経路・待ち列は[control-connection.ts](../diagram/ts/ble-wifi/control-connection.ts)、PythonBlockとの連携は[python-block.ts](../diagram/ts/python/python-block.ts)を参照する。両経路で同じPC一覧・Snapshot取得APIを使い、F9の行からPCへの変換・変数画面・再開／ステップの追加は今回の範囲に含めない。

`npm.cmd run verify`は成功し、TypeScript・公開ビルド・配信成果物を静的確認した。既存gameの動的／静的import併用警告2件は継続。ESP32はユーザー指定によりesp32devだけをビルドし、結果は[ESP32の検証記録](../../esp32/docs/build-and-test.md)に記載する。テストは作成・実行していない。ブラウザー操作、実BLE／Wi-Fi、認証・切断・切替・取消・最大プログラム／Snapshotの通信時間と空きRAM、VM・機器出力の実動作、Uploadは未確認。

## 機器一覧のWi-Fi対応（2026-11-05）

機器一覧の形式は[device-telemetry.ts](../diagram/ts/ble-wifi/device-telemetry.ts)、共通の配送・完了範囲は[control-connection.tsのsendDeviceInfo()](../diagram/ts/ble-wifi/control-connection.ts)、Wi-Fi接続時の登録は[device-connection.ts](../diagram/ts/ble-wifi/device-connection.ts)、HTTP／WebSocketの送信は[robot-wifi.ts](../diagram/ts/ble-wifi/robot-wifi.ts)を参照する。

uroaルートの`npm.cmd run verify`は成功し、TypeScript・公開ビルド・配信成果物の静的確認を完了した。既存gameの動的／静的import併用警告2件は継続。ESP32はユーザー指定によりesp32devだけをビルドし、結果は[ESP32の検証記録](../../esp32/docs/build-and-test.md)に記載する。テストは作成・実行していない。ブラウザー操作、実BLE／Wi-Fi、空一覧・上限・認証エラー・切断時の実動作、STREAM再開、Uploadは未確認。

## 通常指令・通知の共通層抽出（2026-11-05）

共通の待ち列・ACK・通知検証は[control-connection.ts](../diagram/ts/ble-wifi/control-connection.ts)、GATT配送は[ble-control-transport.ts](../diagram/ts/ble-wifi/ble-control-transport.ts)、Wi-Fi配送は[robot-wifi.ts](../diagram/ts/ble-wifi/robot-wifi.ts)、ESP32の配送・接続照合は[control_transport.h](../../esp32/app/diagram-control/include/control_transport.h)を参照する。

uroaルートの`npm.cmd run verify`は成功し、TypeScript・公開ビルド・配信成果物の静的確認を完了した。既存gameの動的／静的import併用警告2件は継続。ESP32はユーザー指定によりesp32devだけをビルドし、結果は[ESP32の検証記録](../../esp32/docs/build-and-test.md)に記載する。テストは作成・実行せず、ブラウザー操作、実BLE／Wi-Fi、切替・切断・ACK期限超過・STREAMの実動作、Uploadは未確認。

## PythonデバッガのBLE通信（2026-11-05）

通信・停止値の共通仕様は[debug-protocol.ts](../diagram/ts/ble-wifi/debug-protocol.ts)、送信API・購読例は[device-connection.tsのsendBreakpoints()](../diagram/ts/ble-wifi/device-connection.ts)を参照する。F9の行番号から命令PCへの変換、変数・Call Stackの画面表示、再開・ステップ操作は後続実装。現段階の通信APIには命令PCを渡す。

uroaルートで`npm.cmd run verify`を実行し、型・公開ビルド・配信成果物を静的確認する。ESP32は[同リポジトリーの記録](../../esp32/docs/build-and-test.md)に従ってesp32devだけをビルドする。ユーザー指定によりテストは作成・実行しない。実BLE、旧ファームウェア接続、タイムアウト・切断・世代変更、最大件数／Snapshotの通信時間・空きRAM、VM停止・機器出力の実機動作、Uploadは未確認。

`npm.cmd run verify`とESP32のesp32devビルドは成功した。既存gameのimport併用警告2件は継続。両リポジトリーの`git -c core.whitespace=cr-at-eol diff --check`と、更新したREADME・設計・検証記録のローカルリンク確認も成功した。

## Pythonエディタの行ブレークポイント表示（2026-11-05）

操作・描画・解除の仕様は[highlight-editor.tsのtoggleBreakpoint()](../diagram/ts/python/highlight-editor.ts)、読込との連携は[python-block.ts](../diagram/ts/python/python-block.ts)を参照する。静的確認はuroaルートの`npm.cmd run verify`で行う。ユーザー指定によりテストは作成・実行しない。ブラウザーでのF9・IME・選択範囲・スクロール・編集による解除は未確認。ESP32側の変更・ビルドは行わない。

`npm.cmd run verify`は成功し、型・公開ビルド・配信成果物を静的確認した。既存gameのimport併用警告2件は継続。既存CRLFを許可した`git -c core.whitespace=cr-at-eol diff --check`も成功した。

## Pythonのglobal文（2026-11-05）

構文木・構文解析・意味解析・コード生成にglobal文を追加した。宣言の適用範囲と検査の共通契約は[global-scope.tsの仕様コメント](../diagram/ts/python/global-scope.ts)、束縛は[semantic.ts](../diagram/ts/python/semantic.ts)、大域変数の命令生成は[bytecode.ts](../diagram/ts/python/bytecode.ts)を参照する。

静的確認はuroaルートの`npm.cmd run verify`で行う。ユーザー指定によりテストは作成・実行しない。構文解析・診断・生成関数の実行、ブラウザー・BLE・実機の動作は未確認。ESP32側の変更・ビルドは行わない。

`npm.cmd run verify`は成功し、型・公開ビルド・配信成果物を静的確認した。既存gameのimport併用警告2件は継続。既存CRLFを許可した`git -c core.whitespace=cr-at-eol diff --check`も成功した。

## Pythonのsleep（2026-11-05）

API宣言は[device.pyi](../diagram/python/device.pyi)、待機・再開・取消の仕様は[DeviceNative::function_sleep](../../esp32/app/diagram-control/src/device_native.cpp)を参照する。uroaルートで`python diagram/python/generate-device-api.py`を実行してJSONとC++の3成果物を再生成し、`--check`で生成物の一致を静的確認する。Windowsでは既存の`C:\Users\hamad\.platformio\penv\Scripts\python.exe`を使用する。配信成果物は`npm.cmd run verify`で確認する。

ESP32の確認手順は[ESP32の検証記録](../../esp32/docs/build-and-test.md)を参照する。従来のユーザー指定に従い、テストは作成・実行せず、ファームウェアはesp32devだけをビルドする。ブラウザー・実BLE・実機の待機／再開・Uploadは未確認。

3成果物の`--check`、`npm.cmd run verify`、両リポジトリーのCRLFを許可した差分確認は成功した。公開成果物のdevice-api.jsonと生成元のSHA-256も一致した。既存gameのimport併用警告2件は継続。

## PythonBlockのチェックと診断表示（2026-11-05）

チェックボタン・Startとの連携と表示の契約は[python-block.tsの仕様コメント](../diagram/ts/python/python-block.ts)、描画・マウス／文字カーソルへの追従は[highlight-editor.ts](../diagram/ts/python/highlight-editor.ts)、表示範囲への変換は[editor-diagnostics.ts](../diagram/ts/python/editor-diagnostics.ts)を参照する。静的確認はuroaルートの`npm.cmd run verify`で行う。ユーザー指定によりテストは作成・実行しない。ブラウザーの波線・tooltip・入力操作・チェック結果・実BLE・実機実行は未確認。ESP32側の変更・ビルドは行わない。

`npm.cmd run verify`は成功し、TypeScript・公開ビルド・配信成果物を静的確認した。既存gameのimport併用警告2件は継続。既存CRLFを許可した`git -c core.whitespace=cr-at-eol diff --check`も成功した。

## Python意味解析の診断蓄積（2026-11-05）

意味解析と生成器の契約を変更した。診断・型推論の回復・コード生成の制約は[semantic.tsの仕様コメント](../diagram/ts/python/semantic.ts)、生成前の検査は[bytecode.ts](../diagram/ts/python/bytecode.ts)を参照する。静的確認はuroaルートの`npm.cmd run verify`で行う。ユーザー指定によりテストは作成・実行しない。解析関数の実行・診断内容・ブラウザー・BLE・実機は未確認。問題箇所の画面表示とESP32側の変更は行わない。

`npm.cmd run verify`は成功し、型・公開ビルド・配信成果物の静的確認を完了した。既存gameのimport併用警告2件は継続。既存CRLFを許可した`git -c core.whitespace=cr-at-eol diff --check`も成功した。

## PythonBlockの構文ハイライト（2026-11-05）

構文ハイライトを追加した。実装・対応範囲・PythonBlockとの分担は[highlight-editor.tsの仕様コメント](../diagram/ts/python/highlight-editor.ts)を参照する。静的確認はuroaルートの`npm.cmd run verify`で行う。ユーザー指定によりテストは作成・実行せず、ブラウザーでの描画・入力操作は未確認。ESP32側の変更・ビルドは行わない。

`npm.cmd run verify`は成功し、TypeScript・公開ビルド・配信成果物を静的確認した。既存gameのimport併用警告2件は継続。既存CRLFを許可した`git -c core.whitespace=cr-at-eol diff --check`も成功した。

## PythonBlock（2026-11-05）

編集・実行用ActionBlockを追加した。UI・保存・転送済みコードの再利用・取消とVM指令の契約は[python-block.tsの仕様コメント](../diagram/ts/python/python-block.ts)を参照する。ESP32側の開始・停止は[main.cpp](../../esp32/app/diagram-control/src/main.cpp)、ビルド手順は[ESP32の検証記録](../../esp32/docs/build-and-test.md)を参照する。

uroaルートで`npm.cmd run verify`を実行し、TypeScript・公開ビルド・配信成果物の静的確認を行う。従来のユーザー指定に従い、模擬・単体・ブラウザーテストは作成・実行しない。ブラウザーの編集操作、実BLE、UploadとVMの実機実行は未確認。

最終ソースで`npm.cmd run verify`は成功した。既存gameの動的／静的import併用の警告2件は継続。SVGのXML構文と公開成果物への同一内容のコピーを確認した。両リポジトリーの差分は既存CRLFを許可した`git -c core.whitespace=cr-at-eol diff --check`で確認した。

## Python機器スタブ生成・ESP32接続（2026-11-05）

uroaルートで`python diagram/python/generate-device-api.py`を実行し、JSONと、別リポジトリーesp32の`device_api.generated.h/.cpp`を同時に生成する。生成後の一致確認は`--check`、JSONだけを生成する場合は`--json-only`。出力先の変更は`--output`・`--cpp-header`・`--cpp-source`で指定する。生成・変換の仕様は[生成プログラム](../diagram/python/generate-device-api.py)と[変換処理](../diagram/python/device_api_cpp.py)を参照する。

ビルドはユーザー指定によりESP32の`esp32dev`だけを確認する。結果と未確認範囲は[esp32の検証記録](../../esp32/docs/build-and-test.md)を参照する。テストは作成・実行しない。TypeScriptはコメント更新だけのためnpmビルドは行わない。

## ESP32 VMの構造体・ネイティブ呼出し（2026-11-04）

別リポジトリーの[VM](../../esp32/app/diagram-control/src/bytecode_vm.cpp)をversion=3へ対応させた。呼出し規約・スタブの登録API・実行制限はVM先頭コメント、PlatformIOビルドと未確認範囲は[esp32の検証記録](../../esp32/docs/build-and-test.md)を参照する。機器スタブ本体と生成登録表は後続作業。

uroa側は関連する仕様コメントの更新だけを行い、TypeScriptの実装は変更していない。テストはユーザー指定により作成・実行しない。

## Pythonバイナリversion=3のBLE転送・受信（2026-11-04）

diagramの「a.pyを送信」を意味解析付きのバイナリ生成へ接続し、[転送チェック](../diagram/ts/ble-wifi/bytecode-transfer.ts)とESP32の[BytecodeReceiver](../../esp32/app/diagram-control/src/bytecode_receiver.cpp)を更新した。通信・検証・保持とVMの境界はそれぞれの先頭コメントを参照する。VM本体は変更していない。

uroaは`npm.cmd run verify`、ESP32は`app/diagram-control`でPlatformIOの`supermini_esp32s3`・`esp32dev`・`xiao_esp32s3`を明示してビルドする。書込みを行う`bin/build.ps1`は今回使わない。テスト・Upload・実BLE・実機実行は行わない。

`npm.cmd run verify`とESP32の3環境のビルドは成功した。初回のPlatformIOはユーザーキャッシュの書込み制限で停止し、権限を付けた再実行で完了した。既存gameの動的／静的import併用の警告2件は継続。ビルド成功を実BLE通信やVM実行の確認とは扱わない。

## 構造体・機器APIのバイトコード生成（2026-11-04）

[bytecode.ts](../diagram/ts/python/bytecode.ts)へ意味解析結果を指定したバイナリ生成を追加した。開発用の`testPython()`はアセンブリとバイナリの16進表示までを行う。入口・形式・命令・制約はbytecode.ts先頭コメントを参照する。

静的確認はuroaルートで`npm.cmd run build:all`、公開ビルドと成果物確認は`npm.cmd run verify`を使う。ユーザー指定によりテストは作成・実行しない。生成関数の実行・ブラウザーでの確認も行っていない。BLE通信・ESP32の受信器・VMは今回の作業対象に含めない。

`npm.cmd run verify`のTypeScript参照ビルド、Vite公開ビルド、成果物の静的確認は成功した。既存gameの動的／静的import併用の警告2件は継続。

## 構造体・機器APIのアセンブリ生成（2026-11-04）

API定義を変更した場合は`python diagram/python/generate-device-api.py`でJSONを再生成する。TypeScriptの静的確認は`npm.cmd run build:all`、公開ビルド・成果物確認は`npm.cmd run verify`を使う。今回JSONも再生成した。

この段階では開発用の`testPython()`を意味解析結果を渡したアセンブリ表示まで実装した。同日のバイトコード生成の追加は上の節を参照する。入口・スロット配置・呼出し規約・命令の仕様は[bytecode.tsの先頭コメント](../diagram/ts/python/bytecode.ts)を参照する。C++スタブ・VMは後続の範囲。

ユーザー指定によりテストは作成・実行しない。アセンブリ生成の実行、ブラウザー、BLE、実機の動作確認は行っていない。

`npm.cmd run verify`は成功し、TypeScript・Vite公開ビルド・成果物の静的確認を完了した。配信用device-api.jsonと生成元のSHA-256一致も確認した。既存gameの動的／静的import併用の警告2件は継続。

## Pythonの名前解決・型推論（2026-11-04）

追加した[semantic.ts](../diagram/ts/python/semantic.ts)と呼出し元の静的確認には、uroaルートで`npm.cmd run build:all`を使う。公開ビルドと成果物の静的確認は`npm.cmd run verify`。API・対応範囲・制限はsemantic.ts先頭コメントを参照する。

従来の指定に従い、テストは作成・実行しない。ビルドと、ブラウザーでのAPI定義読込み・意味解析・BLE送信・実機実行は区別する。

`npm.cmd run verify`のTypeScript参照ビルド、Vite公開ビルド、成果物の静的確認は成功した。既存gameの動的／静的import併用の警告2件は継続。意味解析の実行・ブラウザー・BLE・実機の確認は行っていない。

## Python機器インターフェースのJSON生成（2026-11-04）

uroaルートからPython 3.8以降で実行する。追加パッケージは不要。

```powershell
python diagram/python/generate-device-api.py
```

入力は[device.pyi](../diagram/python/device.pyi)、出力は[device-api.json](../public/diagram/device/device-api.json)。通常の生成では既存JSONを更新する。生成物を変更せず再生成が必要か確認するときは`--check`を付ける。入力・出力の変更には`--input`・`--output`を使う。既定パスは作業ディレクトリーに依存せず、明示した相対パスは作業ディレクトリーを基準にする。

入力の対応範囲・採番・JSON形式・ABI指紋は[生成プログラムの仕様コメント](../diagram/python/generate-device-api.py)を参照する。今回の対象はJSON生成までで、TypeScript・C++の生成やコンパイラー・VMへの組込みは含まない。ユーザー指定によりテストは作成・実行しない。

## ESP32のPythonサブセットVM（2026-11-03）

別リポジトリーesp32のdiagram-controlへBytecodeVMを追加し、正常COMMIT後に24命令を実行するようにした。関数フレーム・再帰・数値・None・分岐・実行時エラーを扱い、1周128命令まで実行する。STOP・切断・通信期限切れでは停止し、自動再開しない。[VM仕様](../../esp32/app/diagram-control/src/bytecode_vm.cpp)を参照する。

ユーザー指定に従いDevKit（esp32dev）のみをPlatformIOでビルドし、最終版の成功を確認した。テスト・他ボードのビルド・npmビルド・Upload・実機実行は行っていない。受信ACKはRAM保持までの結果であり、VMの実行結果はシリアルで確認する。

## バイトコードのBLE送受信（2026-11-03）

`diagramDevice.sendBytecode()`と機器接続ブロックの「a.pyを送信」を追加した。専用のWrite／Read窓口で分割転送し、フレームごとの受付とCRC32を照合する。ESP32のBytecodeReceiverは接続世代・順序・CRC・バイナリの構造を検証し、正常なCOMMITだけをRAMへ確定する。VM・Flash保存は実装していない。操作・データ形式・取消は[転送仕様](../diagram/ts/ble-wifi/bytecode-transfer.ts)を参照する。

作業途中のTypeScript参照ビルドと、SuperMini／DevKit向けのPlatformIOビルドは成功した。その後のSTOP優先・確定直前の接続世代再照合を含む最終変更のビルド、公開ビルド全体、XIAO向けの完了結果、実BLE・実機動作は未確認。ユーザーから処理時間の短縮とテスト不要の指定があり、追加ビルド・検証を停止した。模擬・単体・ブラウザーテストとUploadは行っていない。

## Pythonバイナリバイトコード生成（2026-11-03）

[bytecode.ts](../diagram/ts/python/bytecode.ts)に`generateBytecode(module: Module): Uint8Array`を追加した。アセンブリと共通の命令列から変数名をスロット番号、CALL先を絶対PC、分岐先を所属範囲内のバイト位置へ解決する。数値ヘッダー・関数表・命令列のみを格納し、名前・ラベル・原文・コメントは含めない。version=1の配置・opcode番号・上限を[バイトコード仕様](diagram/python/bytecode.md)へ記載し、開発用testPythonへバイト数と16進表示を追加した。

`npm.cmd run build:all`は成功した。生成JavaScriptの構文、opcode定義24件と仕様表24件の一致、関連5文書のローカルリンク109件（欠落0件）、差分を静的確認した。続けて起動した`npm.cmd run verify`はVite変換開始まで確認できたが、会話への追加入力に伴うツール中断で終了結果を取得できず、verify全体の成否は未確認とする。

ユーザーの従来の指定に従い、テストは作成・実行していない。バイナリ生成APIの実行、ブラウザー出力、BLE転送・分割・ACK、ESP32のローダー・VMでの解釈と実機動作は未確認。今回BLE転送・ESP32側は実装していない。以下のアセンブリ生成時の記録は、それぞれの段階の検証範囲を示す。

## Python構文木からのアセンブリ生成（2026-11-03）

[bytecode.ts](../diagram/ts/python/bytecode.ts)に`generateAssembly(module: Module): string`を追加した。変数・関数を事前収集して対応範囲と名前・引数個数を検査し、代入、四則・単独の比較、if／while、関数呼出し・return等のアセンブリを生成する。関数ごとの仮引数数・追加の局所変数数も疑似指示で出力する。[バイトコード仕様](diagram/python/bytecode.md)にCALL／RETのフレーム契約、POP・PUSH_NONE・HALT等を反映した。

`npm.cmd run verify`のTypeScript参照ビルドは成功したが、Vite公開ビルドは変換中にNode.jsのメモリ確保エラーで停止した。実行環境の制限外でも再現し、`NODE_OPTIONS=--max-old-space-size=1024 --max-semi-space-size=4`を今回のシェルだけに設定した再実行でも停止した。verify全体の成功や最新distの検証完了とは扱わない。

生成JavaScriptの`node --check`、関連5文書のローカルリンク108件（欠落0件）、変更差分を静的確認した。ユーザーの従来の指定に従い、テストは作成・実行していない。生成例の実行やVMによるスタック動作、ブラウザー操作、BLE送信、ESP32実機の実行は未確認。バイナリ出力・VM・画面への組込みは今回の実装対象外。

同日追記: `parsePython()`が元ソースを`Module.source`に保持し、アセンブリ生成器が命令・ラベルの直前に対応するPythonの行番号・原文をコメント出力するようにした。連続する同一行はコメントをまとめ、HALT・暗黙returnは自動生成と表示する。`npm.cmd run build:all`は成功した。この追記では公開ビルドと実行テストは行っていない。

## 超音波距離の混在Telemetry受信（2026-11-01）

UltrasonicDistanceSensorBlockをhardware/ultrasonic.tsへ移し、距離mmのNumberPort出力、接続・登録・測定状態表示、状態購読・STREAM利用の解除を追加した。クラス名・ツール番号16・1出力は維持する。型メタデータのない旧JSONも読める構造とし、ライブ測定値は保存・コピーしない。

BLE・Wi-Fiで共通のdevice-telemetry.tsを使い、version=3の8バイトヘッダーとIMU13バイト／距離3バイトの通知を全件検証する。距離は20〜4000mmのuint16 little endian、0xFFFFはundefined。DeviceInfoの件数と順序も照合してからポートへ渡す。IMU・距離の登録済みブロックが10Hz STREAMを共有し、距離だけならIMUの検出を必要としない。接続後に追加したブロックは再接続で登録する。操作・境界は[超音波距離ガイド](diagram/diagram-ultrasonic.md)を参照する。

通常実行のnpm.cmd run verify／buildはNode.jsのメモリ確保エラーで停止した。実行環境の制限外で同じnpm.cmd run verifyを再実行し、TypeScript参照ビルド、Vite公開ビルド（204モジュール）、5アプリの入口と92件のWebGPU資産の静的確認が成功した。既存gameの動的／静的import併用の警告2件は継続。

ユーザー指定によりテストは作成・実行していない。ブラウザー操作、JSON往復、実BLE／Wi-Fi通信、距離測定の表示・失敗・切断時の動作、MTU交渉は未確認。今回ESP32側は変更・再ビルド・Uploadしていない。

## PIDBlockの追加（2026-11-01）

FunctionBlockとして[PIDBlock](../diagram/ts/control/pid.ts)を追加した。IMUValue入力のacc Yから求めた角度について、Start後の最初の計測を垂直基準とするP制御を行い、2個のNumberPortへモータ速度を出力する。モータごとの停止範囲を補正し、速度を−100～100%へ制限する。Kp・Ki・Kdと停止範囲をJSON・コピーで保持し、Ki・Kdは初版の計算には使わない。PID文字入りSVGとツールボックス登録、連続制御中の全体Stop、入力消失・配線変更・非表示・削除等の終了処理を追加した。操作と式は[PIDガイド](diagram/diagram-pid.md)を参照する。

`npm.cmd run verify`が成功し、TypeScript参照ビルド、Vite公開ビルド（202モジュール）、5アプリの入口と92件のWebGPU資産の静的確認を完了した。既存gameの動的／静的import併用の警告2件は継続。

ユーザーの従来の指定に従い、模擬・単体・ブラウザーテストは実行していない。配線操作、設定欄の表示、JSON往復、Start／Stop、実BLE／Wi-Fi、モータ速度と機体の安定性は実行未確認。ESP32のソース・通信仕様は変更していない。

## Telemetry時刻をPlotの横軸へ反映（2026-11-01）

ユーザーが追加したTelemetryの時刻引数・IMUValue.timeを確認し、ヘッダーのmillis読み取りをリトルエンディアンへ修正し、実行時のimuStructにもnumber型timeを追加した。PlotHistoryは最上位の数値型time（ミリ秒）を横軸へ使い、最初のサンプルを0秒とする。time自体は縦軸の系列から除き、数値型timeがない入力は従来どおりブラウザー受信時刻を使う。時刻が巻き戻った場合は履歴と起点をリセットする。保持範囲は直近30秒、最大6000件のまま。

`npm.cmd run verify`が成功し、TypeScript参照ビルド、Vite公開ビルド（201モジュール）、5アプリの入口と92件のWebGPU資産の静的確認を完了した。既存gameの動的／静的import併用の警告2件は継続。ローカル専用の既存テストデータもtime付きの形式に合わせたが、ユーザー指定によりテストは実行していない。今回の変更後のブラウザー操作、実BLE／Wi-Fi通信・実機での時刻表示は未確認。

## 旧Balance受信互換機能の削除（2026-11-01）

BLE・Wi-Fiのversion=2通知受信、`parseBalanceSample()`、Balance関連型と購読API、IMUBlockの第2出力を削除した。専用サンプル`inverted-pendulum.json`とパーサー／ブラウザーのBalance専用模擬テストも削除し、`BLE-2FS90R-IMU-PLOT.json`はIMUの1ポート形式へ更新した。現行IMU通知version=3、10Hz STREAM共有、汎用PlotBlockの経路は維持する。旧balanceポート付き保存JSONの自動移行は行わない。

`npm.cmd run verify`が成功し、TypeScript参照ビルド、Vite公開ビルド（201モジュール）、5アプリの入口と92件のWebGPU資産の静的確認を完了した。既存gameの動的／静的import併用の警告2件は継続。公開サンプルJSON 13件の解析とIMUの1ポート形式、更新サンプルの接続番号、関連6文書のローカルリンク474件、変更したJavaScriptの構文と差分の空白も静的確認した。

テストはユーザー指定により実行していない。ブラウザー操作、実BLE／Wi-Fi通信・実機動作、ESP32のビルド・Uploadは未確認。以下の日付付きのBalance対応・試験結果は削除前の履歴であり、現行の実行手順ではない。

## 旧IMU通知形式の削除（2026-10-31）

diagramの`parseIMUSample()`・旧購読APIとESP32の`Protocol::telemetry()`を削除し、BLE・Wi-FiのIMU通知をversion=3へ統一した。Wi-Fiの送受信上限を268バイトへ拡張し、BLEからの制御権取得時は登録した機器一覧を引き継ぐ。Command／Statusのversion=1とBalanceのversion=2は維持する。

以降はユーザー指定により模擬テストを実行しない。今回はソースの参照・差分を静的確認し、関連文書のローカルリンク60件の存在を確認した。npm／PlatformIOのビルド、ブラウザー操作、Upload、実BLE／Wi-Fi通信・実機動作は未確認。下記の模擬試験結果は旧形式削除前の履歴である。

## 機器種別付きIMU通知への移行時の記録（2026-10-31、旧形式削除前）

ESP32側にversion=3の通知生成を追加し、8バイトヘッダーと登録センサー順の13バイトIMUレコード（種別・加速度・角速度）を送る。通知容量と希望ATT MTUを拡張し、合意MTUに収まらないSTREAMは拒否する。ブラウザーは新形式を`readStatus()`へ渡し、旧`parseIMUSample()`はversion=1の経路に保持する。ユーザーが保存した`imu.ts`の加速度／角速度の変換係数は正しいことを確認した。

`node --test tests/device-telemetry.test.mjs tests/device-info-transfer.test.mjs`は15件成功。新形式の21バイト受信、複数IMU、長さ・種別の全件検査、DataViewオフセット、正負の値と単位、旧形式の維持、既存DeviceInfo送信をメモリー内の模擬BLEで確認した。C++の実行・npm／PlatformIOのビルド・Upload・実BLE・MTU交渉は未確認。IMU1個でも21バイトの通知とATT MTU 24以上が必要で、分割通知は追加していない。詳細は[連携ガイド](diagram/esp32-integration.md)を参照する。

## DeviceInfoのBLE送受信（2026-10-31）

`sendDeviceInfo()`がセンサー・アクチュエータのレコードを使用バイト数だけ送る。ESP32側は専用コールバックから指令キューへコピーし、`loop()`で全件検証して機器一覧を保持する。形式と実装範囲は[ESP32連携ガイド](diagram/esp32-integration.md)を参照する。

`node --test tests/device-info-transfer.test.mjs`は8件成功。TypeScriptソースをメモリー内で評価し、模擬Characteristicで順序・0埋めなし・空一覧・20バイト境界・不正な書込位置・送信待ち・切断取消・直列化・タイムアウトを確認した。既存ブラウザーテストの模擬GATTもDeviceInfoをCommandと分けて受け取るよう更新したが、そのブラウザーテストは実行していない。

ユーザー指定によりnpm・PlatformIOのビルド確認は行わない。C++の実行、Upload、実BLE、実機の受信・機器動作は未確認。GATT書込成功はESP32の内容の検証完了を保証せず、専用のアプリ側ACKは追加していない。

## ESP32文書の参照先整理（2026-10-30）

ESP32の現行ソースと検証記録は別リポジトリーの`D:\usr\prj\esp32`へ統一する。[ESP32連携ガイド](diagram/esp32-integration.md)に仕様・配線・基板別ビルド・送受信タイミングをまとめる。uroa内の`esp32/`と`esp32-ble-lab/`は削除対象で、この文書更新では削除しない。旧倒立アプリは別リポジトリーへ未移行で運用対象外。WebのBalance受信互換処理・サンプル・模擬テストは残す。

以下の日付付きの旧ESP32ビルド・Upload手順・検証結果は、当時の配置に対する履歴。旧パスのコマンドは削除後の実行手順ではなく、古い成功結果を現行diagram-controlの確認結果へ読み替えない。旧ファイルはuroaの削除前のGit履歴で参照する。現行の手順と確認範囲は[アプリREADME](../../esp32/app/diagram-control/README.md)と[ESP32側の検証記録](../../esp32/docs/build-and-test.md)を参照する。

今回の変更は文書のみ。削除予定フォルダーを除いた36文書・606件のローカルリンクを確認し、旧フォルダー内を指すリンクとリンク切れはともに0件。追加した連携ガイドへの見出しリンク、記述・差分と`git diff --check`も確認した。npm・PlatformIOのビルド、ブラウザー・Upload・実機確認は実行対象外。

## BalanceとIMUの連続BLE通知の修正（2026-10-27）

実機の診断版1のログで、`mode=4 pca=1 imu=1 target=0.00 motor=0.00`と、Balance/IMU両方の通知API受付数の増加をユーザーが確認した。異常停止は確認できたが、最初の異常箇所は版1から特定できない。教材内に診断版2を追加し、最初のFaultの箇所・検出時の値・校正受理数をスナップショット経由で5秒ごとに表示する。校正の各条件と読み取り・PWM・制御周期を区別し、停止後の更新で異常原因を上書きしない。校正条件・停止条件・制御ゲイン・BLE形式は変更していない。`supermini_esp32s3`のビルド、controllerのclang-format dry-run、差分の空白確認が成功。版2の実機確認とBalanceグラフの受信確認は未実施。

ユーザーが実機でIMUのプロットを確認し、Balanceは受信待ち、モーターは動かないと報告した。NimBLE-Arduino 2.3.6の実装を確認したところ、無引数`notify()`は`ble_gatts_chr_updated()`で更新フラグを立て、後でCharacteristicの値を読み取る。同じCharacteristicへBalance、IMUの順に連続して`setValue()`すると、先のBalanceが後のIMUへ置き換わり得ることをコードで確認した。

共有BLEのStatus/Telemetry両方を`notify(data, length)`へ変更し、各通知の内容をその場で送信バッファーへコピーする。StatusのRead用に`setValue()`は維持した。倒立教材の`supermini_esp32s3`、既存Labの`esp32dev`・`xiao_esp32s3`がビルド成功。clang-formatのdry-runと差分の空白も確認した。変更後のUploadと実BLEでのBalance受信は未確認。モーター停止理由はユーザーの起動ログ・modeを待っており、この通知修正で制御の停止条件は変えていない。

起動ログがモニター開始前に流れて見えない場合に備え、倒立教材へ`fw=inverted-pendulum-diag-20261027-1`を含む定期診断を追加した。状態・接続世代の変更時と5秒ごとにmode、PCA/IMUの利用可否、STREAM設定、Balanceのエンコード可否、Balance/IMU別の送信API受付数と試行数を表示する。共有BLEの`publishTelemetry()`は通知APIの結果をboolで返すようにした。送信APIの受付を実受信とは扱わない。

診断追加後も`supermini_esp32s3`・`esp32dev`・`xiao_esp32s3`の3環境でビルド成功。制御ゲイン・校正条件・停止条件は変更していない。VS CodeのPlatformIO Project Tasksからの操作と診断項目を教材READMEへ追記した。診断版のUploadと実BLEでの確認はユーザー側で行う。

## ESP32のC++コメントと書式の統一（2026-10-27）

`esp32/`のC++ソース・ヘッダー18ファイルを確認し、規約適用済みの倒立教材`main.cpp`を保持して、残り17ファイルへDoxygenコメントと書式を適用した。複数変数の宣言36か所を分割し、210か所の条件分岐・ループ・switchについてブロックを静的確認した。コメント・空白・ブロック用の括弧・宣言分割を除くトークン比較は一致し、動作・設定値・通信形式の変更は行っていない。

`esp32/.clang-format`を追加し、整形対象の17ファイルはclang-formatのdry-runを通過した。規約とREADMEのローカルリンク、差分の空白も確認した。PlatformIOの倒立教材`supermini_esp32s3`、既存Labの`esp32dev`と`xiao_esp32s3`の3環境でビルド成功。Upload・実通信・実機テストは行っていない。

## FS90R 2輪倒立教材とプロット通知（2026-10-27）

`esp32/app/inverted-pendulum/README.md`と`esp32/lib/plot/README.md`、diagramのBalance型・受信パーサー・IMUBlockの第2出力・サンプル図`inverted-pendulum.json`を追加した。既存Labのファームウェアと共有BLE／IMU／protocolの実装はこの変更で編集していない。

- PlatformIOの`supermini_esp32s3`ビルド成功。ESP32-S3の汎用定義に4MB Flash・DIO・USB CDCを指定、PSRAM不使用。RAM 29,876 bytes、アプリFlash 525,085 bytes。PlatformIOの既存キャッシュへの書込制限後、権限付きでビルドを完了した。
- `npm.cmd run verify`成功。TypeScript、公開ビルド（202モジュール）、5アプリの入口と92件のWebGPU資産、新サンプルの存在を静的確認。既存gameの動的／静的import警告2件は継続。
- `node --test tests/plot-telemetry.test.mjs tests/plot-data.test.mjs tests/data-type.test.mjs`は12件成功。固定バイナリ、符号・系列順・DataViewのoffset、形式拒否、入れ子の型・freeze、プロット履歴を確認。C++制御器の数値挙動を実行検証した結果ではない。
- `tests/ble-browser.test.mjs`からBalance通知・複数IMU購読・IMU異常・JSON復元の4件を選び、Chromeの模擬BLEで成功。IMUとBalanceの別グラフ、共有10Hz STREAM、角度ARM/MOVEの非送信、旧1ポートJSONの復元、切断時の値／履歴消去、Clearの後片付けを確認した。スクリーンショット`tmp/inverted-pendulum.png`で配置も確認。

通常のブラウザー実行はCDNのdagre取得失敗、そのローカル代替後もmovieの外部Firebase読込失敗で初期化が止まった。成功した4件は`UROA_TEST_DIAGRAM_ONLY=1`でテスト時の起動対象をdiagramだけに限定し、game・webgpu・movieの初期化を外したもの。製品の起動コードは変更していない。アプリ全体の起動、公開previewの操作、実BLE・ESP32へのUpload、実機のIMU／PCA出力、FS90Rの中立・回転方向・停止、倒立成立とゲイン調整、Androidは未確認。

再実行例（別ターミナルで`npm.cmd run dev -- --host 127.0.0.1 --port 5183 --strictPort`を起動）:

```powershell
$env:UROA_TEST_BASE_URL = 'http://127.0.0.1:5183/'
$env:UROA_PLAYWRIGHT_MODULE = '.\tmp\p0\tools\node_modules\playwright-core\index.mjs'
$env:UROA_BROWSER_EXECUTABLE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:UROA_TEST_DIAGRAM_ONLY = '1'
node --test --test-name-pattern='Balance telemetry|multiple IMU|IMU absence|IMU type restores' tests/ble-browser.test.mjs
```

外部依存も含む通常起動を確認する場合は`UROA_TEST_DIAGRAM_ONLY`を削除する。テスト用に正規版のローカルCDNファイルがある場合は`UROA_TEST_DAGRE_SCRIPT`と`UROA_TEST_GRAPHLIB_SCRIPT`へパスを渡せるが、Firebaseの代替は行わない。

## コマンド

作業ディレクトリはuroa。PowerShellでは `npm.cmd` を使う。

`tests/`以下の`.mjs`はローカル専用のテストスクリプトとしてGitの追跡対象から外し、`.gitignore`で除外する。既存のローカルファイルは保持するが、新規cloneには含まれない。以下の`.mjs`を使うテスト手順は、対象スクリプトをローカルに持つ環境で実行する。公開ビルドの静的確認に使う`scripts/check-dist.mjs`とアイコン生成用の`scripts/generate-diagram-icons.mjs`は引き続きGitで管理する。

| コマンド | 処理 |
|---|---|
| `npm.cmd ci` | ロックファイルに従ってnpm依存を準備 |
| `npm.cmd run dev` | Vite開発サーバー。通常は5173番ポート |
| `npm.cmd run build:all` | 14プロジェクトのTypeScript参照ビルド。共通入口appを含む型確認と各 `lib/` の生成 |
| `npm.cmd run build` | 上記TypeScriptビルド成功後、ルートViteで `dist/` を生成 |
| `npm.cmd run check:dist` | 既存の `dist/` の入口・資産を確認 |
| `npm.cmd run verify` | `build` → `check:dist`。失敗した段階で終了 |
| `npm.cmd run preview` | 生成済み `dist/` をローカル配信。通常は4173番ポート |
| `npm.cmd run test:e2e` | Pythonで既存の5アプリ回帰テストを実行。接続先のサーバーとPython依存は事前準備が必要 |

`verify` はビルドと成果物の静的確認であり、ブラウザー操作は含まない。大規模Playwrightテストは明示的に実行する。Viteのpreviewはローカル確認用であり、本番配信サーバーではない。[Vite公式説明](https://vite.dev/guide/static-deploy.html)

## ESP32共有C++ライブラリーへのクラス化（2026-10-26）

`main.cpp`と`network.cpp`からBLE・Wi-Fi・通信形式・PCA9685・MPU-6050を `esp32/README.md` の5クラスへ切り出した。既存Labの場所は維持し、PlatformIOの`lib_deps`で共有ソースを参照する。外部依存のバージョンは各`library.json`へ集約した。当時の教材追加手順は`esp32/app/README.md`に記載していた。

```powershell
& "$env:USERPROFILE\.platformio\penv\Scripts\platformio.exe" run --project-dir esp32-ble-lab/firmware -e esp32dev -e xiao_esp32s3
```

切り出し前・切り出し後とも上記の両環境でビルド成功し、各`.pio/build/<環境>/firmware.bin`を生成した。最終構成の静的使用量は次のとおり。

| 環境 | RAM | Flash |
|---|---|---|
| `esp32dev` | 58,968 / 327,680 bytes（18.0%） | 1,154,633 / 1,310,720 bytes（88.1%） |
| `xiao_esp32s3` | 59,304 / 327,680 bytes（18.1%） | 1,054,305 / 3,342,336 bytes（31.5%） |

Wi-Fiの主要25関数は、クラスへの所属・設定参照・コールバック・接続世代の名前を対応付けたうえで、処理本体のトークンが旧コードと一致することを静的に照合した。機器クラスの呼び出し・パケット配置・STOP優先処理は差分を確認した。設定UUID・教材用固定値・opcode/応答番号の一致、library.jsonのJSON、教材ヘッダーへの逆依存がないこと、追加した文書リンクと差分の空白も確認した。これらは実通信のテストではない。

ソースコメントと各ライブラリーのREADMEに、設定、呼び出すタスク、単位、失敗時の扱いを記載した。カメラ処理は既存のcamera.cppへ委譲し、カメラコールバックがない新教材の/captureは503を返す。通信クラスは稼働中に保持する設計で、Wi-Fiタスク／サーバーの終了・破棄APIは追加していない。

初回のビルドは隔離環境でPlatformIOのユーザーキャッシュへのアクセスが拒否されたため、キャッシュへアクセスできる環境で再実行した。ブラウザー側のソースは変更しておらず、npmのverify・Web回帰テストは実行していない。テストファイルの追加・変更、Upload、BLE/Wi-Fi/mDNSの実通信、ペアリング、切り替え、サーボ・IMU・カメラ、Androidの実機確認は行っていない。

## XIAOのPCA9685・MPU6050接続（2026-10-20）

ユーザー指定のSDA=D4／GPIO5、SCL=D5／GPIO6を現行ソースで再確認した。`xiao_esp32s3`は既にこのピン配置へ切り替わり、PCA9685・MPU6050の初期化、ARM/MOVE/DISABLE/STOP、IMU読み出しとBLE／Wi-Fi通知はDevKitと同じ処理を使う。指定ピンに対応する制御処理を重複して追加する必要はなかった。

起動ログに使用GPIO・100kHz・`Wire.begin()`の結果を追加し、配線表の先頭を両ボード対応へ更新した。インストール済みArduinoライブラリーの`Wire`はI²C0、ESP32-S3 SDKのカメラSCCB設定は`CONFIG_SCCB_HARDWARE_I2C_PORT1`であることをソース・設定で確認した。カメラのGPIO40/39と外部機器のGPIO5/6は別の設定として扱う。I²C機器の検出結果と操作は`esp32-ble-lab/docs/wiring.md`を参照する。

PlatformIOで`esp32dev`・`xiao_esp32s3`がともにビルド成功。差分の空白と文書の参照先を確認した。今回はファームウェアと文書の変更のみで、Web側のビルドは実行していない。テスト・Upload・実配線でのサーボ動作・IMU通知・カメラとの同時動作はユーザーが確認する。

## 接続済みSSIDの履歴選択（2026-10-19）

PCからのWi-Fi接続成功というユーザー報告とSSID再入力の手間を減らす依頼を受け、Wi-Fi制御接続まで成功したSSID名をlocalStorageの`uroa-wifi-ssids-v1`へ新しい順に最大20件保存する処理を追加した。既存のSSID一覧に「以前接続したSSID」を表示し、検索後も履歴を維持する。接続失敗・取消では履歴を追加せず、パスワード・接続キー・基板ID・IPは履歴へ含めない。既存データからの自動移行はなく、変更後の接続成功から履歴を作る。操作は[接続画面ガイド](diagram/diagram-esp32-connection-ui.md)を参照する。

`npm.cmd run build`（TypeScript参照ビルド、201モジュール、92項目コピー、Vite 41.69秒）と`npm.cmd run check:dist`が成功。既存gameの動的／静的import併用の警告2件は継続。差分の空白を確認した。テストはユーザー指定により追加・実行していない。履歴保存・選択・検索との併用・Chrome自動入力・実通信の動作確認はユーザーが行う。Web側だけの変更で、ファームウェアの変更・ビルド・Uploadは行っていない。

## 教材用の固定Bluetooth Passkey（2026-10-19）

ユーザーの指示で、`network.cpp`のBLEペアリングコードを再起動ごとの乱数から全基板共通の`123456`へ変更した。既存の`networkPairingPasskey()`・`setSecurityPasskey()`とBLE暗号化・MITM認証の処理を使い、Serial表示は継続する。Wi-Fi設定画面の案内と操作ガイドにも固定値を表示し、Serial Monitorでコードを確認する手順を不要にした。更新したファームウェアの再Uploadが必要。

- `npm.cmd run build`成功。TypeScript参照ビルドとVite公開ビルド（201モジュール、92項目コピー、44.68秒）を完了。既存gameの動的／静的import併用の警告2件は継続。
- `npm.cmd run check:dist`成功。5アプリの入口・JS/CSS参照・92件のWebGPU資産を静的確認した。
- PlatformIOの`esp32dev`・`xiao_esp32s3`がともに成功。今回は依存ライブラリーも含む再ビルドとなった。差分の空白も確認した。

テスト・実機Upload・固定コードでのOSペアリング・再起動後の接続確認はユーザーが行う。固定値は教材用の公開共通値として扱う。

## PCのBLE接続失敗の診断（2026-10-19）

タブレットからはBLE・Wi-Fi接続とシリアル表示に成功し、PCからは「接続失敗」となりESP32の接続ログも出ないとのユーザー報告を受けた。原因は未特定。BLE初期化の例外と15秒タイムアウトに対して、処理段階・エラー名・全文をConsoleへ出す診断を追加した。機器選択キャンセル・全体取消では診断エラーを出さず、資格情報はログへ含めない。操作は[接続画面ガイド](diagram/diagram-esp32-connection-ui.md)を参照する。

`npm.cmd run build`（TypeScript参照ビルド、201モジュール、92項目コピー、Vite 31.25秒）と`npm.cmd run check:dist`が成功。既存gameの動的／静的import併用の警告2件は継続。差分の空白を確認した。テストはユーザー指定により追加・実行せず、PC実機での失敗段階・Console表示・原因解消は未確認。今回はWeb側の診断だけを追加し、ESP32ファームウェアの変更・再ビルド・Uploadは行っていない。

## ESP32の教材用固定接続キー（2026-10-17）

Wi-Fi接続キーをブラウザーとファームウェア共通の教材用固定値に変更し、入力・識別名・表示切替・接続キーのChrome保存要求を削除した。ルーターのSSID・パスワード入力、Wi-FiパスワードのChrome保存要求、BLEペアリングは継続する。操作と更新方法は[Wi-Fiガイド](diagram/esp32-ble-lab-wifi.md)を参照する。

- `npm.cmd run build`成功。TypeScript参照ビルドとVite公開ビルド（201モジュール、92項目コピー）を確認した。既存gameの動的／静的import併用の警告2件は残る。
- `npm.cmd run check:dist`成功。5アプリの入口・JS/CSS参照・92件のWebGPU資産を静的確認した。
- PlatformIOの`esp32dev`・`xiao_esp32s3`がともに成功。初回はユーザーフォルダーのロック・キャッシュへの書込制限で停止し、権限付き再実行でビルドを完了した。

ユーザー指定によりテストは追加・実行していない。Upload・ブラウザー操作・BLE／Wi-Fi通信・旧NVSからの移行・次回接続・Chrome保存・実機の動作確認はユーザーが行う。

同日の追加指示で保存済み機器の選択・削除・専用接続画面と接続先のlocalStorage保存を廃止した。BLE接続中の基板へSSID・パスワードを送る「Wi-Fiへ接続」に統一し、BLE未接続時は先にBLE接続する案内を表示する。追加変更後も`npm.cmd run build`（201モジュール、92項目コピー、Vite 25.33秒）と`npm.cmd run check:dist`が成功し、差分の空白を確認した。既存gameの警告2件は継続。追加変更はWeb側だけで、ファームウェアは変更・再ビルドせず、テストも追加・実行していない。

## Gemini画像説明（2026-10-15）

ImageCaptionBlockを追加し、CameraBlockの画像をGeminiへ送って短い日本語の説明文をTextPortへ出力する処理を実装した。手動ボタンとStartに対応し、Start時は説明の取得完了後にTTSへ進める。操作・通信・保存・取消は[画像説明ガイド](diagram/diagram-image-caption.md)。

- `npm.cmd run verify`成功。TypeScript参照ビルド、Vite公開ビルド（201モジュール変換、92項目コピー、23.08秒）、成果物の静的確認を完了。既存gameの動的／静的import併用の警告2件は残る。
- CameraBlock → ImageCaptionBlock → TTSBlockの`gemini-image-caption.json`を追加し、画像説明のサンプル・アイコンを`check:dist`の必須資産へ追加。25アイコンと型名、サンプルのポートID、操作ガイドのローカルリンクを静的確認した。
- 物体検出の画像固定・接続フォーム・キー管理・通信待機・取消・保存・表示を`camera-ai-block.ts`へ移して共通化した。既存のポート順・型名・型番号23・検出プロンプト・Struct定義は維持。共通化した後片付け・保存・配置等11メソッドは、ボタン用フィールドの改名を除いて移動前の処理と一致することをソース比較した。

ユーザー指定によりテストは追加・実行していない。Googleへの実通信・ブラウザー操作・認識と説明の精度・TTS音声・保存復元・取消の実行確認・Android・XIAO・ESP32は未確認。新しいnpm依存・APIサーバー・デプロイは追加していない。

## Geminiカメラ物体検出（2026-10-15）

ObjectDetectionBlockを追加し、端末／XIAOのCameraBlock画像を1枚固定してGeminiへ送信する処理を実装した。日本語ラベル・矩形表示、ラベル・個数・先頭物体Structの出力、キー入力・接続確認・切断、保存・コピー・取消・遅延応答の抑止を含む。操作・データ形式・通信は[Gemini物体検出ガイド](diagram/diagram-gemini-object-detection.md)。

- `npm.cmd run verify`成功。TypeScript参照ビルド、Vite公開ビルド（200モジュール変換、92項目コピー、41.19秒）、成果物の静的確認を完了。既存gameの動的／静的import併用の警告2件は残る。
- 新しいサンプルJSONとアイコンを`check:dist`の必須資産へ追加した。アイコンを再生成し、24種類へ更新した。

ユーザー指定により、テストは追加・実行せずビルドまで。Googleへの実通信・APIキー・利用可能モデル・認識精度、カメラ・UI・保存復元・取消の実行、Android・XIAO・ESP32の実機は未確認。新しいnpm依存・SDK・MediaPipe・WASM・APIサーバー・デプロイは追加していない。

## diagramの機能別フォルダー整理（2026-10-15）

AI（`ai/`）、BLE／Wi-Fi（`ble-wifi/`）、サーボ／IMU（`hardware/`）、グラフ（`plot/`）、カメラ取得（`camera/`）の5フォルダーへ、型定義を含む14ソースを移した。importとテスト・設計文書の参照先を更新し、移動したソースはmodule importのパス以外が移動前のGit上の内容と一致することを確認した。CameraBlock本体は引き続き`block.ts`に置く。

- `npm.cmd run verify`成功。TypeScript参照ビルド、Vite公開ビルド（197モジュール、92項目コピー、25.48秒）、成果物の静的確認を完了。既存gameの動的／静的import併用の警告2件は残る。
- `node --test tests/ai-client.test.mjs tests/speech-client.test.mjs tests/plot-data.test.mjs`は18件すべて成功。Nodeの既存package type警告は残る。
- 移動先を指す文書中のソース参照75件と、差分の空白を確認。直下は10ファイル、機能別サブフォルダーは5個になった。

新規のテストは追加していない。ブラウザー操作・BLE／Wi-Fi実通信・実カメラ・マイク・Android・ESP32実機の確認は行っていない。

同日の後続指示で、各種センサー・アクチュエータをまとめる名前として`hardware/`を採用した。サーボとIMUのソース内容は変えず、フォルダー名・import・文書とテストの参照先を更新した。名称変更後も`npm.cmd run verify`成功（197モジュール、92項目コピー、Vite 20.55秒）。

## CameraBlockの端末カメラ選択（2026-10-15）

「端末のカメラ／XIAO」の選択と端末映像の開始・停止、設定のみの保存・復元を追加した。実装・操作は[diagram実装ガイド](diagram/diagram-implementation.md)を参照する。取得・描画の停止、許可待ちの遅延完了時のTrack解放、旧JSONのXIAO既定値、接続したCameraBlockの画像を使うFaceDetectionBlockをソース上で確認した。

- 最終ソースで`npm.cmd run build`成功。TypeScript参照ビルドとVite公開ビルドを完了し、197モジュール変換、92項目コピー、Viteは16.40秒。既存gameの動的／静的import併用の警告2件は残る。
- `npm.cmd run check:dist`成功。ルート・5アプリの入口、ローカルJS／CSS参照、92件のWebGPU資産を静的確認した。
- `block.ts`の既存CRLFを維持し、`git -c core.whitespace=cr-at-eol diff --check`で差分を確認した。

ユーザー指定によりビルドと静的確認まで。テストファイルは追加・変更せず、回帰テスト・ブラウザー操作・権限ダイアログ・カメラ映像・切り替え・JSON往復・Android・実機の実行テストは行っていない。ESP32ファームウェアは変更せず、Upload・再ビルド・デプロイも行っていない。利用者の確認ではCameraBlockを配置し「端末のカメラ」→「開始」→権限許可、停止・全体Stop・再開・XIAO切り替え・保存読込・非表示後の解放を確認する。PCのlocalhostまたはHTTPSで使用し、Androidの通常のLAN内HTTPアドレスはカメラ利用の条件を満たさない。[getUserMediaの利用条件](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## ESP32 BLEファームウェア（2026-10-14）

`esp32-ble-lab/firmware/`へrobotの現行ソースを取り込んだ。PlatformIOで独立してビルドする。npmの`build`・`verify`はESP32向けのビルドを含まない。設定・配線・書き込み・diagram操作は `esp32-ble-lab/README.md`、実装解説は [esp32-ble-lab-firmware.md](diagram/esp32-ble-lab-firmware.md) を参照する。

以下の取り込み・XIAO環境追加時の結果はWi-Fi機能追加前の記録。当時のWi-Fi機能追加後の結果は後述の「diagram／ESP32のWi-Fi機能追加」を参照する。現行diagram-controlの記録は別リポジトリーを参照する。

```powershell
# uroaルート。PlatformIO CLIがPATHにある場合
pio run --project-dir esp32-ble-lab/firmware -e esp32dev
# WindowsのPlatformIO IDE付属CLIで実行する場合
& "$env:USERPROFILE\.platformio\penv\Scripts\platformio.exe" run --project-dir esp32-ble-lab/firmware -e esp32dev
```

ソース・設定・`.gitignore`、仕様・配線・過去の検証文書、MITライセンスの計8ファイルをSHA256で元の作業ツリーと照合した。`main.cpp`の未コミット変更も含め、内容は変更していない。`.pio/`・IDE設定・旧専用Web画面は取り込んでいない。

WindowsのPlatformIO IDE付属CLIで上記ビルドが成功し、`firmware/.pio/build/esp32dev/firmware.bin`を生成した（83.47秒）。Espressif32 6.10.0、Arduino ESP32 2.0.17、NimBLE-Arduino 2.3.6、Adafruit PWM Servo Driver Library 3.0.2、Adafruit BusIO 1.17.4を使用。RAMは36,108／327,680 bytes（11.0%）、Flashは621,425／1,310,720 bytes（47.4%）。初回は隔離環境でPlatformIO共通キャッシュの`platforms.lock`への書き込みが拒否されたため、ビルドを隔離環境外で実行した。生成物・依存は`.pio/`内に置かれ、Gitの追跡対象外である。

diagram/ts/ble-wifi/device-connection.tsとの4つのUUID、Command 10／Status 12／Telemetry 20バイトの形式、opcode、角度範囲、単位換算をソースで照合した。更新した文書のローカルリンクも確認した。ブラウザーのソース・npm設定・起動終了処理は変更していないため、今回npmのビルド・ブラウザーテストは再実行していない。実機への書き込み・BLE通信・サーボ・IMU・Androidは今回再確認していない。過去の `esp32-ble-lab/docs/validation.md` は2026-10-05の取り込み元の結果であり、今回の結果とは区別する。

### XIAO ESP32S3 Sense対応時の記録（2026-10-14、Wi-Fi機能追加前）

`platformio.ini`へ`xiao_esp32s3`環境を追加し、ボードIDを`seeed_xiao_esp32s3`、書き込み・モニターポートをユーザー指定のCOM4へ設定した。ライブラリーと接続数の設定は`esp32dev`から継承する。同日のUploadエラー報告を受け、環境未指定時の既定値を`xiao_esp32s3`へ変更した。DevKit V1では`-e esp32dev`を明示する。Espressif32 6.10.0のXIAOボード定義にはUSB CDCの有効化が含まれる。`config.h`は`ARDUINO_XIAO_ESP32S3`でSDA/SCLをGPIO5/6（D4/D5）へ切り替え、DevKit V1のGPIO21/22を維持する。`main.cpp`の制御・通信・停止処理は変更していない。`esp32-ble-lab/docs/wiring.md`と`esp32-ble-lab/README.md`を更新した。

```powershell
& "$env:USERPROFILE\.platformio\penv\Scripts\platformio.exe" run --project-dir esp32-ble-lab/firmware -e esp32dev -e xiao_esp32s3
```

両環境でビルド成功。XIAO用の初回はESP32-S3用ツールチェーン・環境ごとのライブラリーを準備した。DevKit V1は61.98秒、XIAOは242.67秒。XIAOのRAMは29,464／327,680 bytes（9.0%）、Flashは509,489／3,342,336 bytes（15.2%）で、`.pio/build/xiao_esp32s3/firmware.bin`を生成した。DevKit V1の使用量は上記取り込み時と同じ。ファームウェアの`main.cpp`は元のrobot側とのSHA256一致を確認した。COM4への書き込み、起動ログ、実BLE・サーボ・IMUの確認は今回行っていない。Senseのカメラ・マイク・SDカードはこのファームウェアでは使用しない。

既定環境の変更後、PlatformIOの設定パーサーで`default_envs = xiao_esp32s3`、ボード`seeed_xiao_esp32s3`、書き込み先COM4へ解決されることを確認した。ビルド環境の中身は上記成功時と同じで、今回の修正は環境未指定時の選択だけを変更する。エージェントによるUploadの再実行・書き込み成功の確認は行っていない。

## diagram／ESP32のWi-Fi機能追加（2026-10-14）

BLEによるSSID検索・設定、NVS保存、mDNS、Wi-Fiでのサーボ／IMU制御、XIAOのJPEG取得とCameraBlock表示を追加した。DevKit V1とXIAOは通信・制御を共通化し、カメラだけをXIAO向けに条件コンパイルする。初回設定・Chrome保存・次回接続・通信制約は [Wi-Fi接続ガイド](diagram/esp32-ble-lab-wifi.md) を参照する。

```powershell
npm.cmd run build
& "$env:USERPROFILE\.platformio\penv\Scripts\platformio.exe" run --project-dir esp32-ble-lab/firmware -e esp32dev -e xiao_esp32s3
```

最終ソースで両コマンドが正常終了。Web側はTypeScript参照ビルドとVite公開ビルドを完了し、Viteは18.00秒、公開資産92項目をコピーした。既存gameの動的／静的import併用の警告は残る。

| PlatformIO環境 | 結果・時間 | RAM | Flash |
|---|---|---|---|
| `esp32dev` | SUCCESS、33.55秒 | 58,464／327,680 bytes（17.8%） | 1,148,561／1,310,720 bytes（87.6%） |
| `xiao_esp32s3` | SUCCESS、28.95秒 | 58,800／327,680 bytes（17.9%） | 1,047,449／3,342,336 bytes（31.3%） |

両環境の`.pio/build/<環境>/firmware.bin`を生成した。今回追加した依存はArduinoJson 6.21.5とWebSockets 2.7.1。ユーザー指定により実装とビルドまでで終了し、テスト・Upload・ブラウザー／実機確認は実行していない。既存のテストファイルは変更していない。

### BLEペアリングコード表示の修正（2026-10-14）

ユーザーから、BLE接続ログは表示されるがペアリングコードが表示されないと報告された。インストール済みNimBLE-Arduino 2.3.6の`NimBLEServer.cpp`を確認し、`setSecurityPasskey()`で既定値以外のコードを設定すると`onPassKeyDisplay()`を呼ばないことを確認した。表示用のコールバックを削除し、設定するコードをBLE開始時と`onConnect()`でSerialへ直接表示するよう修正した。コードは引き続き起動ごとに生成し、Wi-Fiパスワード・接続キーは出力しない。

PlatformIOの`esp32dev`と`xiao_esp32s3`のビルドが正常終了（36.75秒／32.30秒）。Web側は変更していない。Upload・テスト・修正後の実機表示確認は行っていない。再書き込み後の操作は [Wi-Fi接続ガイド](diagram/esp32-ble-lab-wifi.md) を参照する。

### Wi-FiカメラのCORS応答修正（2026-10-14）

ユーザーのChromeで、`/capture`のOPTIONS応答にある`Access-Control-Allow-Origin`が空として拒否された。`cors()`内のローカル`String`を応答ヘッダーへ渡し、関数終了時に破棄していた。ESP-IDFの`httpd_resp_set_hdr()`は値を送信まで有効に保つ必要があるため、要求ごとの`CorsHeaders`を送信側のスコープへ置いてOrigin文字列を保持するよう修正した。OPTIONS、JPEG、JSON、認証失敗・接続拒否の応答に適用した。許可Origin・認証方式は変更していない。

PlatformIOの`esp32dev`と`xiao_esp32s3`が正常終了（32.38秒／32.16秒）。Web側は変更していない。Upload・テスト・実機でのCORS応答と画像表示確認はユーザーが行う。

## diagramのツールアイコン（2026-10-14）

ToolItemは`public/diagram/images/toolbox`の23種類のSVGを32×32で表示し、ドラッグ中も同じアイコンを表示する。マウスを重ねるとブラウザー標準のツールチップでクラス名を表示する。画像取得前・失敗時は「?」を表示する。画像とヒット領域は同じ32×32で、縦方向の項目数や配置順は従来のまま。アイコンだけの一覧は`/diagram/toolbox-icons.html`で開ける。

`NODE_OPTIONS=--max-old-space-size=1024`を指定した`npm.cmd run build`が成功し、公開成果物へ23種類のSVGがコピーされたことと差分を確認した。既存gameモジュールの動的／静的import併用の警告は残る。今回の作業範囲はソース変更とビルド成功までとし、アイコンの実画面表示・ツールチップ・ドラッグ操作のテストはユーザーによる差分確認後に行う。

## diagramの公開JSONを開く（2026-10-14）

JSONファイルは`public/diagram/data`へ置く。`npm.cmd run build`で各JSONと一覧の`dist/diagram/data-list.json`が公開成果物へ入る。開発サーバーでも同じ`/diagram/data-list.json`を動的に取得できる。Openを押し、表示されたファイル名をクリックすると現在の図を置き換える。表示内容はファイル名で、成功すると一覧を閉じる。通信・JSON形式・ブロック復元の失敗時は一覧内へエラーを表示し、閉じる・Escapeで取得を中断する。未対応の旧JSONは既存復元処理の制約を引き継ぐため、正常に開けることを保証しない。

今回の作業範囲はソース変更とビルド成功までとした。`NODE_OPTIONS=--max-old-space-size=1024`を指定した`npm.cmd run build`が成功し、一覧ファイルに現在の9件のJSON名が生成されたことと差分を確認した。既存gameモジュールの動的／静的import併用の警告は残る。ブラウザーの操作テストは実施せず、ユーザーによる差分確認後に行う。

## AIチャットとTTSのデモ（2026-10-13）

現行の教材向けAIChatBlockは、学習者のキーを入力してGoogleへ直接通信する。robot/chatのAPIサーバー起動は不要。uroa側はViteを起動する。

```powershell
cd D:\usr\prj\uroa
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

`http://127.0.0.1:5173/diagram/index.html`を開き、[ai-chat.json](../public/diagram/data/ai-chat.json)をcanvasへドロップする。AIChatBlockの「接続」を押し、自分のAPIキーとモデル名を入力する。旧バックエンドで別のGEMINI_MODELを使っていた場合は同じ名前を指定する。接続確認後、質問を編集してStartを押す。同じブロックならキーの再入力なしに質問を繰り返せる。「キー変更」で再設定、「切断」でキーを解除する。送信中は回答出力が空で、全文受信後だけTTSが読み上げる。手で作る場合はInputTextBlockの文字列出力をAIChatBlockの上側入力へ、AIChatBlockの下側出力をTTSBlockの文字列入力へ接続する。AIChatBlockはFunctionBlockなので手続き用のtop/bottom接続は不要。全AI回答を待ってから、単独のTTSBlockも実行される。ツールボックスのAIChatBlockはBLE・IMU・Plotの次に置く。

Stop、Clear、別JSONの読込、実行中のブロック削除、pagehide・破棄は待機を中断する。空入力・キー未設定・通信失敗・空／不正回答・35秒タイムアウトではTTSへ進まない。接続確認は10秒でタイムアウトする。通常のStopでは保持済みキーを維持し、切断・AIブロック削除・Clear・図読込・pagehide・破棄で解除する。キーは各ブロックのprivateフィールドへ一時保持し、入力確定後にダイアログを消去する。Downloadとコピーにはキー・回答・送信状態を含めず、質問文・配線・モデル名は保存する。localStorage・sessionStorageへ保存せず、URL・ログへキーを含めない。ブラウザーの開発者ツールから完全に隠せる設計ではない。

ブラウザーからGoogleのモデル情報取得で接続を確認し、質問はInteractions APIのRESTへ直接送る。Googleとの通信はHTTPS。静的HostingでもAPIプロキシ不要で、旧 `/api/ask` プロキシは解除した。`/api/save`はuroaの開発用保存処理を維持する。

APIキー設定フォームにはユーザー名を追加した。初回は識別名（例：gemini）、APIキー、モデル名を入力して「接続」を押す。Googleへの接続確認成功後、Chromeのパスワードマネージャーへ保存を要求する。Chromeの保存確認が出たら保存し、次回は同じ教材ページで「接続」を開き、保存したユーザー名・キーを自動入力で選んで接続する。ユーザー名はGoogleへ送らない。HTTPSまたはlocalhost／127.0.0.1のsecure contextで使用し、同じホストを使い続ける（localhostと127.0.0.1は別オリジン）。Chromeの設定・プロファイルにより保存確認や自動入力が出ない場合も、手入力で接続できる。切断・Clear等はアプリ内の保持を解除し、Chrome側に保存したキーは残る。保存したキーの削除はChromeのパスワードマネージャーで行う。[Googleのフォーム設計資料](https://web.dev/articles/sign-in-form-best-practices)、[Credential Management API](https://web.dev/articles/security-credential-management)。

パスワード保存対応の最終確認ではnpm.cmd run verify、NodeのAI3件・ライフサイクル5件、ChromeのAI回帰33件が成功した。Chromeの実PasswordCredentialで認証情報を構築し、保存要求・Google応答・音声出力を模擬した。保存拒否・同期例外・非対応API・接続失敗・取消後の遅延応答で接続やキー保持を誤らないこと、空白だけのユーザー名を拒否すること、入力イベントなしの自動入力値を送信できることを確認した。ダイアログの画面画像と文書のローカルリンクも確認した。初回はCDN取得制限、検証の並行実行中はメモリ不足やテスト失敗が発生したため、ビルド完了後にViteを再起動し、CDNへアクセスできる環境で最終33件を実行した。Chrome自身の保存確認UI・永続保存後の実自動入力・Google実通信は今回未確認。

AI専用のブラウザーテストは [tests/ai-chat-browser.test.mjs](../tests/ai-chat-browser.test.mjs)。以下のPlaywright・Chrome環境変数を使い、ソース変更後に専用Viteを再起動して実行する。

```powershell
$env:UROA_TEST_BASE_URL = 'http://127.0.0.1:5173/'
$env:UROA_PLAYWRIGHT_MODULE = '.\tmp\p0\tools\node_modules\playwright-core\index.mjs'
$env:UROA_BROWSER_EXECUTABLE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node --test tests/ai-chat-browser.test.mjs
```

AI APIと音声出力は模擬する。通常応答、編集時の非送信、空・未接続・長すぎる入力、通信／HTTPエラー、空・不正JSON・非文字列回答、Stop・Clear・図読込・AI／入力／TTS削除・破棄・pagehide、本文待機中の中断、遅い旧応答、タイムアウト、依存順の実行、コピー・Download・JSON配線復元、720px画面での配置・DOM追従を確認する。接続ダイアログのcanvasクリック、入力欄消去、2問でのキー再利用、private保持・JSON非保存、切断後の未認証、接続中の切断・Clear・Stop・pagehide、接続失敗時のキーとエラー本文の非表示も確認する。

[tests/ai-chat-integration.test.mjs](../tests/ai-chat-integration.test.mjs)は明示指定時だけ実Googleモデルへ1問を送る。上記Viteと環境変数を準備し、次を実行する。テストプロセスが既存robot/chat/.envを読み、GEMINI_API_KEY・GEMINI_MODELを使って画面に入力する。既存.envを変更・コピーせず、キーはログへ出さない。アプリ自体は.envを読み込まない。

```powershell
$env:UROA_AI_LIVE_TEST = '1'
node --test tests/ai-chat-integration.test.mjs
Remove-Item Env:UROA_AI_LIVE_TEST
```

この実通信テストはデモJSONを読み込み、ブロック内でキー入力 → Googleへ接続確認 → 直接Interactions API → 出力文字列 → 既存TTSBlock・Speechの音声出力呼出しまで確認する。スピーカー出力だけを模擬する。`/api/ask`呼び出しが0件であること、保存とログにキーを含めないこと、`/api/save`の保存内容も確認し、検証用保存ファイルは削除する。質問と回答、.env、SDK内部エラーはテスト結果へ出力しない。

純粋なREST応答解析・エラー本文非公開・取消は、TypeScriptビルド後に `node --test tests/ai-client.test.mjs` で確認する。直接方式への変更後、実通信2件とNodeのAI3件・ライフサイクル5件、npm.cmd run verifyが成功した。画像で接続ボタン・キー保持表示・回答欄を確認した。音声出力・Android・公開デプロイは未確認。

直接方式のChrome検証は29項目が成功した。全体実行では28件が成功し、保存・復元の1件は画面初期化待ちでタイムアウトしたため、同じ最終ソースで単独再実行して成功を確認した。実質問・キー保持・保存復元に進む前の初期化タイムアウトであり、既存CDNを含む起動環境の制約として記録する。

直接方式の追加後も既存tests/test_lifecycle.pyが成功した。5画面の初期化・重複起動・破棄、diagramのStop・再実行、movie/game/WebGPUへの委譲停止、初期化失敗時の片付けを確認した。初回は起動待ちタイムアウトが出たため、単独再実行でNODE_OPTIONS=--max-old-space-size=4096を指定した。

初期のExpress方式では、2026-10-13に5187番のViteと既存3001番のExpressを使い、実通信2件、AI専用ブラウザーテスト23件、既存Nodeテスト15件、robot/chatのAPIテスト5件が成功した。最終の文字列表示調整後にAI専用23件とnpm.cmd run verifyを再実行し、画像で回答欄とポート表示を確認した。既存tests/test_lifecycle.pyも5画面の初期化・破棄、diagramの待機取消・再実行・子アプリ停止、初期化失敗時の片付けが成功した。APIキー・モデル・.env・robot側ソースは変更していない。

検証環境の制限により、Chromeの既存CDN取得とtsx起動は隔離環境外で実行した。既存BLEテストの「IMU streams a converted immutable struct through one port and logs it once」は現在のHEADでコメントアウトされたIMUのconsole.logを待つため失敗する。ログ有効化や既存テスト変更は今回のAI追加に含めない。

既存BLE・サーボ・IMU・Plotの残る23件は、最終ソースで上記ログ待ち1件を除いて再実行し、すべて成功した。ソース更新中の実行では3件に状態待ちタイムアウトが出たため、再実行は更新後にViteを再起動して行った。

既存tests/test.pyは公開ビルド4178番でWebGPU・game・diagram・algebra・movieの全5アプリが成功した。開発版の初回実行はPlaywright driverが途中終了したため、公開版の単独再実行でNODE_OPTIONS=--max-old-space-size=4096を指定した。Python 3.12と既存tmp/ble-run-python.pyを使い、元の回帰テストソースは変更していない。

## 音声認識とAIチャット（2026-10-13）

[speech-ai-chat.json](../public/diagram/data/speech-ai-chat.json)をdiagramのcanvasへドロップし、AIChatBlockの接続ボタンからキー・モデルを設定する。Startを押し、SpeechRecognitionBlockが「聞き取り中… 話してください」と表示してから日本語で質問する。初回のマイク権限を許可する。単発認識の終了後に確定文字列をAIへ送り、回答をTTSへ渡す。「認識終了」はそこまでの音声の結果を待ち、全体Stopは結果を破棄して中断する。失敗時はエラーを表示し、Startで再試行する。認識結果は読み取り専用で、保存・コピーには言語設定のみを含める。入力文字列を修正する用途には既存InputTextBlockを使う。

ブラウザーのSpeechRecognition／webkitSpeechRecognitionを機能検出し、未対応・権限拒否・無音・空結果・通信失敗・30秒タイムアウトではAIやTTSへ進まない。認識はブラウザーのサービスに依存するため、端末内処理・オフライン動作を保証しない。[Web Speech API仕様](https://webaudio.github.io/web-speech-api/)。AndroidでのHTTPS配信・マイク権限・実発話・実際に聞こえるTTSは端末で確認する。配置した全runOnStartブロックを実行するため、最初のデモは音声認識1個で構成する。サンプルの位置は横並びなので、画面幅に応じてブロックを移動する。

TypeScriptビルド後に`node --test tests/speech-client.test.mjs`を実行する。ブラウザー検証は上記のVite・Playwright・Chrome環境変数を設定して`node --test tests/speech-browser.test.mjs`を実行する。認識・Google API・TTSは模擬する。正常な認識→AI→TTS、マイク終了待ち、認識終了ボタン、権限拒否・空結果・API未対応・タイムアウト、Stop・Clear・読込・削除・pagehide・破棄、終了イベントなしの中断、遅延イベント、再実行、ツール登録・配置、保存・コピー・JSON配線復元、720pxでの認識ブロックのDOM追従・ボタン範囲を対象とする。

追加後の検証は`npm.cmd run verify`、Nodeの認識10件・既存AI3件・ライフサイクル5件が成功した。5188番のViteとインストール済みChromeで音声認識ブラウザー10件を実行し、後から追加したツール配置・実サンプルJSON読込1件を単独実行して成功した。既存AIチャットのブラウザー回帰29件も成功した。認識結果欄・認識終了ボタン・配線の画面画像を確認し、更新した設計文書のローカルリンクにも欠落がないことを確認した。

最初のChrome実行は既存CDNへのアクセス制限でdagre等を読めず、音声認識へ進む前の画面初期化に失敗した。CDNにアクセスできる環境で再実行し、模擬AIのモデル情報応答を正した後に成功した。初回Viteビルドは詳細診断なしの終了コード1だったため、`NODE_OPTIONS=--max-old-space-size=4096`を指定してverifyを再実行した。実発話・ブラウザーの実認識サービス・Google実通信・スピーカー出力・Android・HTTPS公開・既存5アプリの大規模回帰は今回未確認。720px検証は認識ブロックの配置・DOM追従・ボタン範囲であり、全ツールの小画面対応を意味しない。

## 構造体ポートとBLE・サーボ・IMU・Plotブロックの確認

`tests/ble-browser.test.mjs` はVite開発サーバーとテスト用Chromeを使う。実Web Bluetooth APIは模擬し、ツールボックスからの配置、canvasのクリック／タップ・ドラッグ取消、機器選択取消、非対応機器、INFO ACK・PING、接続途中のClear、共有状態、JSON保存・復元、画面終了、ACKタイムアウトを確認する。IMUについては単位変換・構造体入力への伝播・数値ポートへの接続拒否・console出力・10Hz STREAMの共有と停止・IMU未検出・不正パケット・切断時の値の解除・型の保存復元も確認する。実ESP32・無線・Android実端末の確認にはならない。既存diagramのCDN依存も読み込むため、ネットワークが必要。

Plotの追加確認は、Portの有効型・両端への配線通知、測定前のField解析、実PlotlyのRGB描画、1秒ごとの3σ範囲更新、IMU以外のStruct、ブロック移動への追従、JSONによる配線復元、Clear・破棄・ライブラリ読込中のClearを含む。Plotly自体は模擬せず、BLEだけを模擬する。

サーボの追加確認は、現在のToolItemツールボックスからの配置、数値ポート配線、明示ARM、角度の100倍変換、CH・時間のパケット、入力範囲検査、即時MOVE、停止時の未送信指令取消、IMU通知の継続、CH変更、ARM書込中の削除、PCA未検出、ACKタイムアウト、全OFF通知、再接続、JSON・コピー・旧JSONのduration省略を含む。計算伝播でMOVEを重複送信しないことと、アプリStopがPWMのみを止めることも確認する。ESP32とPWM出力は模擬であり、実サーボの動作確認ではない。

2026-10-13のServoMotorBlock追加後は `npm.cmd run verify`、Nodeテスト15件、模擬BLE・サーボ・IMU・Plot画面テスト22件が成功した。最終のポート表示修正・calc維持後にverifyとサーボ6件を再実行して成功し、実際の描画も画像で確認した。既存 `tests/test_lifecycle.py` は5画面の初期化・重複起動・破棄、diagramの長時間待機取消と再実行、movie/game/WebGPUへの委譲とStop、初期化失敗時の片付けが成功した。

ブラウザーテストはViteの5184番ポートとインストール済みChromeを使用した。最初は検証環境のネットワーク制限で既存CDNのdagreを取得できなかったため、CDNを読める実行環境でサーバーとテストを起動して確認した。Pythonテストには既存のPlaywright環境とPython 3.12を使った。実ESP32への送信、実サーボ、Android、HTTPSデプロイは今回未確認。

同日の実機テスト報告後、保存した数値欄が出力ポートへ反映されず、サーボの入力がundefinedとなる読込経路を模擬ブラウザーで再現した。InputNumberBlockの数値復元とServoMotorBlockの配線時の値の取込みを修正し、ARM/MOVEのコンソール送信・ACKログも追加した。追加テストは保存値81°の復元と、実際の [ble-imu-pca9685.json](../public/diagram/data/ble-imu-pca9685.json) を使った接続・ボタンクリック・入力変更・IMU併用・表示・コンソールログを確認する。実機の不反応が解消したかは別途確認する。

この修正後、5186番ポートのViteと模擬BLEでサーボテスト8件が成功した。受信結果の表示とコンソールのARM/MOVE送信・ACKログを確認し、`npm.cmd run verify`も成功した。入力値・移動時間・配線など、提供されたデータファイルの内容は変更していない。

サーボを実機で確認するときの操作例は次のとおり。

1. DeviceConnectionBlock、InputNumberBlock、ServoMotorBlockを配置し、数値出力をサーボの入力ポートへ配線する。
2. BLE接続ボタンでESP32へ接続し、ServoMotorBlockでCH（例: 0）と時間（例: 1000ms）を指定する。
3. 「90°で有効化」を押す。この操作で90°のPWM指令が出る。
4. 数値入力へ105を入れる、または入力済みなら「入力角度へ移動」を押す。60～120°の範囲で値の変更に追従する。
5. 「このCHを停止」と「全サーボ停止」を確認する。停止後・再接続後は改めて有効化する。IMUを併用していれば、全サーボ停止で計測通知は継続する。

以前の即時指令に合わせる場合は移動時間を0msにする。初期1000msでは、その時間をかけて目標へ補間する。コンソールの`Servo input`で入力角度・armed状態、`BLE servo send`で送信、`BLE servo ACK`でESP32の受付を確認できる。入力変更だけで毎回有効化をやり直す必要はない。

実行例（別ターミナルでViteを起動）。`playwright-core`はテスト用の補助フォルダーなどに準備し、モジュールの入口とChromeの実際のパスを指定する。アプリの実行時依存ではない。

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5175 --strictPort
# 別ターミナル
$env:UROA_TEST_BASE_URL = 'http://127.0.0.1:5175/'
$env:UROA_PLAYWRIGHT_MODULE = '.\tmp\p0\tools\node_modules\playwright-core\index.mjs'
$env:UROA_BROWSER_EXECUTABLE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node --test tests/ble-browser.test.mjs
```

ソース編集によるHMRの更新時刻付きimportと、テストの直接importが別のモジュールインスタンスになることがある。テストが画面と同じ共有接続を参照するよう、専用のViteサーバーをソース変更後に起動してから実行する。

純粋な型定義のテストはブラウザー不要。先にTypeScriptをビルドし、入れ子の検証・複製・freeze・型参照の復元・登録エラーを確認する。

```powershell
npm.cmd run build:all
node --test tests/data-type.test.mjs tests/plot-data.test.mjs tests/lifecycle.test.mjs
```

`plot-data.test.mjs` はFieldからのパネル・系列の生成、母標準偏差、系列別の平均を使う3σ範囲、定数・空データの軸、履歴の時間窓・最大件数、入力検証を確認する。

公開ビルドのPlotly読込は、ソースモジュールを直接importしない専用テストで確認する。ビルド完了後にpreviewを起動し、実際のcanvas操作でIMUとPlotを配置・接続する。

```powershell
npm.cmd run verify
npm.cmd run preview -- --host 127.0.0.1 --port 4177 --strictPort
# 別ターミナル。上記のPlaywright・Chromeの環境変数も設定する
$env:UROA_PREVIEW_BASE_URL = 'http://127.0.0.1:4177/'
node --test tests/plot-preview.test.mjs
```

IMUの初回実装時（2026-10-12）に `npm.cmd run verify`、構造体型のNodeテスト5件、ライフサイクルのNodeテスト5件、模擬BLE・IMU画面テスト12件が成功。後者はタブ非表示・ブラウザー非対応時の無効化と、既存手続きブロックのドラッグ・ポート接続も確認した。

同日のPlotBlock追加後は `npm.cmd run verify`、Nodeテスト15件（型5・グラフデータ5・ライフサイクル5）、模擬BLE・IMU・Plot画面テスト16件、公開版のPlot確認1件が成功した。公開版ではローカルのPlotlyチャンク読込とcanvasによるIMU→Plot配線を確認した。実際のグラフ表示でField名、RGB、左右のパネル、凡例・時間軸の配置を画像でも確認した。

既存5アプリの回帰テストも公開版4177で成功した。開発版の確認中にPlaywright driverが終了したため、単独の公開版再実行ではNODE_OPTIONS=--max-old-space-size=4096を設定した。元のテストソースは変更していない。検証中に一度、公開成果物のWebGPU資産が欠けた状態で起動に失敗したため、単独でverifyを完了して静的確認と公開版のブラウザー確認をやり直した。PlotBlockの実機・Androidでの表示とHTTPSデプロイは未確認。ユーザーからのIMU実機確認報告と区別する。

構造体・IMUの追加後も、既存 `tests/test.py` のWebGPU・game・diagram・algebra・movieが成功した。WindowsのPythonランチャーが変わったため、今回だけ `tmp/ble-run-python.py` から既存の `tmp/p3-venv/Lib/site-packages` を読み、インストール済みChromeをheadlessで使った。元のテストソースは変更せず、無期限のconsole待機だけ実行時に60秒へ制限した。IMU追加後の実機接続、実Android、HTTPSへのデプロイは未確認。BLE接続自体はユーザーから動作確認済みとの報告がある。

`check:dist` はルートと5アプリのHTML、ローカルのscript・stylesheet・modulepreload参照、ルートの5アプリへのリンク、`webgpu/public/` からコピーする資産を確認する。未変換のTypeScript参照や欠落を検出すると終了コード1を返す。GPU計算、画像の正しさ、外部CDNの到達性は判定しない。

## 旧コマンドの扱い

`python build_all.py` は、スクリプトのあるuroaルートで `npm run build` を実行する入口となった。以前の子dist・公開資産の更新時刻による同期は廃止した。公開HTMLを開発用HTMLで上書きしない。npmの終了コードをそのまま返す。

`tsc-all.bat` は、バッチのあるuroaルートで `npm.cmd run build:all` を呼び、終了コードを返す。TypeScript対象の一覧は `tsconfig.sys.json` に集約する。

`web.py` はFlaskで `dist/` を配信する別の入口として継続する。今回、配信処理は変更していない。未使用の `vite.config.base.ts` と依存の削除は別作業とする。

## Python・Playwrightの準備

以前のテストを実行できたPython環境を優先して使う。新しい環境ではPython 3とPlaywright、Chromiumが必要。

```powershell
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
```

WindowsでPythonランチャーを使う場合は、`python` を `py -3.12` など利用するPython 3の指定へ置き換える。npmの `test:e2e` はPATH上の `python` を使うため、同じ環境へPlaywrightを導入する。[Playwright公式手順](https://playwright.dev/python/docs/library)

`requirements.txt` は依存の宣言であり、現時点でPython版Playwrightのバージョンは固定していない。ユーザーが従来の確認に使った環境のバージョンは未取得。

## 回帰テストの実行

ターミナル1で対象のサーバーを起動し、ターミナル2でテストを実行する。`--strictPort` により指定ポートが使用中なら起動を止め、別ポートや別サーバーを意図せずテストすることを避ける。

開発環境:

```powershell
# ターミナル1
npm.cmd run dev -- --port 5173 --strictPort

# ターミナル2
npm.cmd run test:e2e -- --base-url http://localhost:5173/
```

公開ビルド:

```powershell
# ターミナル1
npm.cmd run verify
npm.cmd run preview -- --port 4173 --strictPort

# ターミナル2
npm.cmd run test:e2e -- --base-url http://localhost:4173/
```

Pythonから直接 `python tests/test.py --base-url http://localhost:4173/` でも実行できる。接続先は引数、環境変数 `UROA_TEST_BASE_URL`、既定値 `http://localhost:5173/` の順に決まる。

教材・座標操作・実行順（webgpu、game、diagram、algebra、movie）、画面を表示する設定、待機方法は既存テストのまま。`timeout=0` のコンソール待機も維持しているため、期待する通知が来ない場合は手動中断が必要となる。サーバーの自動起動・終了、CI用設定は追加していない。P3専用の確認は別のテストへ追加した。

## 操作JSONの保存・読込の確認

保存形式や操作クラスを変更するときは、既存の5アプリ回帰テストに加えて、次の専用テストを使う。Python・Playwrightの準備は上記と同じ。サーバーは別ターミナルで起動しておく。

```powershell
npm.cmd run dev -- --port 5173 --strictPort
# 別ターミナルで実行
python tests/test_operation_json.py --base-url http://localhost:5173/
```

`test_operation_json.py` はソースモジュールを読み込むため、Vite開発サーバーに対して実行する。previewには既存 `tests/test.py` を使う。公開教材22件、全7種類の操作、空データの読込→toJson→JSON文字列化→再読込を比較し、旧形式の拒否が画面を消去しないこと、編集画面のSaveと再生で操作・図形・関係ログが一致することを確認する。比較時は採番されるoperationIdを除く。ClickShape.toJsonは座標を小数2桁に丸めるため、任意精度の座標は完全一致せず、その例も結果に表示する。Firebaseへの実際の読み書きは含まない。

## P2での確認（2026-10-11）

- `npm.cmd run verify`: 成功。型診断なし、Vite 7.3.7、169モジュール変換、92項目コピー。gameの静的・動的importが混在する既存警告2件は残る。
- 成果物のコピーを使い、開発用WebGPU HTMLによる上書き、JS欠落、WebGPU資産欠落が終了コード1で検出されることを確認。
- `tsc-all.bat`: 成功。
- Python 3.12でPythonファイルの構文、およびビルド入口が成功0・失敗7を返すことを確認。
- `py -3.12 build_all.py` による実際の公開ビルドも成功。上の失敗7の確認はsubprocessを模擬した終了コード伝播の確認であり、実際のビルド失敗を起こしたものではない。
- Vite開発・preview配信でルートと5アプリのHTML、開発時の変換済みTypeScript入口、公開時のJSをHTTPで確認。サーバーは確認後に終了した。ブラウザー操作の確認ではない。
- 起動できたPython 3.12にはPlaywrightがないため、今回の回帰テストは未実行。過去の成功結果は [dependency-update.md](dependency-update.md) のユーザー実行結果と区別する。

## P3専用の確認

[起動・終了仕様](app-lifecycle.md)の変更では、既存テストに加えて次を実行する。Python環境とブラウザーの準備は上記と同じ。

```powershell
# 初期化順序、重複、失敗、初期化中の停止・破棄、後片付けの失敗
npm.cmd run test:lifecycle

# サーバーは別ターミナルで起動しておく
npm.cmd run test:e2e:lifecycle -- --base-url http://localhost:5173/
npm.cmd run test:e2e:lifecycle -- --base-url http://localhost:4173/
```

`tests/test_lifecycle.py` は5アプリの直接起動・重複起動・破棄、diagramの60秒待機の停止と再実行、子アプリの停止・画面復帰、停止後のGPU追加送信、HTTP失敗時の状態・破棄を確認する。確認用データは現行の保存形式で作り、旧教材の互換性とは分ける。

### P3での実行結果（2026-10-11）

- `npm.cmd run verify`: 成功。TypeScript診断0、173モジュール変換、92項目コピー、成果物チェック成功。既存のimport混在警告2件は残る。
- `node --test tests/lifecycle.test.mjs`: 5件成功。
- 既存 `tests/test.py`: 開発サーバー5183とpreview4183の両方でwebgpu・game・diagram・algebra・movieすべて成功。
- P3専用のブラウザ確認: 開発5183・preview4183の両方で成功。5アプリの直接・重複起動と破棄、60秒待機の停止・再実行、diagramからmovie・game・webgpuの停止と復帰、停止後500msのGPU追加送信なし、HTTP失敗時の状態と後片付けを確認。

検証中、複数のブラウザーを並行実行した回ではPlaywrightのdriverがメモリ不足で終了した。単独実行で確認する。連携テストで見つけたWebGPUの資産パスとmovie停止後の件数assertは修正済み。ブロック用のテスト入力もInputNumberBlockのvalueとInputTextBlockのtextに合わせた。

検証では作業フォルダー内の `tmp/p3-venv` にPython 3.12・Playwright 1.63.0を準備し、既存のChromiumを使用した。通常の実行コマンドのPython環境は利用者の環境で準備する。`tests/test.py` のSHA256は変更前後とも `FE2F4527A91AAFEDF7C23326280C3EC2BCB44D9C4DEC9037E90F76C5885886FD`。

音声を実際に聞いての確認、全GPUデモの数値・停止、Android、ESP32、Firebaseの外部操作は未検証。GPU停止の専用確認はdiagram経由のfdtdパッケージを対象とする。

## ServoMotorBlockの角度／速度対応（2026-10-28）

角度60〜120度と方向付き速度−100〜100%を選択できるようにした。速度0で有効化し、モード変更では旧指令を取り消してCHを無効化する。速度0の中立指令とDISABLE/STOPを区別する。旧JSONは角度モードで復元する。

対応ファームウェアは隣接するesp32リポジトリーのdiagram-controlと共通Servo・Protocol。opcode 8/9、符号付き0.01%とStatus bit4、モード不一致code=7を追加し、旧操作1〜7とサイズは維持する。

検証結果:

- `npm.cmd run verify`成功。TypeScript・公開ビルド・公開成果物の静的確認を完了。既存gameのimportに関する警告は継続。
- `tests/ble-browser.test.mjs`のサーボ関連12件が最終実行で成功。負の速度のバイト列、速度0とDISABLEの区別、範囲・モード検査、旧ファームウェアでの拒否、切り替え中の待機指令取消、JSON・コピー・DOM破棄と既存の角度制御を模擬BLEで確認した。条件は`UROA_TEST_DIAGRAM_ONLY=1`、ローカルCDNミラーとテスト用Chrome。開発サーバーのHMR後に参照が分かれた実行を除き、再起動したサーバーで確認した。
- 速度モードで後から表示するボタンの描画コンテキスト未設定を検出し、`setContext2D()`で初期モードによらず設定するよう修正した。修正後の画面もスクリーンショットで確認した。
- 別リポジトリーのdiagram-controlは`esp32dev`・`xiao_esp32s3`の両方でビルド成功。検証用の同じ相対配置と短いパッケージ参照パスを使い、コンパイル・リンク・サイズ確認・バイナリー生成を完了した。

全アプリのブラウザー起動、実BLE/Wi-Fi、実サーボの中立・方向・速度・信号無効化時の挙動、実機への書き込み、Arduino製の他マイコンは未確認。C++のI2C操作を模擬実行した試験ではない。
