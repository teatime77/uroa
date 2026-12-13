# Python VM の解析と、ディープラーニング・フレームワーク再設計案

> [!NOTE]
> 2026-12-01 時点のソースを読んだ結果です。ビルド・実行による確認はしていません。「実装済み」はソース上にあるという意味で、ブラウザーや実機で動作を確認したという意味ではありません。

---

## 第1部　現在の Python VM の仕組み

### 1.1 全体の流れ

```mermaid
flowchart TD
    SRC["Pythonソース (PythonBlock)"] --> LEX["lex.ts / parser.ts<br/>構文木 syntax.ts"]
    LEX --> SEM["semantic.ts<br/>名前解決・静的型推論・スロット配置"]
    SEM --> BC["bytecode.ts<br/>version 7/8 バイナリ"]
    SEM --> KA["kernel.ts<br/>@kernel の制約検査"]
    KA --> KIR["kernel-ir.ts<br/>型付き数値IR"]
    KIR --> KC["kernel-c.ts<br/>共通C + manifest + kernelSetHash"]
    BC --> VM_E["ESP32: C++ BytecodeVM<br/>(BLE/Wi-Fi で転送)"]
    BC --> VM_B["ブラウザ: 同じVMを Emscripten で Wasm 化<br/>browser-vm-worker.ts"]
    KC --> WCC["browser-kernel-worker.ts<br/>wcc → Binaryen → 計算用Wasm"]
    WCC --> VM_B
    KC -. 未実装 .-> COLAB["Colab: 共有ライブラリー"]
    KC -. 未実装 .-> ESPK["ESP32: ファームウェアに組込み"]
```

| 層 | 主なソース | 役割 |
|---|---|---|
| 字句・構文 | [lex.ts](../../diagram/ts/python/lex.ts), [parser.ts](../../diagram/ts/python/parser.ts), [syntax.ts](../../diagram/ts/python/syntax.ts) | 再帰下降解析。INDENT/DEDENT、型注釈、デコレーターを保持する |
| 意味解析 | [semantic.ts](../../diagram/ts/python/semantic.ts) | **静的型付き**（int / float / str / None / object(classId)）。機器API・自作NumPy（module-api.ts）の束縛、`launch` の解決 |
| コード生成 | [bytecode.ts](../../diagram/ts/python/bytecode.ts) | 0x01〜0x28 のスタック型命令。ヘッダーは64バイト（v7）または96バイト（v8 で kernelSetHash を追加） |
| VM | [bytecode_vm.h](../../../esp32/lib/vm/include/bytecode_vm.h) / bytecode_vm.cpp（esp32リポジトリー） | 値スロットVM。ESP32 とブラウザで**同じC++ソース**を使う |
| 配列 | [numpy_native.h](../../../esp32/lib/vm/include/numpy_native.h) | ndarray（float32 / uint8 / object、rank 1〜4）を GC ヒープ上に置く |
| 数値カーネル | [kernel.ts](../../diagram/ts/python/kernel.ts), [kernel-ir.ts](../../diagram/ts/python/kernel-ir.ts), [kernel-c.ts](../../diagram/ts/python/kernel-c.ts) | `@kernel` の関数を C に変換し、`launch()` で一度にまとめて実行する |
| ブラウザ実行 | [browser-runtime.ts](../../diagram/ts/python/browser-runtime.ts), [browser-vm-worker.ts](../../diagram/ts/python/browser-vm-worker.ts), [host.cpp](../../../esp32/app/diagram-control/browser/host.cpp) | VM と計算用 Wasm を同じ Worker に置き、同期的に呼び出す |

### 1.2 VM の中身（[bytecode_vm.h](../../../esp32/lib/vm/include/bytecode_vm.h)）

- **Value**：`type`、`classId`、共用体（int32 / float32 / ハンドル / GC 参照）の組。数値は **32bit 固定**。
- **メモリー**：スタック 1024、大域 1024、フレーム 64。GC ヒープは `MaxHeapBytes = 128KiB` で、ブラウザでも同じ定数を使う（[L21-22](../../../esp32/lib/vm/include/bytecode_vm.h#L21-L22)）。
- **実行モデル**：`tick(budget)` が決まった命令数だけ実行する協調型。`loop()` から呼ぶ前提。
- **外部呼出し**：
  - `CALL_NATIVE`：機器API。生成された `NativeApi` 表を使い、引数と結果の有限性を検査する。`NativePending`（[L66](../../../esp32/lib/vm/include/bytecode_vm.h#L66)）を返すと、次の tick で同じ命令を再試行する。**非同期処理を待つ仕組みが既にある。**
  - `CALL_NUMPY` / `GET_ITEM` / `SET_ITEM`：自作 NumPy を使う。要素ごとに VM 命令として実行するので遅い。
  - `CALL_KERNEL`（0x28、ブラウザ専用・`#ifdef __EMSCRIPTEN__`）：`KernelApi`（[L173-177](../../../esp32/lib/vm/include/bytecode_vm.h#L173-L177)）を通して計算用 Wasm を一度だけ呼ぶ。有限性は検査しない。
- **デバッガー**：命令先頭の bit7 をブレークポイントに使い、Paused 状態でスナップショットを取る。

### 1.3 数値カーネル経路（GPU 化の土台）

```python
@kernel
def saxpy(i: int, a: float, x: InF32, y: InF32, out: OutF32) -> None:
    out[i] = a * x[i] + y[i]

launch(saxpy, n, 2.0, x, y, out)
```

- **契約**（[kernel.ts L95-100](../../diagram/ts/python/kernel.ts#L95-L100)）：1回の実行が1要素を担当し、書き込めるのは `out[i]` だけ。実行順序に依存しない。atomic・バリア・共有メモリーは使えない。
  → これは **GPU のスレッドモデル（1スレッド＝1出力要素）と同じ形**です。設計書の末尾にも「将来の WebGPU/CUDA はこの IR から別の生成先を追加する」と書かれています（[numeric-kernel.md L277](../../../esp32/app/diagram-control/docs/numeric-kernel.md#L277)）。
- **IR**（[kernel-ir.ts L31-87](../../diagram/ts/python/kernel-ir.ts#L31-L87)）：構文木や VM から独立した型付き木（literal / variable / load / length / cast / unary / binary / logical / compare / builtin / call と、assign / store / if / while / for）。i32・f32・bool の型と暗黙の昇格は、この段階ですべて確定しています。
- **成果物**：共通 C ＋ manifest ＋ `kernelSetHash`（SHA-256）。ブラウザでは wcc → Binaryen（O3、fast math）で Wasm にし、VM のメモリーとの間で**毎回配列全体をコピー**します。

### 1.4 ディープラーニングに使う場合の不足点

| 項目 | 現状 | DL で必要なもの |
|---|---|---|
| CUDA / WebGPU | **どちらも未実装**。Colab ホストも未実装（作業計画の段階5） | WGSL・CUDA C の生成器と実行ホスト |
| 配列の次元 | カーネル内は 1次元の `InF32` / `OutF32` だけ | 多次元テンソル（バッチ×チャネル×…） |
| 実行インデックス | 1次元の `i` だけ。`//` と `%` が使えないので、i から多次元の添字を計算できない | 多次元 launch、または整数の除算・剰余 |
| 数学関数 | abs / min / max だけ | exp / log / tanh / sqrt / sigmoid など |
| 縮約 | カーネル内で入力を for ループで読む gather 形式は書ける（行列積は可能） | `sum` を式として扱えないと、微分の対象にしにくい |
| メモリーの置き場所 | launch ごとにコピーし、テンソルは VM の GC ヒープ（128KiB）にある | 重み・中間値を**デバイスに置いたまま**にする |
| 同期 | launch は同期で、終わるまで戻らない | GPU のキューに投入し、読み戻すときだけ待つ |
| 微分 | なし | 逆伝播カーネルの自動生成 |

---

## 第2部　再設計アーキテクチャの提案

### 2.1 基本方針：MkFn の考え方を「カーネル IR 上の記号微分」として組み込む

MkFn は、**添字付きの順伝播の式から、逆伝播の式を記号的に導く**方式でした。今回の VM には、これに合う性質がそろっています。

1. Python は**静的に型付け・解決**される。`launch` の対象もコンパイル時に決まる。
2. `@kernel` は**1出力要素＝1実行の純粋な式**。
3. IR が構文木・VM・出力先から独立している。

そこで、PyTorch のように実行時にテープを記録する方式は**採りません**。コンパイル時に IR を記号微分し、逆伝播カーネルを生成します。VM は学習ループの制御とテンソルハンドルの管理だけを担当し、数値計算はすべて生成カーネルが行います。

| 比較 | 実行時テープ（PyTorch 型） | コンパイル時の記号微分（提案） |
|---|---|---|
| VM の負担 | 演算ごとにノードを作るので、GC 128KiB と協調型 tick では重い | launch の列を実行するだけ |
| 教材性 | 内部の動きが見えにくい | **生成された逆伝播の式を表示できる**（MkFn と同じ） |
| 既存構成との整合 | VM に新しく大きな仕組みが必要 | kernel.ts → IR → 生成器の流れを延ばすだけ |
| 制約 | 動的グラフが書ける | 学習ステップは静的なグラフに限る（教材なら十分） |

### 2.2 層構成

```mermaid
flowchart TD
    subgraph Compile["コンパイル (TypeScript, ブラウザ内)"]
        P["Python: @kernel 層定義 + 学習ループ"] --> S["semantic.ts / kernel.ts 拡張<br/>多次元テンソル型・sum・数学関数"]
        S --> IR["テンソルIR (kernel-ir.ts 拡張)<br/>添字式 + 縮約 sum"]
        IR --> AD["kernel-ad.ts (新規)<br/>記号微分・添字の逆写像・簡約"]
        AD --> IR2["順伝播IR + 逆伝播IR"]
        IR2 --> G1["kernel-c.ts<br/>CPU: ESP32 / Wasm"]
        IR2 --> G2["kernel-wgsl.ts (新規)<br/>WebGPU"]
        IR2 --> G3["kernel-cuda.ts (新規)<br/>CUDA C"]
        S --> BC["bytecode.ts<br/>CALL_KERNEL + 自動生成 backward 関数"]
    end
    subgraph Run["実行"]
        BC --> VM["共通 C++ VM<br/>制御・テンソルハンドルだけを扱う"]
        VM -->|KernelApi| H1["ブラウザ Worker:<br/>WebGPU ホスト (TS)"]
        VM -->|KernelApi| H2["Colab: Linux VM ホスト<br/>NVRTC + CUDA Driver API"]
        VM -->|KernelApi| H3["Wasm / ESP32: C 実行<br/>(推論・勾配チェック)"]
    end
```

### 2.3 Python 側の書き方（案）

```python
@kernel
def linear(t: int, j: int, x: In[T, I], w: Param[J, I], b: Param[J], y: Out[T, J]) -> None:
    y[t, j] = sum(w[j, i] * x[t, i] for i in range(I)) + b[j]

@kernel
def act(t: int, j: int, a: In[T, J], y: Out[T, J]) -> None:
    y[t, j] = tanh(a[t, j])

@kernel
def sgd(k: int, lr: float, w: Param[K], dw: Grad[K]) -> None:   # 最適化も生徒が書く
    w[k] = w[k] - lr * dw[k]

x = tensor((T, I)); w = param((J, I)); ...
for epoch in range(100):
    launch(linear, (T, J), x, w, b, a)       # 先頭の実行インデックス (t, j) は launch の形状から決まる
    launch(act, (T, J), a, y)
    launch(mse, (T, J), y, target, loss)
    backward(loss)                            # コンパイラーが逆順の launch 列を生成する
    launch(sgd, (K,), 0.01, w, grad(w))
```

- **型**：`In[...]`（入力）、`Out[...]`（出力。逆伝播のために保持する）、`Param[...]`（学習パラメーター）、`Grad[...]`（勾配。コンパイラーが割り当てる）。形状は記号定数で表す。
- **`sum(式 for v in range(N))`**：縮約を純粋な式として書く。微分の対象にできる形はこれに限り、while・break を含むカーネルは微分しない（従来どおり C/GPU で実行だけはできる）。
- **`backward(loss)`**：静的に解決した launch の列を逆順にたどり、逆伝播カーネルの launch 列を**バイトコードとして生成**する。VM に新しい命令は不要です。

### 2.4 記号微分パス（kernel-ad.ts、中心となる新規処理）

`linear` を例にすると、出力 `y[t,j]` に対して入力 `x` を添字 `(t, i)` で読み、縮約変数は i です。

$$\delta x[t,i] = \sum_j w[j,i]\,\delta y[t,j],\quad \delta w[j,i] = \sum_t x[t,i]\,\delta y[t,j],\quad \delta b[j] = \sum_t \delta y[t,j]$$

手順は次のとおりです。

1. **局所微分**：式木を微分する（積・商・合成、tanh・exp などの導関数表）。tanh のように順伝播の出力を再利用できる関数（`1 - y²`）は、`Out` を参照する形にする。
2. **添字の逆写像**：入力の読取り添字が「出力添字 ± 縮約変数 ± 定数」のような**係数 ±1 のアフィン式**なら、勾配側の添字について解き直す。逆伝播も「1スレッド＝1勾配要素の gather 形式」になるので、**現在の `out[i]` だけに書く契約を守ったまま GPU で実行できる**。
   - 畳み込み `x[t+u]` → `δx[s] = Σ_u w[u]·δy[s-u]` とし、範囲 `0 ≤ s-u < T` の if を自動で付ける。
   - ストライド `x[2t+u]` は剰余の条件が必要になる（整数の `%` を IR に追加する）。
   - 逆写像を作れない添字（gather のインデックスが配列の値で決まるもの等）は、**診断エラー**にする。atomicAdd による scatter は将来の別仕様とする（既存設計の方針どおり）。
3. **複数の読取りの合算**：同じ入力を複数の箇所で読む場合は、項ごとに上の処理を行い、和にまとめる。
4. **簡約**：0・1 の除去、定数畳み込み、共通部分式の除去。uroa の `algebra/` に記号簡約があれば再利用を検討する（未確認）。
5. **表示**：生成した逆伝播の式を、Python と LaTeX の両方で表示する（MkFn の教材的価値をそのまま残す）。

### 2.5 生成器（同じ IR から3つ）

| 生成先 | 1要素の対応付け | 配列の受渡し | 備考 |
|---|---|---|---|
| C（既存の kernel-c.ts を拡張） | 多重ループ | ポインター＋形状 | ESP32 での推論、Wasm での勾配チェック |
| WGSL（新規） | `@builtin(global_invocation_id)` から多次元の添字を計算 | `storage` バッファー（`read` / `read_write`） | ワークグループは固定（例：64）。f32 だけ |
| CUDA C（新規） | `blockIdx * blockDim + threadIdx` | デバイスポインター | NVRTC で実行時にコンパイル。fast math は `--use_fast_math` |

3つの生成器は kernel-c.ts と同じく「IR の木を文字列に出力する小さなクラス」とし、共通化は式の出力部分だけにとどめます（過度な抽象化を避けるため）。kernelSetHash は生成先ごとのコードを入力に含めて分けます。

### 2.6 実行時：テンソルを VM の外のデバイスに置く

- **テンソルハンドル**：VM の既存の「機器ハンドル」（`Type::Object` ＋ classId）として扱う。値はデバイスのバッファー番号だけで、データは VM の GC ヒープに置かない。そのため **128KiB の制約を受けない**。`stop()` 時の解放は、既存の `NativeApi::reset` と同じ方法で行う。
- **launch**：キューに投入してすぐ戻る（WebGPU の `dispatchWorkgroups`、CUDA の stream）。
- **読み戻し**：`tensor.numpy()` や `float(loss)` だけが同期点。WebGPU の `mapAsync` は、**既存の `NativePending` による再試行**でそのまま待てる。VM に新しい待機の仕組みは不要です。
- **ブラウザ**：WebGPU は Worker 内でも使えるので、既存の VM Worker に GPUDevice を持たせる。パイプラインは `(kernelSetHash, id)` をキーにキャッシュする。
- **Colab**：作業計画の段階5「Linux 向け VM ホスト」を CUDA 対応で作る。CUDA Driver API と NVRTC だけを使い、CPython や PyTorch には接続しない（既存方針どおり）。
- **ESP32**：CPU の C だけを使う。学習済みの重みで推論する用途に限る。

### 2.7 VM・形式への変更（最小限）

| 変更 | 内容 |
|---|---|
| CALL_KERNEL を全ホストで使う | 現在の `#ifdef __EMSCRIPTEN__` を外し、ホストごとに `KernelApi` の実装を差し替える |
| 引数の型タグ | `in_f32` / `out_f32` に、多次元テンソルのハンドルとランク・形状を追加する（host.cpp の descriptor を拡張） |
| launch の形状 | `n` を最大3次元のタプルにする（GPU のグリッドに対応） |
| 新しい命令 | **不要**。`backward` はコンパイラーが展開し、勾配バッファーの確保は NativeApi を使う |
| デバッガー | 従来どおり launch の前後で停止する。カーネル内部は対象外 |

### 2.8 段階的な作業計画

| 段階 | 内容 | 完了条件 |
|---|---|---|
| 1 | カーネル言語の拡張（多次元、`sum`、数学関数、`//`・`%`）と C 生成 | MLP の順伝播が Wasm で VM の計算結果と一致する（fast math の誤差範囲内） |
| 2 | kernel-ad.ts（gather 形式の記号微分）と `backward` の展開 | 線形層・活性化・MSE の勾配が、VM による数値微分と一致する |
| 3 | WGSL 生成器と、ブラウザ Worker の WebGPU ホスト（デバイス常駐テンソル） | 小さな MNIST の MLP がブラウザで学習できる。Wasm 版との速度差を計測する |
| 4 | Colab ホストと CUDA 生成器 | 同じ Python ソースが Colab の GPU で学習できる |
| 5 | CNN（畳み込み・プーリング）と RNN/LSTM（時間方向の添字 `t-1`） | MkFn と同じ範囲の層を再現できる |
| 6 | 教材化：生成された逆伝播の式の表示、diagram/plot による損失の可視化 | 授業で使える例題ができる |

> [!IMPORTANT]
> 現在の最優先はロボットと AI のデモ（AGENTS.md）なので、この計画はそれとは別の長期計画として扱うことを想定しています。

---

## 判断していただきたい点

1. **主な実行先**：ブラウザの WebGPU を優先するか、Colab の CUDA を優先するか（提案では、既存の Worker 構成を活かせる WebGPU を先にしています）。
2. **層の書き方**：生徒が添字付きの式で層を書く（MkFn 方式・提案）か、用意済みの層（Linear・Conv など）を組み合わせるか。
3. **微分できない添字の扱い**：診断エラーにとどめる（提案）か、GPU の atomicAdd による scatter を認めるか。
4. **数値型**：f32 だけにする（提案）か、WebGPU の f16 も扱うか。
