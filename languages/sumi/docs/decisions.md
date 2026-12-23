<!-- cspell:ignore bivariance rslint tsslint tsl corsa GritQL Rstack ByteDance GADT -->

# 設計判断の決定ログ

各判断は ADR(Architecture Decision Record)形式で短く記録する。番号は D-1 からの連番。ステータスは `確定` / `提案`(ユーザー未承認)/ `破棄`。

## D-1: Sumi lint は「合法 TS サブセット + 外部チェッカー」、transpiler は Sumi sugar で後付けする

- **ステータス**: 確定(2026-08-27)
- **判断**: Sumi lint のすべての有効なプログラムは有効な TS であり、意味も TS と完全に一致する。チェッカーはプログラムを拒否するだけで、意味を変更しない。独自構文（パイプ演算子、パターンマッチ、`let mut`、`mutable` キーワード等）は Sumi sugar の transpiler として後付けする。
- **理由**:
    - 脱出ハッチが自明になる（チェッカーを外すだけ）。TS の普及要因「捨てて JS に戻れる」の再現。
    - LSP・シンタックスハイライト・Prettier・既存 linter がそのまま使える。言語実装で最もコストが高いのはコンパイラ本体ではなくツールチェーンであり、これを全部回避できる。
    - 前例: asm.js、TypeScript `--erasableSyntaxOnly`。
- **却下した代替案**:
    - 最初から transpile 方式（ReScript 型）: ツールチェーン構築コストが莫大。また ReScript は出力 TS の品質が低く eject に耐えないという実体験があり、その品質要件を最初から満たすのは難しい。
    - 合法 TS だが意味を再解釈する方式: 同じコードが tsc とこの言語で違う意味を持つのは、脱出ハッチ要件と根本的に矛盾する。

## D-2: チェッカーは reject のみ。semantics の再解釈をしない

- **ステータス**: 確定(2026-08-27)
- **判断**: Sumi lint チェッカーが加えるのは「TS として合法だがこの言語では違法」という追加エラーのみ。TS が拒否するものを受理したり、型の解釈を変えたりしない（例: 無注釈の `number[]` を readonly と解釈する、はやらない）。
- **理由**: 再解釈は「stricter な方向」であっても破綻する。例えば `number[]` を readonly と解釈すると、readonly 値を `number[]` 引数へ渡すコードを許したくなるが、それは tsc のエラーになる。コードは常に tsc を通らなければならない以上、チェッカーにできるのは追加拒否だけである。

## D-3: Sumi sugar 構文に相当する情報は、識別子・型注釈・ディレクティブコメントの空間へエンコードし、機械的 codemod で Sumi sugar 構文へ移行可能でなければならない

- **ステータス**: 確定(2026-08-27)
- **判断**: Sumi lint では新構文を追加できないため、言語機能を TS の合法な空間に埋め込む。ただし埋め込み方は「Sumi sugar で本物の構文に一括変換できる」ことを条件とする。
- **例**:
    - mutation 許可マーカー: `mut_` prefix(Sumi lint)→ `let mut x`(Sumi sugar)。識別子名からの機械変換は自明。
    - readonly-by-default: Sumi lint では readonly 注釈を _全箇所で強制_ する → Sumi sugar で readonly をデフォルト化し `mutable` キーワードを導入する際、「注釈が全箇所にある」からこそ `readonly` の削除と `mutable` の付与が純粋に機械的になる([spec/readonly.md](./spec/readonly.md))。
- **理由**: この条件があると、Sumi lint の規則設計の良し悪しを「Sumi sugar への移行が codemod で閉じるか」で客観的に判定できる。

## D-4: `--erasableSyntaxOnly` のサブセット制限を包含する

- **ステータス**: 確定(2026-08-27)
- **判断**: enum、runtime namespace、class parameter properties、`import =` など「型を消すだけでは JS にならない構文」を禁止する。言語の型レイヤーは常に消去可能(erasable)とする。
- **理由**: Node.js type stripping・エコシステムの潮流と一致する。また Sumi sugar transpiler の TS emit を単純化する（型層と値層が絡まない）。

## D-6: 標準ライブラリは strict-ts-lib + ts-data-forge(prelude)の二層に、境界ラッパー ts-std-forge を加えた三層とする（改訂 2026-09-05）

(D-5 は削除済み。番号は相互参照を保つため欠番とする。)

- **ステータス**: 確定（2026-09-05 — D-27 で承認）。**prelude の実体は D-49 で ts-std-forge に移った**(段階 1・2 とも実施済み。ts-data-forge は当面 re-export)
- **判断**: 組み込み層（`lib.d.ts` 相当）は strict-ts-lib、言語ネイティブに見せたいユーティリティ（`pipe` / `match` / `Optional` / `Result` 等）は ts-data-forge を prelude として扱う。Sumi lint では ts-data-forge からの明示 import が必要（値の自動 import は transpiler なしでは不可能）。Sumi sugar で transpiler が prelude の import 文を自動挿入する。これに D-24 で確定した **ts-std-forge**（throw する / null を返す stdlib API の Result / Optional ラッパー）を第 3 の層として加え、標準ライブラリは **strict-ts-lib(組み込み層)+ ts-data-forge(prelude)+ ts-std-forge（境界ラッパー）の三層**とする。
- **理由**: [spec/stdlib.md](./spec/stdlib.md) 参照。型だけなら ts-type-forge 方式(global.d.mts)で Sumi lint から global にできるが、実行時の値はモジュールから来るしかない。

## D-7: compilerOptions は言語仕様の一部として一意に固定する

- **ステータス**: 確定(2026-08-27)
- **判断**: 厳密化オプションを有効にした一つの構成を言語仕様として定め、プロジェクト側で緩める余地を残さない。tsconfig は「プロジェクト設定」ではなく「言語定義」になる。型チェック関連の値は mono の `tools/configs/tsconfig/tsconfig.type-check.json` の現行値を採用する — 特に **`exactOptionalPropertyTypes` は有効化しない**（2026-08-27 決定）。
- **理由**: TS の「同じ構文でも tsconfig 次第で意味と安全性が変わる」こと自体が負の遺産（モジュール解決の選択肢の多さと同根）。[spec/compiler-options.md](./spec/compiler-options.md) 参照。

## D-8: 言語開発は新トップレベル `languages/` に置く（改訂 2026-08-29）

- **ステータス**: 確定（2026-08-28、2026-08-29 改訂）
- **判断**: 言語開発用のトップレベル `languages/` を新設し、1 言語 = 1 ディレクトリでその配下にその言語の開発用パッケージを置く。本言語は `languages/sumi/`（言語名は D-16 / D-44 で Sumi に確定）で、適合性コーパスは `languages/sumi/conformance`。workspace glob は `languages/*/*`。ディレクトリ名は既存トップレベル(libs / apps / tools)に合わせて複数形。
- **理由**: リポジトリの分類基準 — libs = npm 公開パッケージ / tools = リポジトリ開発ツール / docs = 文書 — のどれにも該当しないため（先例は strict-lib）。`languages/` とすることで、今後別の言語や本言語の Sumi sugar / Sumi refined 段階を開発する場合の置き場所に悩まない。docs 配下は CI diff ゲートの ignore 対象のため、フィクスチャ変更で code-checks が走らない問題もこれで回避される。
- **検討して不採用**: `experimental/` — 本来は実験的コードの置き場（「遺産置き場」は一時的な使い方）だが、構造的に pnpm workspace の外・全チェック対象外であることが同ディレクトリの提供する保証（依存更新で壊れない等）そのものであり、CI でゲートされ続けることが存在意義である適合性コーパスとは要件が正反対のため。
- **補足**: 将来の専用チェッカーは npm 公開するので libs/ へ置く(Phase 2)。`languages/` に置くのは公開しない開発資産のみ。
- **現況(2026-09-16)**: 専用チェッカーは D-55 で `@sumi-lang/checker`(`languages/sumi/checker`)として作った。非公開のうちは `languages/` に置き、publish する段で `libs/` へ移す（`@sumi-lang/cli` と同じ — D-46 / D-50）。区分そのものは変わらない。

## D-9: 適合性フィクスチャはルート `.prettierignore` で除外する

- **ステータス**: 確定(2026-08-28)
- **判断**: `languages/sumi/conformance/fixtures` をルート `.prettierignore` に追加し、フィクスチャを byte-for-byte で保存する（パッケージ内にも同内容の `.prettierignore` を併置 — package cwd からの fmt は root の ignore を読まないため。CLAUDE.md に例外として注記済み）。
- **理由**: フィクスチャは検査対象のコードそのものであり、フォーマッタの書き換え（例: `<T,>` の trailing comma 除去）は検査対象を消してしまう。Prettier の除外はルートの `.prettierignore` のみ有効(CLAUDE.md)。

## D-10: Phase 1 の subset ESLint preset は独立パッケージにする

- **ステータス**: 確定(2026-08-28)
- **判断**: eslint-config-typed 内の新 preset ではなく、独立パッケージとして実装する。
- **理由**: 言語プロジェクトの独立性を優先する（ユーザー決定）。eslint-config-typed のルール定義・オプションは依存として再利用する。

## D-11: Sumi sugar のファイル拡張子は 1 つだけ新設し、常時 JSX 文法とする

- **ステータス**: 確定(2026-08-29)
- **判断**: `.mts` / `.ts` / `.tsx` のような拡張子の複数化はしない。Sumi sugar の独自拡張子は 1 つだけ（名称は言語名とともに決定）で、その文法は常に JSX を含む（tsx 相当）。
- **理由**: 複数拡張子に意味がない。TS が `.ts` / `.tsx` を分けた原因は文法の曖昧性 — `.ts` の angle-bracket 型アサーション `<T>x` と、`.tsx` の arrow ジェネリクス `<T>(...)` が、それぞれ JSX 要素と衝突する — だが、この言語は angle-bracket アサーションを文法から除去し（`as` のみ。unsafe なものはそもそも禁止）、arrow ジェネリクスに `<T,>` を強制する([spec/jsx.md](./spec/jsx.md))ため、**単一の JSX 込み文法に曖昧性が残らない**。
- **補足**: Sumi lint は合法 TS なので従来どおり `.mts` / `.tsx` を使う。`<T,>` を拡張子非依存で常時強制しておくことが、Sumi sugar での単一拡張子移行を機械的にする（D-3 と同型）。

## D-12: class は全面禁止する（classes.md 選択肢 1）

- **ステータス**: 確定(2026-08-29)
- **判断**: class 構文（宣言・式・`extends`・`this`）を言語から除去し、closure ベースの factory 関数 + 構造的 interface + tagged union に一本化する。
- **理由**: synstate core の全面書き換え実験([#1703](https://github.com/noshiro-pf/mono/pull/1703)、マージ済み)で closure 置き換えがシンプルかつ汎用に機能することを確認した。leaf 実装は簡潔になり（−184 行）、「未完成 `this` の漏れ」も構造的に消える。
- **帰結**: `this` は全面禁止（functions.md の「class 内のみ許可」条項は消滅）。`#` private・`protected`・getter/setter の class 文脈の論点も消滅し、getter/setter に残るのは plain object の遅延評価ユースケースのみ。外部 class ライブラリ（DOM、`Error` 等）の消費・カスタム Error の扱いは境界の論点として残る([spec/classes.md](./spec/classes.md))。

## D-13: オーバーロードを許容し、named function はオーバーロード時のみ許可する

- **ステータス**: 確定(2026-08-29)。**結論は維持、根拠は D-58 で差し替え(2026-09-10)**
- **判断**: 関数オーバーロードは言語機能として許容する。`function` 宣言は「オーバーロードシグネチャを伴う場合のみ」合法とし、それ以外は arrow function に統一する。チェッカーに条件付き許可ルールを実装して記法の一意性（同じものを書く方法が 1 つ）を担保する。
- **理由**: `arguments` と `this` を禁止した状態では、named function と arrow function の安全性の差はほぼ消える。一方 arrow ではオーバーロード宣言が書きづらい（実装シグネチャの型付けが緩む）。
- **根拠の訂正(D-58)**: 「arrow では書きづらい」は測ってみると弱い。実際の理由は **戻り値が引数の型で変わるオーバーロードは arrow の記法では `as` 無しに書けない**ことである（呼び出しシグネチャを並べたオブジェクト型への代入検査は実装が全シグネチャを満たすことを要求するため）。また D-13 は「オーバーロードを許容する」とだけ言っていて**何をオーバーロードで書いてよいか**を決めていなかった。その線引きが D-58。

## D-14: mutability prefix は `mut_` の一種類のみ

- **ステータス**: 確定(2026-08-29)
- **判断**: 現行 eslint-config-typed の 4 パターン(`^mut_` / `^_mut_` / `^#mut_` / `^draft`)を `^mut_` の 1 つに統一する。
- **理由**: `_` prefix は unused parameter 用だが、使わない引数は readonly で問題なく `_mut_*` の存在意義がない。`#mut_` は class 内でのみ出現し、class 禁止(D-12)で不要。immer の draft は `mut_draft` を強制しても痛くない。

## D-15: コンストラクタ関数の静的呼び出しを全面禁止する

- **ステータス**: 確定(2026-08-29)。**代替 API の置き場は D-41 で ts-std-forge に確定**(2026-09-06)
- **判断**: `Boolean(x)` / `Number(x)` / `String(x)` / `Array(x)` などコンストラクタ関数の関数呼び出し（new なし）をすべて禁止し、代替の生成関数を **ts-std-forge** から提供する。
- **理由**: これらは暗黙変換の関数形であり、意図（パース・変換・判定）が名前に現れない。専用の生成関数（例: `SafeNumber.parse` / `SafeNumber.parseInteger`）に置き換えることで、変換の失敗が `Result`/`Optional` として型に現れる。
- **TODO**: ~~ts-data-forge 側の生成関数の網羅（`Boolean`/`String`/`Array` 代替）は未実装~~ → **D-41 で置き換え(2026-09-06)**。禁止対象と代替の対応表は D-41、`Array(n)` の代替 `SafeArray` は D-54(2026-09-09)。`Boolean(x)` / `Object(x)` / `Function(...)` は代替を置かない(D-41)。

## D-16: 言語名は Sumi、拡張子は `.sumi`

- **ステータス**: 確定（2026-09-07。2026-08-29 の当初決定を D-44 で差し替え）
- **判断**: 言語名を **Sumi**、Sumi sugar の単一拡張子(D-11)を **`.sumi`** とする（ユーザー決定）。
- **理由**: 拡張子は言語名そのもので、著名な言語・形式・既存略語との衝突がない。
- **日本語表記**: **澄**(Sumi)— 濁りがなく澄んだ状態を表す（ユーザー決定、2026-09-08）。旧名の表記「粒」が README の見出しに残っていたので同日に差し替えた。
- **帰結**: `languages/sumi/`、`languages/sumi/docs/`、パッケージ `@sumi-lang/conformance` / `@sumi-lang/eslint-config` / `@sumi-lang/oxlint-config`、期待診断マーカー `@sumi-expect-error`、JS plugin 名 `sumi/<rule>`、CLI 名 `sumi`。

## D-17: 予約語 `fn` を採用し、Sumi lint から識別子 `fn` を予約する

- **ステータス**: 確定(2026-08-29)
- **判断**: Sumi sugar の関数宣言キーワードとして `fn` を採用する([spec/future-syntax.md](./spec/future-syntax.md) 候補 8)。Sumi lint チェッカーは**宣言名としての識別子 `fn`**（変数・関数・パラメータ・型名・import 別名）を予約語として禁止する。
- **理由**: `fn` は TS では合法な識別子のため、Sumi lint コードに存在すると Sumi sugar の文法導入時に衝突する。Sumi lint で先行予約しておけば移行が機械的になる（D-3 と同型）。
- **補足**: プロパティ名(`obj.fn` / `{ fn: ... }`)は予約の対象外 — member 位置のキーワードは Sumi sugar 文法でも曖昧にならない（TS が `obj.if` を許すのと同じ）。ただし分割代入で `fn` という束縛名が生まれるケース(`const { fn } = obj`)は宣言名として禁止し、リネーム(`const { fn: fnValue }`)を要求する。

## D-18: generator は許可する（2026-08-27 の禁止を撤回）

- **ステータス**: 確定(2026-08-29)
- **判断**: generator(`function*` / `async function*`)をユーザーコードで許可する。arrow function に generator 形は存在しないため、`function*` の宣言・式は D-13（オーバーロード時のみ named function）の**例外として常に合法**とする。
- **理由**: ユーザー決定。実際上も、Sumi lint の `?` 代替である `Result.safeTry(function* () { ... })` はユーザーコードに generator 式を要求するため、「prelude 内部のみ」という以前の整理は成立していなかった。
- **帰結**: banned-syntax の generator 行を撤回。`yield` / `yield*` も合法（generator 本体内のみ、は TS の文法どおり）。

## D-19: global 定義名はすべて予約し、shadow を禁止する

- **ステータス**: 確定(2026-08-29)
- **判断**: 実行環境の global に定義されている名前（`undefined` / `NaN` / `Infinity` / `Array` / `JSON` / `Promise` …、および prelude が global に置く型名 — ts-type-forge の `DeepReadonly` 等）を**宣言名として使用禁止**にする（値空間・型空間とも）。プロパティ名は対象外（D-17 と同じ理屈）。
- **理由**: `undefined` が JS の予約語ではなく内側スコープで shadow できる（`let undefined = 1` が合法）という問題の一般化。global 名の上書きは読み手の前提を破壊する。undefined 一本化([spec/null-undefined.md](./spec/null-undefined.md))は `undefined` という名前が常に本物を指すことを暗黙の前提にしており、この決定がその前提を明文化する。
- **実装ノート**: Sumi lint 近似は `no-shadow-restricted-names`(undefined/NaN/Infinity/eval/arguments)+ `no-shadow` 系の `builtinGlobals: true` + `no-global-assign`。環境プロファイル(node/browser)ごとの global 集合は、専用チェッカー(Phase 2)では TS の global scope のシンボル列挙から導出できる。型空間の shadow 検査は新規実装。

## D-20: パイプ演算子は F# スタイルを採用する

- **ステータス**: 確定(2026-08-29)
- **判断**: Sumi sugar のパイプ演算子（候補 1）は **F# スタイル**(`x |> f` = `f(x)`、右辺は単項関数に評価される式)とする。TC39 が Hack スタイルを選び F# を却下した経緯は理解した上での決定([spec/future-syntax.md](./spec/future-syntax.md) 候補 1 に詳細)。F# スタイルを好むユーザー層の取り込みも狙いに含む。
- **理由（却下理由が Sumi では成立しないこと）**:
    1. **ステップごとのクロージャ生成の性能懸念**（エンジン実装者の反対理由）は、ネイティブ実装ではなく transpiler の emit には当てはまらない。さらに prelude(ts-data-forge)が直接形とカリー化形の**二本立て API** を持つため、`xs |> Arr.map(double)` を `Arr.map(double)(xs)` ではなく**直接形 `Arr.map(xs, double)` へ最適化 emit** でき、カリー化のアロケーション自体を消せる。**この最適化 emit の案は D-37(2026-09-05)で撤回した** — 多対一の変換は Sumi sugar → Sumi lint の逆変換を壊す。却下理由への反論として残るのは 1 文目（transpiler の emit には性能懸念が当てはまらない）の方で、F# スタイルを採る判断自体は変わらない。
    2. **エコシステム分裂懸念**（カリー化・tacit スタイルの奨励が JS 全体を割る）は、カリー化 API を標準に据えた Sumi では分裂ではなく**言語の同一性**である。
    3. **await の構文問題**は残る（下記、未定）。
- **リスク**: 将来 TS/JS に Hack 版 `|>` が入ると、「独自構文は TS の構文エラーである字面を選ぶ」原則と衝突する。提案は 2021 年の Hack 選定後も Stage 2 で停滞しており発生確率は低いと評価するが、発生時はトークン変更か原則の明示的例外化を再決定する。eject への影響はない（emit に `|>` は現れない）。

## D-21: 素の number 系 global を削除し、`Number` 配下に一択化する

- **ステータス**: 確定(2026-08-29)
- **判断**: 素の global の `NaN` / `Infinity` / `parseInt` / `parseFloat` / `isNaN` / `isFinite` を Sumi lint から使用禁止にし、`Number.NaN` / `Number.POSITIVE_INFINITY` / `Number.parseInt` / `Number.parseFloat` / `Number.isNaN` / `Number.isFinite` に一択化する。
- **理由**: ユーザーが参照すべき定義は一択である方が混乱が少ない。加えて global の `isNaN` / `isFinite` は引数を暗黙の数値変換にかける **`Number.*` とは意味の違う別物**(`isNaN('foo') === true`)であり、削除は暗黙変換の排除でもある（`parseInt` / `parseFloat` は ES2015 で `Number.*` に同一関数が alias されており純粋な重複）。
- **一般原則**: 「素の global と namespace 配下の重複は namespace 側に一択化する」。今回は number 系へ適用。他の重複（`encodeURIComponent` 系は既に別途制限済み）も同原則で個別に判断していく。
- **実装ノート**: Sumi lint は `no-restricted-globals`(現行 config は `Infinity` / `isNaN` / `isFinite` を含む — `NaN` / `parseInt` / `parseFloat` を追加)+ `unicorn/prefer-number-properties`（構成要確認）。将来的には Sumi の lib 構成(strict-lib)側で素の宣言自体を落とし、lint ではなく型エラーにする案がある([spec/compiler-options.md](./spec/compiler-options.md) の lib 節と接続)。
- **備考**: prelude はさらに Result を返す `Num.safeParseInt` / `Num.safeParseFloat` を提供しており、plugin ルール（`ts-data-forge/prefer-num-safe-parse-int` 等）が `Number.parseInt` からの移行も誘導する。「Number.* を残す」と「Num.safeParse* へ誘導する」の段階関係は stdlib 側で要整理。

## D-22: throw しうる stdlib API は Result ラッパーに一択化し、素の形を禁止する

- **ステータス**: 確定(2026-08-29)。**ラッパーの置き場は同日の D-24 で新ライブラリ ts-std-forge に移り、prelude の実体も D-49 で ts-std-forge になった**(下の「prelude(ts-data-forge)」は当時の層の呼び方)
- **判断**: 標準ライブラリの「値依存で throw しうる」API は、prelude(ts-data-forge)の Result 返しラッパーに一択化し、素の形の使用を禁止する（D-21 の一般原則「参照すべき定義は一択」の throw 系への適用）。将来的には Sumi の lib 構成側で素の宣言を落とし、lint ではなく型エラーにする。
- **理由**: 失敗が型(`Result`)に現れる形へ寄せる（exceptions.md の方針）。`Number.parseInt` vs `Num.safeParseInt` の「どちらが最終一択か」も本決定で解決 — **最終一択は prelude 側**。
- **規模**: [throwing-stdlib-survey.md](./throwing-stdlib-survey.md) に調査済み。型・immutability・既存禁止で到達不能な throw を除外すると、コアの新規ラップ対象は約 17、family（TypedArray 系・Intl）込みで 100 前後（Temporal 除く）。
- **次の枠**: 番兵値で失敗を返す API（`indexOf` の -1、`parseInt` の NaN 等）への同原則の適用は別途棚卸し。

## D-23: Temporal をサポートする

- **ステータス**: 確定(2026-08-29)
- **判断**: Temporal を Sumi の標準ライブラリに含める（lib 構成に含め、値依存 throw のラップ対象 family に昇格）。
- **理由**: Date の実質的後継であり、Node 26 / esnext lib に既に存在する。値依存 throw が設計の一部（`from` / `with` / 算術 overflow）なので、D-22 のラップ方針とはむしろ相性が良い（Result 化の対象が明確）。
- **帰結**: [throwing-stdlib-survey.md](./throwing-stdlib-survey.md) の Temporal 行を「別枠」から「要ラップ family」へ変更。ラッパーの粒度（全 from/with を個別に包むか、境界モジュールか）は実装時に決定。

## D-24: safe stdlib wrapper は一方向依存の新ライブラリとする

- **ステータス**: 確定(2026-08-29)。**依存方向は D-49 で反転する方針**(ts-data-forge → ts-std-forge。2026-09-08、実施は段階計画)
- **判断**: D-22 のラッパー群は ts-data-forge に追加し続けるのではなく、新ライブラリ **ts-std-forge**(`libs/ts-std-forge`)に実装する。依存は **ts-std-forge → ts-data-forge の一方向のみ**。
- **理由**: ts-data-forge は ADT コア(Result/Optional/pipe)とデータ構造の両方を持つため、分割時の相互依存が懸念されたが、「**ts-data-forge は境界の実装者として、自身の内部では素の stdlib を直接使ってよい**」と定義すれば wrapper への逆依存は構造的に発生しない。歴史的に ts-data-forge にある `Json.*` / `Num.safeParse*` は当面動かさず、新 lib の re-export facade で一択の入口を作る（実体移動は将来の major）。
- **実施**: scaffold は [#1709](https://github.com/noshiro-pf/mono/pull/1709)（`Regex.create` / `SafeDate.toISOString` を TDD で実装済み）。パッケージ名は初回 publish（手動 — libs/first-release.md）で確定し、npm 公開済み(D-49 の検討事項 (a) — 改名するなら公開後の別問題)。

## D-25: Sumi lint preset は `languages/sumi/eslint-config`（パッケージ名 @sumi-lang/eslint-config）、dogfood 第一対象は ts-std-forge

- **ステータス**: 確定(2026-08-31)
- **判断**:
    - Phase 1 の subset ESLint preset（D-10 の独立パッケージ）は `languages/sumi/eslint-config` に置き、パッケージ名は **@sumi-lang/eslint-config**（非公開。scope は D-50 で確定）とする。仕様に属する新規 lint ルール（enforcement-map の 🆕）も同パッケージに eslint-plugin として同梱する。
    - dogfood の第一対象は **ts-std-forge**（最小・新規・こちらで完全に制御可能）。第二候補: octokit-safe-types（小規模で型付きルールの効きが見える）、synstate（class-less 化済みで言語の想定スタイルに最も近いが中規模）。
- **理由**: 公開は当面しないため languages/ 配下（D-8 の区分どおり）。公開する段になれば libs/ へ移す（D-8 補足）。

## D-26: ラッパーの失敗は「型 refine で排除 → 検証ファースト tagged union → 保守的 fallback」の三段構え

- **ステータス**: 確定（2026-09-01、引数型 refine はレビュー反映で同日改訂）
- **判断**: ts-std-forge のラッパーは `Result<T, Error>`（catch した Error をそのまま返す）をやめ、次の優先順で設計する。
    1. **引数型 refine による全域化**: throw 条件が有限の引数範囲なら、strict-ts-lib と同じリテラル範囲型（`toFixed` の `UintRange<0, 101>`、`toString` の `UintRange<2, 37>` 等）で仮引数を型付けし、素の値を返す。ランタイムチェックは置かない — 型が契約で、`normalize`(form union)の全域化と同じ扱い。`99.1` のような浮動小数点入力はユースケースとして考慮しない（呼び出し側が `Math.trunc` 等で明示的に丸めてから渡す）。refine は**リテラル範囲型まで**とし、branded number 型（`SafeUint` 等）は ts-std-forge では使わない — 通常の呼び出しごとに brand キャストを要求するのはユーザーには遠回りで、Sumi sugar のネイティブ整数型が入れば不要になる書き換えを今強いることになるため。よって `repeat` の count は素の `number` のまま②で扱う。
    2. **検証ファースト tagged union**: 引数域がリテラル範囲型で表現できない失敗（`fromCodePoint` の 0–0x10FFFF、`repeat` の count、`Date` の有効性）は、ECMAScript 仕様が定める throw 条件をラッパー自身が呼び出し前に検査し、関数ごとの plain tagged union（例: `{ kind: 'invalid-code-point', codePoint, index }`）で返す。検査は仕様の強制変換・判定順序まで鏡写しにする。
    3. **保守的 fallback**: 既知の（仕様が規定する）エラー条件のみに固有 kind を振り、それ以外の throw はすべて `Result.fromThrowable` backstop で受けて共通型 `UnexpectedError = { kind: 'unexpected', cause: Error }` に写す。`new RegExp` は仕様上 parse 失敗を SyntaxError と規定するが、それ以外の throw（リソース系等）を排除できないため、catch した SyntaxError だけを `'invalid-regexp'` に分類し、他は `'unexpected'` に落とす。
- **理由**: 仕様が固定するのは throw の**条件**であって**メッセージ**ではないため、catch 後の分類はエンジン依存のメッセージ解析にしかならず移植不能。型で排除できる失敗は排除するのが最も強く（コンパイル時）、できないものだけ事前検証で分類する。exceptions.md のクラスレス・エラー方針（Err payload は plain tagged union がデフォルト）とも一致する。
- **残課題（言語側）**: 型 refine は `as` による嘘に対して無防備。`as` キャストの正しさをランタイム検証する言語機能、または ts-fortress のような validator ライブラリの使用強制（`as` が紛れ込みうるコード文脈を言語として限定する）を Sumi refined の検討事項として TODO に記録。
- **却下した代替案**: catch した Error の message / name による事前分類なしの推定（エンジン依存）。refine 済み引数へのランタイム二重チェック（全域化して素の値を返した経緯と不整合）。

## D-27: 2026-09-05 時点の `提案` 節を一括承認する

- **ステータス**: 確定(2026-09-05)
- **判断**: 次の `提案` を `確定` に昇格する。[spec/modules.md](./spec/modules.md) の 3 節（許可する import 形 / 禁止する形 / モジュール解決）、[spec/exceptions.md](./spec/exceptions.md) の `try..catch` 禁止と「仕様への帰結」4 項目、[spec/booleans-and-logic.md](./spec/booleans-and-logic.md) の規則表と論理演算子の式文禁止、[spec/null-undefined.md](./spec/null-undefined.md) の Sumi lint 規則、[spec/variables-and-mutation.md](./spec/variables-and-mutation.md) の Sumi lint 規則と外部境界規定、[spec/banned-syntax.md](./spec/banned-syntax.md) の「既存運用の昇格」11 項目、[spec/compiler-options.md](./spec/compiler-options.md) の固定構成（`allowJs` / `checkJs` false を含む）、D-6、ユーザー変数同士の shadowing 全面禁止。
- **理由**: いずれも現行 eslint-config-typed / mono の tsconfig の運用と一致しており、仕様への追認である。
- **帰結**: preset 追補（`functional/no-try-statements` の on、import 系 allow リストの精査）と、`提案` 確定待ちだった適合性フィクスチャの整備が着手可能になる。残る `未定` は [spec/future-syntax.md](./spec/future-syntax.md) のパイプ内 await / ts-pattern 採否、[spec/modules.md](./spec/modules.md) の barrel `export *` / `import.meta` で、いずれも Sumi sugar 設計時まで保留。

## D-28: modules の残論点 — dynamic import と `#` imports は許可、default export は全面禁止、`import * as` は現行ルールを追認

- **ステータス**: 確定(2026-09-05)
- **判断**:
    1. dynamic `import()` は**無制限で許可**する（TS と同じ。specifier の制限も置かない）。
    2. `#` subpath imports（package.json の `imports` フィールド）は **Sumi lint から許可**する。`exports` と同じく package.json が定める解決規則であり、「解決規則は一つ」に反しない。
    3. default export は**設定ファイルも含め全面禁止**する。`export default …` と `export { x as default }` の両形が対象。default export を要求するツールへの接続は D-36。
    4. `import * as ns` は**許可**し、非 tree-shakable な使用（ns オブジェクトを値として持ち回る等）のみ禁止する — 現行 `tree-shakable/import-star` の挙動の追認。
    5. barrel `export * from` は**保留**（未定のまま）。「生成物のみ許可」「`export *` と明示 export の混在のみ禁止」「全面禁止」を検討したが決定を見送った。 → **D-52 で「混在のみ禁止」に確定(2026-09-08)**。
- **理由**: (1)(2) は禁止に見合う害がなく、code splitting と `paths` 代替という実需がある。(3) は「export の書き方を増やしてブレる」ことを避けるため（ユーザー決定）。(5) の背景: `export *` 同士の名前衝突は tsc が TS2308 で報告するが、同じ barrel の**明示 export が同名の `export *` を無警告で隠す**（2026-09-05 実測）。
- **帰結**: enforcement-map の `import-x/no-default-export` の `*.config.*` 例外は言語では採らない。`export { x as default }` は現行 `no-restricted-exports` の `restrictedNamedExports: ['default']` が既に塞いでいる。

## D-29: 論理代入演算子 `&&=` / `||=` / `??=` は `mut_` 変数に限り 3 つとも許可する

- **ステータス**: 確定(2026-09-05)。**`??=` は再検討のうえ許可のまま維持**(2026-09-16、ユーザー決定。下の「`??=` の再検討」)
- **判断**: 代入先が `mut_` 変数であれば 3 つとも許可する。`&&=` / `||=` のオペランドは `&&` / `||` と同じ boolean 厳密化([spec/booleans-and-logic.md](./spec/booleans-and-logic.md))の対象。`??=` は値の合体なので boolean 制約の対象外。
- **理由**: `x &&= y` は `x = x && y` と同義で、boolean 厳密化の下では純粋な boolean の畳み込みにすぎない。本来の用途（`opts ||= {}` 等の truthiness idiom）はオペランド型の制約で既に違法になる。現行 config は `logical-assignment-operators: "always"` + `unicorn/logical-assignment-operators` で**論理代入形をむしろ強制**しており、禁止すると現行運用と衝突する。
- **帰結（実装）**: `@typescript-eslint/strict-boolean-expressions` が検査するのは `LogicalExpression` / 条件位置 / `!` のみで、`AssignmentExpression`(`&&=` / `||=`)のオペランドは**検査しない**（2026-09-05 実測、typescript-eslint 8.67）。したがって `&&=` / `||=` の両オペランドの boolean 限定は 🆕 ルール。
- **`??=` の再検討（2026-09-09 提起 → 2026-09-16 決着）**: 「未初期化の変数は許可しない」(2026-09-09、ユーザー — issue [#1753](https://github.com/noshiro-pf/mono/issues/1753) のコメント)を受けて、宣言が必ず初期化子を持つなら `??=` の用途が消えるとして禁止に回す案を検討したが、**許可のまま維持する**（2026-09-16、ユーザー決定）。初期化子が必須でも `let mut_x: string | undefined = undefined;` のように **`undefined` で初期化した変数へ後から値を埋めるコードはありうる**ため、`??=` の用途は消えない。宣言の初期化子必須([spec/variables-and-mutation.md](./spec/variables-and-mutation.md))は別の規則として残り、`??=` の可否はそれに連動しない。実装への影響も無い — `boolean/strict-logical-assignment-operands` は最初から `??=` を見ておらず、禁止側の新規ルールは作らない。
- **実装(2026-09-09)**: `boolean/strict-logical-assignment-operands`（`@sumi-lang/checker`、D-55）。型情報が要るので専用チェッカー側。両オペランドの型が boolean（`TypeFlags.BooleanLike`、union なら全メンバー）であることを要求し、`??=` は見ない。左オペランドが boolean なら TypeScript が右オペランドを boolean に制約するので、実際に捕まるのは `mut_name ||= fallback` のような truthiness idiom である。

## D-30: `using` / `await using` は Sumi lint では禁止し、Sumi sugar で再検討する

- **ステータス**: 確定(2026-09-05)
- **判断**: explicit resource management(TS 5.2+)は Sumi lint の言語に含めない。`try..catch` 禁止で `finally` も書けなくなるが、Sumi lint のリソース解放は `fromThrowable` に渡すコールバック内で明示的に書く。採否は Sumi sugar で再検討する。
- **理由**: 受け皿が必要なのは確かだが、構文を増やす判断は transpiler の設計と一緒に行う（ユーザー決定）。

## D-31: 「値がない」は最終的に `Optional<T>` へ一本化し、`undefined` もユーザーコードの宣言型から排除する（段階導入）

- **ステータス**: 確定（2026-09-05、方針）
- **判断**: 最終目標を `{null, undefined}` → `Optional<T>` とする。**Sumi lint は null の排除のみ**。`undefined` の排除は、`T | undefined` を返す stdlib API を Optional 化する ts-std-forge のラッパー層が揃った段階（Sumi sugar 以降）で導入する。Sumi lint では `Optional<T>` と `T | undefined` の使い分け指針は置かず、方向性だけを記述する。`{ x?: T }` と `{ x: T | undefined }` のスタイル規定も置かない。
- **理由**: `noUncheckedIndexedAccess` の添字、`Map.get`、`find`、optional 引数 / プロパティ（JSX props を含む）など TS のあらゆる API が `T | undefined` を返すため、ラッパー層なしに宣言型から `undefined` を禁止すると境界正規化(`Optional.fromNullable`)が至る所に必要になる。
- **帰結**: [spec/null-undefined.md](./spec/null-undefined.md) の目標を書き換える。ts-std-forge の Optional ラッパー（TODO の並行ワークストリーム）がこの方針の前提条件になる。

## D-32: 外部 API へ `null` を渡す必要は ts-std-forge のラッパーで吸収する

- **ステータス**: 確定(2026-09-05)
- **判断**: `null` を要求する外部 API(`JSON.stringify(v, null, 2)` の replacer、React の `useRef(null)` 等)には ts-std-forge 側でラッパーを用意し（例: indent オプションを取る `stringify`）、ユーザーコードには `null` の字面を書かない。対象外の API は必要になった時点で個別に追加する。
- **却下した代替案**: prelude に `Null` 定数を置く（null の別名を増やすだけ）。境界行での `null` リテラル例外（抜け穴になる）。

## D-33: getter / setter は両方禁止する

- **ステータス**: 確定(2026-09-05)。**getter は D-47 で許可に改訂**(setter の禁止は維持)
- **判断**: object literal の `get x() {}` / `set x(v) {}` を禁止する。遅延評価は明示的な関数プロパティ(`x: () => …`)か ts-data-forge の memoize で書く。
- **理由**: プロパティアクセスが関数呼び出しになる暗黙の制御フロー。setter は mutation でもある。class 文脈は D-12 で既に消滅している。
- **実装**: `no-restricted-syntax`(`Property[kind='get']` / `Property[kind='set']`)。

## D-34: 言語バージョンと TS バージョンの対応は preset / チェッカーの peerDependencies で固定する

- **ステータス**: 確定(2026-09-05)
- **判断**: 対応表は書かない。言語のバージョンはツール（@sumi-lang/eslint-config、将来の `sumi check`）のバージョンであり、対応する TS の範囲はそのツールの package.json の `peerDependencies` が単一の真実。
- **理由**: `strict` の中身が TS のバージョンで増える問題は「どの TS で検査したか」をツールが固定すれば解決し、手書きの表は乖離する。

## D-35: Sumi sugar の `let mut x` は `let mut_x` として emit する

- **ステータス**: 確定(2026-09-05)
- **判断**: Sumi sugar transpiler は `let mut x` を TS の `let mut_x`（宣言と全参照）に落とす。`let x` は `const x` に落とす。
- **理由**: eject した出力が Sumi lint 規則を満たす合法 Sumi lint コードになり、可変性の情報が TS 側でも読める。Sumi lint → Sumi sugar（`mut_` 除去）と Sumi sugar → Sumi lint（`mut_` 付与）の codemod が可逆になる(D-3)。

## D-36: default export を要求するツールへは Sumi sugar transpiler が default export を emit して接続する（Sumi lint は言語外のアダプタ）

- **ステータス**: 確定(2026-09-05)
- **判断**: ソースの export 形は named 一択(D-28)。ESLint flat config / Vite / Vitest / Rollup 等が要求する default export は、**Sumi sugar では transpiler が `export default` を emit** して作る。emit の指示は **transpiler の設定ファイル（パスパターン → default にする named export 名）を第一候補**とし、ファイル内ディレクティブは次点。Sumi lint には transpiler がないため、暫定として設定の本体を Sumi の通常モジュール(named export)で書き、ツールが読むファイルは検査対象外の 1 行アダプタ(`export { config as default } from './configs/eslint.config.mjs';`)とする。
- **理由**: 書き方を増やしてブレるのを避けるため、ソース側では default export を完全に禁止し、必要な形は出力側で作る（ユーザー決定）。設定ファイル方式を推す理由: ソースに特別な記法が一切入らず、Sumi lint のアダプタ（ファイル → シンボル名）と Sumi sugar の設定エントリが同じ情報なので機械的に相互変換できる（D-3 と同型）。ディレクティブはコメントの形をした「二つ目の export の書き方」になる。
- **却下した代替案**: 設定ファイル全体を言語の対象外にする（設定の中身は本物のコードであり、保護を失う）。**特定の構文を使えるファイルをパス指定で許可する一般機構**(現行 eslint-config-typed の `*.config.*` 例外の一般化)— 同じコードの合法性がプロジェクト設定次第で変わることになり、compilerOptions を固定して設定の自由度を消した D-7 と逆向き。境界の例外は prelude だけに `declare global` を許すのと同じく、仕様が列挙する固定の規定に限る。
- **帰結**: 設定ファイル / ディレクティブの具体形は Sumi sugar 設計時に決める。アダプタファイルは Sumi lint preset でファイル単位の除外として扱う。

## D-37: 言語は「制限 / 糖衣構文 / 型検査の変更」の三層に分け、糖衣構文は Sumi lint + ライブラリと一対一対応させる（emit の最適化・正規化はしない）

- **ステータス**: 確定(2026-09-05)
- **判断**:
    1. **三層**: 第 1 層(Sumi lint)= lint 等のチェックツールで実現できる TS 構文の**制限**のみ。第 2 層(Sumi sugar)= パイプ演算子・`match`・`Result` / `Optional` 等の**独自構文（糖衣）**。第 3 層(Sumi refined)= ネイティブ `Int` や `typeof` narrowing の refine、bivariance の根本解決など**型検査の変更**（TS + ライブラリに対応物がなく、eject は型が弱くなる方向で不可逆）。
    2. **一対一対応**: 第 2 層の構文は、Sumi lint + ライブラリ（ts-data-forge、ts-std-forge 等）の書き方と一対一に対応させられる（させやすい）範囲で定義し、ツールで**双方向に自動変換**できるようにする。対応相手のない構文は第 2 層に入れない（第 3 層か却下）。D-3 の「Sumi lint → Sumi sugar の機械的移行」を双方向へ強める。
    3. **ライブラリ形が先**: 第 2 層の構文を設計する前に、その Sumi lint 側の API(ts-data-forge / ts-std-forge)を先に整備し、構文はその糖衣として定義する。パターンマッチなら `match` / タグ付き `switch` で書ける範囲、`?` 伝播なら `safeTry` 系が先。
    4. **emit の最適化・正規化はしない**: Sumi sugar → Sumi lint の変換は書き方を保存する。パイプ演算子は ts-data-forge の `pipe` にそのまま対応させ、同じ意味の複数の書き方(`pipe(x).map(f).value` と `f(x)` 等)は TS 側でも Sumi lint 側でも維持する。「既知のカリー化呼び出しを直接形へ最適化 emit する」という以前の案([spec/future-syntax.md](./spec/future-syntax.md) 候補 1)は**撤回**。
- **理由**: 同じ意味の書き方を出力時に一つへ潰す最適化・正規化は多対一の変換であり、Sumi lint → Sumi sugar の逆変換を不可能にする。ReScript ではカリー化周りの `.ts` 出力時にまさにこれが起きており、「言語移行後に eject で TS に戻ってこれる」という望ましい性質を壊していた。往復変換は日常的に使い、eject は言語をやめるときにしか使わないので、往復忠実性を既定にする。三層に分けるのは、構文の話と型検査の話が同じ候補リストに並んでいたことが判断のブレの原因だったため。
- **帰結**: 第 2 層の各候補に「Sumi lint ライブラリ形」と「両向きの codemod」を明記する。適合性コーパスに対する「Sumi lint → Sumi sugar → Sumi lint が（整形を除き）恒等」の往復プロパティテストが transpiler の主要な回帰テストになる。
- **呼び名**: D-38 で **Sumi lint / Sumi sugar / Sumi refined** に決定。

## D-38: 三層の呼び名は Sumi lint / Sumi sugar / Sumi refined

- **ステータス**: 確定（2026-09-06。第 3 層は同日 `refined` で確定）
- **判断**: D-37 の三層を連番ではなく「TS からの距離」が分かる語で呼ぶ。第 1 層（制限のみ、lint で実現）は **Sumi lint**、第 2 層（糖衣構文、transpiler）は **Sumi sugar**。第 3 層（型検査の変更、独自型検査器）は **Sumi refined** — 中身がネイティブ `Int` や narrowing 先の絞り込みという refinement type そのものであり、「sugar → refined」は精製の連想でも続く。却下: `native`（strict-ts-lib の plain 版の呼び名と衝突）、`subset`（TS の subset であって Sumi の subset ではない）、`types`（型定義集の印象）、`retyped`（手段の説明で、何が良くなるかが読めない）、`checked` / `strict`（lint や TS の `--strict` と紛れる）。
- **理由**: 連番は間に層を挟みたくなったときに困る。名前がその層に必要なツール（lint / transpiler / 型検査器）を示すので説明が要らない。
- **帰結**: 文書中の Sumi lint / Sumi sugar / Sumi refined を Sumi lint / Sumi sugar / Sumi refined に一括置換した(2026-09-06)。

## D-39: strict-ts-lib は plain(native number)版を言語標準にする

- **ステータス**: 確定(2026-09-06)
- **判断**: 組み込み層の型定義は strict-ts-lib の plain 版（`libs/`、number は素の `number`）を言語標準とし、branded 版(`libs-branded/`)は使わない。
- **理由**: D-26 で ts-std-forge が branded number 型を使わないと決めたのと同じ理由 — 通常の呼び出しごとに brand キャストを要求するのはユーザーには遠回りで、数値型の分類は第 3 層のネイティブ `Int`（候補 7）で行う。branded 版は第 3 層の設計材料として残す。

## D-40: compilerOptions は「完全固定」ではなく「言語が拘束する項目の限定」とする（D-7 改訂）

- **ステータス**: 確定(2026-09-06)
- **判断**: D-7 の「ユーザーが書く tsconfig は存在しない」を改め、**言語が値を拘束する項目**（型検査の厳密度・サブセット制約・モジュール解決・標準ライブラリの差し替え）と、**ユーザーが自由に決める項目**（`lib` / `types` / `target` / `jsxImportSource` / 出力・プロジェクト構成）を分ける。拘束項目の一覧と draft config は [spec/compiler-options.md](./spec/compiler-options.md)。
- **理由**: 実行環境（`dom` の有無、`target`、JSX ランタイム）は言語の意味に関わらず、固定すると環境別プロファイルを言語側で定義する羽目になる（旧・未解決論点「`lib` に `dom` を含めるか」）。`lib` を自由項目にすることでこの問題は生じない。
- **強制手段**: Sumi lint preset が base tsconfig を配布し、プロジェクトの実効 compilerOptions(`tsc --showConfig`)が拘束項目と一致することをチェッカーで検証する。拘束項目を上書きした tsconfig での検査結果は言語の検査結果ではない（D-7 の趣旨は維持）。

## D-41: コンストラクタ静的呼び出し(D-15)の代替 API は ts-std-forge に置き、対象は「`new` 形と関数形の両方を持つ組み込み」に限る

- **ステータス**: 確定(2026-09-06)
- **判断**:
    1. D-15 の代替生成関数は ts-data-forge(prelude)ではなく **ts-std-forge** に置く。D-15 の TODO（「ts-data-forge 側の生成関数の網羅」）はこれで置き換える。
    2. 禁止の対象は、`new X()` と `X()` の両方を持ち関数形が暗黙変換（または別の意味）になる組み込み: `Boolean` / `Number` / `String` / `Object` / `Array` / `Date` / `RegExp` / `Error` 系 / `Function`。**`Symbol()` と `BigInt()` は対象外**（`new` 形を持たず、関数呼び出しが唯一の生成手段）。`BigInt(x)` の throw（非整数）は Tier 2 のラッパー対象。
    3. 代替の対応表([spec/stdlib.md](./spec/stdlib.md)): `Number(str)` → `SafeNumber.parse`(ts-data-forge の `Num.safeParseFloat` と同じ実装のコピー。有限値のみ Ok、空文字・末尾不正・`NaN`・`Infinity` は tagged Err)/ `Number.parseInt(str, 10)` → `SafeNumber.parseInteger`(`Num.safeParseInt` のコピー + 有限性チェック。`parseInt` という宣言名は global を shadow するため D-19 に反する)/ `String(x)` → `SafeString.fromPrimitive`(template literal が受けない `symbol` / `bigint` / `undefined` を含む primitive の文字列化)/ `RegExp(p, f)` → `Regex.create` / `Error('msg')` → `new Error('msg')`(`new` 形は許可)/ `Array(n)` → 配列リテラル・`SafeArray.create`(D-54 で ts-data-forge の `Arr.newArray` / `Arr.seq` から移した)/ `Date()` → `new Date()` / `Boolean(x)` → 代替なし(真偽は明示的な比較で書く — [spec/booleans-and-logic.md](./spec/booleans-and-logic.md))/ `Object(x)` / `Function(...)` → 代替なし。
- **理由**: `Number(x)` / `String(x)` は stdlib API そのものであり、「throw / 番兵値を返す stdlib API を Result / Optional 化する」ts-std-forge の守備範囲。ts-data-forge は ADT コアとデータ構造に留め、依存を一方向(ts-std-forge → ts-data-forge)に保つ(D-24)。既存の `Num.safeParseInt` / `safeParseFloat`(ts-data-forge)の実装を正とし、ts-std-forge には**依存ではなくコピー**として同等の実装を置く（2026-09-06 ユーザー決定）。ts-data-forge の次の major で ts-std-forge 側に一元管理し、`Num` から落とすことを視野に入れる。 ただし戻り値は `FiniteNumber` / `Int` の brand ではなく**素の `number`**（D-26 / D-39 — ts-std-forge は brand 型を使わない）。ts-type-forge から import してよいのはリテラル範囲型のみで、ts-std-forge の ESLint 設定（`@typescript-eslint/no-restricted-imports` の allowlist）で強制する。
- **実装時に判明した差異**: `Num.safeParseInt('1e400')` は `Number` 側が `Infinity`、`parseInt` 側が `1` で両者とも非 NaN のため、`Infinity` を `Int` として Ok で返す。ts-std-forge のコピーは有限性チェックを足して Err にした。ts-data-forge 側の修正は別途(TODO)。

## D-42: 仕様が沈黙する点は現行 eslint-config-typed の運用を正とする（残る Sumi lint の未決定事項の一括解決）

- **ステータス**: 確定(2026-09-06)
- **判断**: 仕様書に明示の規定がない点は、**現行 eslint-config-typed / mono の運用を言語仕様とみなす**。個別には:
    1. `exports` を持たないパッケージへの依存は合法（nodenext の `main` / `types` 解決に従う）。何も export しない script は import できない — 副作用 import の禁止と、名前付き import の型エラーで担保され、追加規則は不要([spec/modules.md](./spec/modules.md))。
    2. JSX ランタイムは D-40 で解決（`jsx: "react-jsx"` 拘束、`jsxImportSource` 自由）。現行 React/JSX ルール群は「型情報が要る / 誤りが実行時の不正動作になる」ものを言語仕様、a11y・props spread・inline 関数・命名をスタイル規定（ESLint に残す）とする([spec/jsx.md](./spec/jsx.md))。
    3. 関数の明示的戻り値型は強制。default 引数・分割代入引数は TS 通り許可([spec/functions.md](./spec/functions.md))。
- **理由**: 現行 config は言語の 7〜8 割を既にプロトタイプしている([README.md](./README.md))。沈黙している点を個別に議論するより、運用実績を既定にして逸脱だけを仕様に書く方が速く、dogfood で問題が出た点を再検討すればよい。
- **帰結**: Sumi lint 開発を止める未決定事項は無くなった。残る `未定`（パイプ内 await / ts-pattern / `import.meta` / barrel `export *` / 第 3 層の名前）はいずれも Sumi lint 実装に影響しない。

## D-43: Sumi lint のエンジンは oxlint（native ルール + tsgolint の type-aware + sumi JS plugin）とし、ESLint preset は移行期のブリッジに格下げする

- **ステータス**: 確定(2026-09-07)
- **判断**: Phase 1 のエンジンを ESLint から **oxlint** に切り替える。構成は (1) oxlint の native ルール、(2) `oxlint-tsgolint` による type-aware ルール（typescript-eslint の type-aware 群の native 実装）、(3) native に無い言語ルールを載せる **sumi JS plugin**(`languages/sumi/oxlint-config/src/plugin/`)の三つ。preset パッケージは `languages/sumi/oxlint-config`（@sumi-lang/oxlint-config、非公開）で、`oxlintrc.jsonc`（全 category off、仕様の行だけを明示的に有効化）、plugin、**中立ルール ID ← oxlint 診断コードの対応表**、runner ヘルパを持つ。適合性コーパスはこの対応表で診断を正規化してマーカーと照合する（runner 接続は 2026-09-07 に稼働）。D-25 の @sumi-lang/eslint-config は、oxlint に載せられない独自 type-aware ルールが必要になった場合のブリッジとして残す。
- **理由**: ESLint の遅さは Sumi のルール数では呑めない可能性がある（ユーザー判断）。[docs/research-eslint-alternative-tools.md](../../../docs/research-eslint-alternative-tools.md) の結論どおり oxlint が最有力で、実測（2026-09-07、oxlint 1.80.0）で次を確認した — ESLint 互換の JS plugin API で esquery 選択子・scope 解析が動く / Node 26 では `.mts` の plugin も直接読めるが `.mjs` 指定子の解決が無いため dist 経由にする / tsgolint は package ディレクトリを cwd にすれば動き、`strict-boolean-expressions` 等がそのまま使える / eslint-plugin-functional のような既存 ESLint plugin もエントリファイル指定で読める（ただし自前の小ルールの方が依存が軽い）/ `no-restricted-syntax` は native に無いので選択子ルールは plugin 側に書く / JSON 出力は `{ diagnostics: [{ code: "<plugin>(<rule>)", filename, labels[0].span.line }] }`。
- **制約（既知）**: oxlint はカスタム type-aware ルールを書けない（2026-09 時点）。型情報が要る 🆕 ルール（宣言への null 型禁止、境界 `?? undefined` 強制、`castMutable` 乱用、論理代入のオペランド、readonly 強制）は tsgolint の既存ルールで賄えるものを除き、**TS API 上の薄いチェッカー（Phase 2 の `sumi check` の前倒し）か ESLint ブリッジ**で実装する。どちらにするかは readonly 強制の実装方針(TODO)と併せて決める。
- **コーパス側で判明した差分**: `no-sequences` は ESLint / oxlint とも既定 `allowInParentheses: true` で、余分な括弧で囲んだカンマ式(`const r = (a(), b())`、`if ((a(), b()))`)を「意図的な用法」として許す(ESLint 本体で実測: 既定では括弧なしの `r = a(), b()` だけを報告し、`false` を指定すると括弧付きも報告する。`for` の初期化・更新部は常に許可)。フィクスチャは括弧付きで書かれており言語としては正しく違反なので、誤りはエンジン設定の側 — `false` を指定する（ESLint preset にも同じ穴があり、enforcement-map に 🔧 として反映）。デコレータ付き class の報告行はエンジン依存（class の span がデコレータから始まるか）なので、フィクスチャはデコレータと class を同一行に置く。`fn` を仮引数名にした valid フィクスチャは D-17 の「宣言名」に該当し invalid だった（修正）。

- **検討して不採用（2026-09-07 時点。oxlint 以外は今回実機検証していない）**:
    - **rslint**(ByteDance / Rstack): typescript-go 上で動き、カスタム type-aware ルールを最初から書ける唯一の候補で、ESLint v10 互換の flat config を TS で書ける。成熟度が実験的段階のため見送り。型情報が要る 🆕 ルールの実装段階で、oxlint の corsa（カスタム type-aware、early WIP）と並べて再評価する。
    - **tsslint**: tsserver プラグインとして動きエディタ体験は良いが、TS 7(tsgo)は tsserver プラグイン API を引き継がない。Sumi は TS 7 前提（拘束 tsconfig の `libReplacement`、tsgolint）なので行き止まり。
    - **tsl**: カスタム type-aware を書けるが JS の TS API に依存し、tsgo 対応が未定。tsslint と同じ理由で保留。
    - **Biome**: 却下済み（GritQL plugin の表現力が限られ、型情報を持てない）。
    - **TS API 上の自前チェッカー**(Phase 2 の `sumi check`): 候補ではなく最終形。型情報が要るルールはここに集約する計画だが、Phase 1 の目的は仕様の検証を安く回すことで、native 650 超のルールと typescript-eslint の type-aware 群を今移植するのは本末転倒。
- **oxlint を選んだ決め手**: (1) 調査の結論と一致する、(2) type-aware が tsgolint = typescript-go ネイティブで TS 7 の方向と揃う、(3) plugin API が ESLint 互換で typescript-eslint の型定義や既存 plugin をそのまま使える、(4) リポジトリで既に oxfmt を使っており Oxc への依存が新規ではない。調査時点の弱点「JSON 設定のみ」は、現行版が `defineConfig` を export し JS / TS 設定ファイルも（実験的に）読めるため緩和されている。
- **乗り換え可能性**: コーパスがエンジン非依存なので、エンジン固有の資産は「中立 ID ← 診断コードの対応表」と plugin だけ。rslint や corsa が成熟した時点で乗り換えても、コーパスがそのまま同値性ゲートになる。

## D-44: 言語名と拡張子を Sumi / `.sumi` に確定する（D-16 改訂）

- **ステータス**: 確定(2026-09-07)
- **判断**: D-16 の言語名と拡張子を **Sumi / `.sumi`** に差し替える（ユーザー決定）。仕様書、開発パッケージ、コーパスのマーカー、JS plugin 名、preset の API 名(`sumiRules` / `eslintConfigForSumi`)を一括で改名した。旧名は記録に残さない。

## D-45: readonly 強制は「引数は tsgolint、型注釈は codemod の判定を fork した検査専用ルール」で実装する

- **ステータス**: 確定(2026-09-07)
- **判断**: Sumi lint の readonly 注釈の全箇所強制([spec/readonly.md](./spec/readonly.md))を次の二段で実装する。
    1. **引数の readonly 性**: oxlint-tsgolint の `typescript/prefer-readonly-parameter-types`（type-aware、`ignoreInferredTypes` + `treatMethodsAsReadonly`、境界型の allow リストは現行 config を継承）。実測(2026-09-07)で `(xs: number[])` を報告し、推論される callback 引数は無視することを確認済み。
    2. **型注釈（配列・タプル・オブジェクト型リテラル・interface・mapped type・`Array` / `Map` / `Set` / `Record` 参照）の readonly 記法**: ts-codemod-lib `convert-to-readonly` の**判定ロジックを fork した検査専用ルール** `sumi/require-readonly-type`（sumi JS plugin、TSESTree 上）。変換器と同じ基準で「readonly を要する型ノード」を見つけて報告するが、**readonly の綴りはすべて受け入れ、正規化はしない**（`readonly T[]` と `ReadonlyArray<T>`、`Readonly<{ a: T }>` と `{ readonly a: T }`、`ReadonlyRecord<K, V>` と `Readonly<Record<K, V>>` はいずれも適合）。除外規則も変換器を写す: `mut_` 接頭辞の変数・型別名・interface・プロパティ配下、`DeepReadonly<>` 配下、`Mutable<>` 配下、空のオブジェクト型。ただし**引数は名前によらず readonly**（spec/readonly.md の「引数は readonly 型を強制」— 型情報側の `prefer-readonly-parameter-types` も名前で例外を作らない）ので、変換器の `mut_` 引数の除外だけは写さない。fixer は付けず、修正は codemod に任せる。
- **却下した案**: codemod の**不動点検査**（変換で字面が変わったら違反）。`convert-to-readonly` は readonly 化と同時に `Record` → `ReadonlyRecord` 等の**正規化**も行うため、readonly ではあるが綴りが正典と違うだけの箇所を違反にしてしまい、lint の判定としては不適切（ユーザー指摘 2026-09-07）。ESLint ブリッジ(`functional/prefer-immutable-types` / `type-declaration-immutability`)は型情報必須で oxlint に載らず、規則が二重になるため採らない。
- **対象外**: ~~推論される局所変数の readonly 性(`const xs = [1, 2]`)は求めない — 破壊的操作は `mut_` 側の規則が担う（readonly.md の未解決論点）。~~ → **D-62 で改訂(2026-09-16)**: `mut_` でない `const` が推論する配列・オブジェクトリテラルには `as const` を求める。
- **dogfood で調整した判定（2026-09-07、ts-data-forge 196 ファイル: 115 件 → 3 件）**: 変換器が手を付けない位置は報告しない — `Readonly<>` の直接引数（union / intersection のメンバーを含む: `Readonly<A | B>`）、indexed access のオブジェクト側（`{ a: T }['a']`、`Record<K, V>[I]` — ただしメンバーの型自体は readonly が要る）、tuple の rest 要素の型(`readonly [A, ...B[]]`)、条件型の分配ガード（`[A] extends [B]`、`A[] extends B[]`）。残った 3 件はすべて `mut_keys: string[]` のような**可変アキュムレータ引数**で、リポジトリ側では `prefer-readonly-parameter-types` の disable コメントを付けて意図的に可変にしているもの。Sumi では引数は名前によらず readonly なので、この用法には注釈ルール側にも disable コメントが要る（注釈ルールと型情報ルールの両方を黙らせる必要がある点は dogfood の摩擦として記録）。
- **理由**: D-42 で戻り値型の明示が必須になったので、引数・戻り値・型宣言はすべて注釈として字面に現れ、readonly-by-default は注釈の構文検査で大半を賄える。判定基準を変換器と共有することで、Sumi sugar への移行 codemod(D-3)と検査が同じ「readonly を要する箇所」の定義を持つ。
- **dogfood 計測（2026-09-07、現時点の preset + 引数 readonly）**: ts-std-forge（src 28 + test 5 ファイル、0.4 秒）は 6 件 — 境界の実装者としての素の `String()` 3 件（D-24 の例外を inline disable で表す）、テストヘルパの `fn` 引数名と `try..catch` 各 1 件、`entry-point.mts` の `./index.mjs` 再 export 1 件（パッケージ入口の慣行 — ファイル単位の例外が要る）。eslint-plugin-ts-data-forge（src 31 ファイル）は 62 件 — `no-bitwise` 33（`ts.TypeFlags` のビット演算）、`fn` 19、`== null` 3 + `no-eq-null` 3、`null` 3、accessor 1。readonly 引数の違反はどちらも 0（現行 config で既に強制済み）。

## D-46: 提供形態は `sumi` コマンド一つ（`sumi check` = 拘束 compilerOptions の検証 + native tsc + oxlint preset）とし、動詞は層に依存させず、既存 lint 設定との併用には off config を export する

- **ステータス**: 確定(2026-09-08)
- **判断**:
    1. **提供形態**: パッケージ `@sumi-lang/cli`（`languages/sumi/cli`、非公開。publish 時に `libs/` へ移す。npm の `sumi` は無関係のパッケージが取得済み → **D-50 で `@sumi-lang/cli` に確定**）。`sumi check <project>` が 1 コマンドで Sumi lint の検査を全部走らせる — (a) native tsc(`typescript-native` = TS 7)の `--showConfig` で実効 compilerOptions を取り、拘束項目([spec/compiler-options.md](./spec/compiler-options.md))と比較する。違反があれば**そこで止まる**（上書きされた設定での検査結果は言語の検査結果ではない — D-7 / D-40）。(b) 同じ native tsc で型検査(`--noEmit`)。(c) `--showConfig` が返す `files`（= プログラムの全ファイル）に @sumi-lang/oxlint-config の preset を実行する。tsconfig は**内蔵しない**: base tsconfig(`@sumi-lang/cli/tsconfig.base.json`)を配布してプロジェクトに `extends` させ、実効値を検証するメタ的解決を採る（D-40 の強制手段の具体化）。ユーザーの自由項目(`lib` / `target` / emit)を残すには内蔵では足りず、検証なら `extends` を忘れたプロジェクトも捕まえられる。
    2. **動詞の体系**: `check` / `build` / `eject` / `test` / `fix` / `init` の 6 動詞。層ごとに動詞を増やさず（`sumi lint check` のような形は採らない）、プロジェクトが設定で層を宣言し、**同じ動詞が層に応じて振る舞いを変える**。

        | 動詞         | Sumi lint                                                                  | Sumi sugar                                                                                                                                     | Sumi refined                                                                                                 |
        | :----------- | :------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
        | `sumi check` | 拘束 compilerOptions → native tsc → oxlint preset                          | `.sumi` をメモリ上で TS に transpile し、その出力に lint 層の check を全て適用 + sugar 固有の構文検査。診断は source map で `.sumi` の位置へ   | 独自型検査器 + 同上                                                                                          |
        | `sumi build` | 型検査のみ（出力なし）                                                     | `.sumi` → TS を emit。`--target mts \| ts \| tsx` で出力の拡張子・方言を選ぶ。**再現可能な派生物**で source は `.sumi` のまま                  | TS を emit するが、TS に無い型は弱めた形になる（派生物としては可）                                           |
        | `sumi eject` | Sumi の設定を外して素の TS プロジェクトにする                              | source を lint 層の TS に **codemod で降ろす**(D-37 により可逆)                                                                                | source を sugar / lint 層に降ろす。**不可逆**なので確認プロンプトと `--yes`、降ろし先は `--to sugar \| lint` |
        | `sumi test`  | vitest をそのまま実行                                                      | `.sumi` を transpile する Vite plugin を仕込んだ vitest。`--as-ejected` で `sumi build` の出力に同じテストを走らせ、eject 品質を CI で常時検証 | 同左                                                                                                         |
        | `sumi fix`   | codemod（`convert-to-readonly` 等）と oxlint の fixer                      | 同左 + sugar 構文の fixer                                                                                                                      | 同左                                                                                                         |
        | `sumi init`  | tsconfig(`extends: @sumi-lang/cli/tsconfig.base.json`)と oxlint 設定を生成 | 同左 + `.sumi` 用の設定                                                                                                                        | 同左                                                                                                         |

        `build` と `eject` を分ける基準は「**source が残るか**」: `build` の出力は source から何度でも再生成できる派生物、`eject` は source 自体を書き換えて層を降りる操作。sugar では往復可能、refined では不可逆という違いは動詞ではなく**動詞の保証**として文書化する。transpile を別動詞にしないのは、それが `build` の中身そのものだから。

    3. **既存 lint 設定との併用（二重検査の回避）**: `@sumi-lang/cli` は「`sumi check` が既に検査するルールを off にする」config を export する — ESLint 向け `eslintConfigOffForSumiCheck`（flat config ブロック、既存設定の末尾に置く）と oxlint 向け `@sumi-lang/cli/oxlint-config-off`（JSON、`extends` する）。どちらも手書きの一覧ではなく**中立 ID ← エンジンのルール名の対応表から生成**し、テストで「対応表のキー集合 = oxlint preset が実装する中立 ID」「off にする ESLint ルールは eslint-config-typed が実際に設定しているルール」を検査する。Sumi が検査するものの**一部しか**重ならないルール（`no-restricted-syntax` の他の選択子、`no-restricted-globals` の browser 向けリスト、パッケージ独自の制限も載る `no-restricted-imports`）は off にしない — 残りを失うより二重検査の方が安い。対応表に載せたうえで off にしないルールは `keptOnRules` に置く（#3068）。Sumi の規則集合そのものを既存の oxlint 実行に混ぜるなら @sumi-lang/oxlint-config の `oxlintrc.jsonc` を `extends` すればよく、同一エンジン内なので二重にはならない。
- **理由**: 「コマンド一発で全チェック項目を検査できること」「既存の ESLint 等と併用するなら高速であること」がユーザー要件。実測（2026-09-07、ts-data-forge 287 ファイル）: tsgo 0.92 秒、oxlint + tsgolint 1.06 秒、tsc(JS 版)8.69 秒 — 順次実行で 2 秒であり、`sumi check` の内部が native tsc + oxlint の直列で足りる根拠。動詞を層で分けないのは、層を移るときに利用者が覚え直さず、CI のスクリプト(`sumi check` / `sumi test`)が層をまたいで同じ字面で済むため。
- **実装で決めた細目(2026-09-08)**: 拘束項目の比較は「コンパイラの読み方」に合わせる — 不在の boolean は `false`（TS の既定）として受け入れる。ただし `allowUnusedLabels` / `allowUnreachableCode` は不在が「suggestion」の意味なので明示必須 / `strict` 系サブフラグ（`noImplicitAny` 等、TS 7.0 時点の一覧）を個別に `false` にするのは `strict` の違反 / enum 値は大文字小文字を無視(`NodeNext` = `nodenext`)。lint 対象はプログラムのファイル集合（tsconfig の `include` と lint の対象が乖離しない）。終了コード 0 / 1(違反)/ 2（実行不能）。**既知の制約**: tsgolint は各ファイルから最寄りの `tsconfig.json` を探すため、`-p` に別名の tsconfig を渡すと型情報ルールの見る設定がずれうる（oxlint の `--tsconfig` は import 解決用）。
- **subpath 名(2026-09-08)**: base tsconfig の export 名は `./tsconfig.base.json`（ファイル名と同じ）。当初の `./tsconfig` は tsc（TS 5.0 以降 `extends` は `exports` を読む）では正しく解決されたが、VS Code の tsconfig リンクは `exports` を読まず `<値>` / `<値>.json` / `<値>/tsconfig.json` の実在だけを見るため、`@sumi-lang/cli/tsconfig.json` = パッケージ自身の tsconfig.json に飛んでいた（ユーザー報告）。ファイル名どおりの subpath なら両者が同じファイルに着地する（`@tsconfig/node20/tsconfig.json` と同じ流儀）。
- **dogfood 計測(2026-09-08)**: ts-std-forge の tsconfig（mono 共通設定）は拘束 4 項目に違反（`erasableSyntaxOnly` / `verbatimModuleSyntax` が false、`allowJs` / `checkJs` が true）。本適用には Sumi 用の tsconfig(`extends: @sumi-lang/cli/tsconfig.base.json`)が要る（issue #1753 タスク 6）。
- **再検討: `sumi build` は TS を吐くべきか(2026-09-14、ユーザー提起 — issue [#1753](https://github.com/noshiro-pf/mono/issues/1753))。** 上の表は sugar の `build` を「`.sumi` → TS を emit」と定めているが、その先に tsc が要るので**利用者から見ると 2 段**になる。論点は「TS を経由すべきか」ではなく「**TS の中間形を利用者に見せるか、実装の内側に隠すか**」である。
    - **根拠を取り違えない。** 「人間可読な TS」は大原則 3 の要件だが、それは **`sumi eject`** — Sumi を捨てたあと人が保守する物 — にかかる。`build` の出力は誰も編集しない派生物なので、要件は**正しさと `.sumi` へ戻る source map**であって可読性ではない。この区別は `build` と `eject` を分けた基準（「source が残るか」）そのものである。
    - **中間形は無料ではない（実測 2026-09-14）。** `tsc` には**入力 source map を受け取るオプションが無い**（`sourceMap` / `inlineSourceMap` / `declarationMap` / `sourceRoot` / `mapRoot` / `inlineSources` のみ）。したがって `.sumi` → TS → JS の経路では、`.sumi` まで戻る map を Sumi 側が**2 枚合成して作る**必要がある。中間形を挟んでも map の手間は消えない。
    - **中間形が買うもの**: 宣言 emit と JS emit を tsc に任せられる（`typescript-native` は既に依存にある）。自前で declaration emit を実装するのは重い。
    - **第一候補**: `sumi build` は **JS + `.d.mts` + `.sumi` へ戻る map** を吐く 1 コマンドとし、内部で tsc を呼ぶかは実装詳細にする。中間 TS を成果物として出すのは `--emit-ts` のような明示的な指定のときだけにする（コンパイラ自体のデバッグ用）。
    - **`sumi test --as-ejected` は付け替える。** 上の表はこれを「`sumi build` の出力に同じテストを走らせ、eject 品質を検証」と定めているが、eject 品質を測るなら対象は **`sumi eject` の出力**であるべきで、build の出力ではない。build が TS を吐く設計になっていた理由の一部がこれなので、付け替えれば build の形は自由になる。
    - **未測定**: TS 7 の API で、合成した SourceFile から位置を保ったまま JS と宣言を emit できるか（できれば中間形をファイルとして落とさずに済む）。
- **未決（sugar 設計時）**: プロジェクトが層を宣言する `sumi.config` の形式（D-36 の default export emit 設定と同じファイルになる見込み）/ `.sumi` はフォーマッタが読めないので `sumi fmt` が要る（oxfmt の fork か、transpile → 整形 → 逆変換）/ oxlint の実験機能 `--type-check`（tsgolint が tsc 診断も返す）で native tsc の起動を省き 1 プロセスにできるかは、安定後に再評価。

## D-47: getter は Sumi lint / Sumi sugar で許可し、Sumi refined で落とす（D-33 改訂。setter は禁止のまま）

- **ステータス**: 確定(2026-09-08)
- **判断**: object literal の `get x() {}` を **Sumi lint と Sumi sugar では許可**する（ユーザー決定）。禁止は **Sumi refined** で行う — refined は eject が不可逆であることを前提にした層なので、「getter を関数呼び出し API に置き換え、TS へ戻すときに `get` へ復元しない」変換をそこに置ける。setter(`set x(v) {}`)は D-33 のまま禁止: 代入が実行コードになる点に加えて mutation であり、`mut_` 側の規則とも衝突する。
- **理由**: getter は本質的には関数呼び出し API と等価であり、関数呼び出しに置き換えても問題は無い（D-33 の指摘は正しい）。しかし Sumi lint は既存の TS コードをそのまま検査する層で、TS の慣用句である getter を弾くと移行コストだけが増える(synstate の dogfood で `get isCompleted(): boolean { return handle.isCompleted(); }` の形が 4 件 — 2026-09-08 計測)。
- **却下した代替案**: **Sumi sugar への移行時に関数呼び出しへ置き換え、戻すときに `get` へ復元しない**（ユーザー提示のもう一方の案）。sugar は Sumi lint + ライブラリとの一対一対応と**双方向の codemod**が原則(D-37)であり、片方向の変換を sugar の移行に入れると往復忠実性が破れる。不可逆な変換は refined だけが持つ性質なので、そこへ置く方が層の定義と整合する。
- **帰結**: `sumi/no-accessor` を `sumi/no-setter`（中立 ID `banned-syntax/no-setter`）に改名し、setter だけを報告する。`prefer-arrow-function` は getter 本体の function 式を報告しない（従来どおり）。refined の getter 除去（getter → 関数呼び出し、呼び出し側の書き換えを含む）は refined 設計時の項目。

## D-48: `throw` / `try..catch` の禁止は維持し、panic 経路は ts-std-forge の `panic` / `unreachable` / `todo` 関数で提供する（`PanicError` の定義は ts-data-forge に置き、境界関数が再 throw する）

- **ステータス**: 確定(2026-09-08)
- **判断**: Sumi は `throw` 文と `try..catch` を native にサポートしない（D-2 / exceptions.md を維持）。プログラミングエラーによる停止(panic)は **ts-std-forge** の関数で行う（ユーザー指示 2026-09-08。当初 ts-data-forge に置いたものを移動）— `panic(message, { cause? }): never`(専用の `PanicError` = `name` が `'PanicError'` の `Error` を投げる)/ `unreachable(value: never, message?)`(網羅性)/ `todo(message?)`（未実装スタブ）。**`PanicError` 型・`isPanicError`・`createPanicError` は ts-data-forge** に置く: ts-data-forge 自身の `unwrapThrow` / `unwrapErrThrow` / `expectToBe` / `safeUnwrap` 系が `PanicError` を投げ、境界関数がそれを再 throw する必要があり、依存は ts-std-forge → ts-data-forge の一方向(D-24)なので、エラーの定義は下層に、ユーザーが呼ぶ panic 関数は stdlib 層（D-41 の代替 API と同じ置き場）に分かれる。**この分担は暫定**: D-49 の依存反転後は `PanicError` 一式も ts-std-forge に統合する。**境界関数 `Result.fromThrowable` / `Result.fromPromise` / `AsyncResult.fromThrowable` / `AsyncResult.fromPromise` は `PanicError` を `Err` に変換せず再 throw する**（Rust の `?` が panic を拾わないのと同じ性質）。`sumi/no-throw` の例外は ts-std-forge / ts-data-forge の実装のみ（境界の実装者は inline disable）。
- **理由（native `throw` / `try..catch` と比べた利点）**:
    1. **意図が名前に出る。** `throw` は「バグなので止める」と「エラーを呼び出し側へ渡す」の両方に使われ字面で区別できないが、`panic(` は grep でき、「ライブラリの `src/` では panic 禁止、アプリでは許可」のような規則も単純な lint で書ける。
    2. **専用のエラー型を持てる。** JS では panic も実行時には throw なので、境界の `fromThrowable` が panic まで `Err` に変換するとバグが回復可能エラーに化ける。`panic` が投げるものを規定できるからこそ `PanicError` を区別して再 throw でき、任意の値を投げられる `throw` 文では成り立たない。
    3. **式として使える。** `never` を返す関数なので `m.get(k) ?? panic('missing')` と書け、制御フロー解析も効く（throw 式は JS に無い）。TS が `never` 呼び出しを終端として扱うのは**型注釈付きの宣言**に限るため、`panic` 等は明示的な関数型注釈付きの `const` で宣言する。
    4. **`try..catch` を解禁せずに済む。** `throw` を許せば `catch` も解禁することになり、「どの関数も投げうるが型に現れない」TS の現状に戻る。禁止の狙いは停止を防ぐことではなく、型に見えない非局所的な制御フローの経路を作らないこと。
- **`process.exit` との関係**: `process.exit` は終了であって巻き戻し(unwind)ではなく、途中の呼び出し元が握りつぶす余地がない。危険なのは throw が catch と組で隠れた制御フローの経路になることなので、`process.exit` を潰せていないことは `throw` 解禁の根拠にならない（Node 境界の API として ts-std-forge の対象）。
- **Rust との対応**: Rust の panic も文ではなく呼び出し(`panic!` / `unwrap` / `expect`)で、境界の `catch_unwind` もライブラリ関数。`panic()` = `panic!`、`Result.unwrapThrow` = `unwrap`、`fromThrowable` = FFI 境界の `catch_unwind` という対応になり、「Rust に panic があるから Sumi にも」は関数案を支持する。
- **移植性**: `throw new Error(x)` → `panic(x)` は一対一の機械的な書き換えで codemod で往復できる(D-3 / D-37)。移植で手間なのは `catch` 側を Result に直す作業で、`throw` を解禁しても `catch` まで解禁しない限り軽くならない。
- **却下した代替案**: `throw` / `try..catch` の native サポート（上記の理由。ラッパーで吸収しきれないほど throw する外部 API が多い場合の逃げ道だが、それは ts-std-forge の守備範囲として進行中）。
- **帰結**: synstate の `throw` 2 件（#1868 で `oxlint-disable`）は `todo()` / `panic()` に置き換えて disable を外す（ts-std-forge の次のリリース後。synstate が ts-std-forge に依存することになる）。exceptions.md の「panic 経路の関数が無い」論点は解消。**実施済み(2026-09-09)**: 循環依存の検出は `panic(message)`、`tryUpdateNotImplemented` は `unreachable()`。後者に `todo()` を使わないのは、そこが未実装ではなく「基底クラスのメソッドだった既定実装で、operator 側が override する」ものだから — 呼ばれること自体が不変条件の破れ。`never` 値が無いので `unreachable` の value を optional にした（未リリース API なので追加は自由。message 先頭のオーバーロードにしないのは、文字列リテラル union の網羅チェックを飲み込むため）。synstate の `dependencies` に `ts-std-forge` を足した。`sumi check` は 76 ファイルで無警告になり、`oxlint-disable-next-line sumi/no-throw` はリポジトリから消えた（コーパスの fixture を除く）。
- **追記(2026-09-09)**: 実装後の見直しで 2 点。(1) `PanicError` / `isPanicError` / `createPanicError` は **ts-std-forge の `panic/` に統合**した（D-49 段階 1 で依存が反転し、ts-data-forge に置く理由が消えたため）。ts-data-forge 側のコピーは段階 2 で消える。`Result` / `Optional` の `unwrapThrow` / `expectToBe` / `safeUnwrap` も `throw createPanicError(...)` をやめて `panic(...)` を呼ぶ形にした — 停止の入口が 1 つになる。(2) `panic` が文字列しか取らない点（`Error` を渡せない）は印を `name` に置いたことが原因で、**D-53 で専用ブランド `$$panic` に移し、`panic(error)` を追加した**。

## D-49: ts-std-forge と ts-data-forge の依存方向を反転する（ts-data-forge → ts-std-forge。Result / Optional / pipe 等を ts-std-forge に移し、ts-data-forge は当面 re-export する）

- **ステータス**: 方向は確定（2026-09-08、ユーザー決定）。**段階 1・2 とも実施済み（2026-09-09。重複実装を残さないため 1 つの変更にまとめる、というユーザー判断）**。段階 3（推奨と整理）は未着手。
- **判断**: D-24 の一方向依存(ts-std-forge → ts-data-forge)を**反転**する。ADT コア(`Result` / `Optional` / `TernaryResult` / `AsyncResult` / `pipe` / `match`)を ts-std-forge に移植し、ts-data-forge はそれに依存する側になる。移行中は ts-data-forge からも同じ名前を **re-export** して既存の import を壊さない。ts-std-forge からの import を推奨し、次の major で ts-data-forge の re-export を落とすかは後で判断する（不要かもしれない）。
- **理由**: Sumi の層構造(stdlib.md)では ts-std-forge が「言語の prelude + 境界ラッパー」に近く、ts-data-forge は「その上のデータ構造・ユーティリティ」になる。D-48 で panic 関数を ts-std-forge に置き、`PanicError` を ts-data-forge に置かざるを得なかったのは現在の依存方向の帰結で、反転すればこの分断は消える。D-41 で `Num.safeParseFloat` を ts-std-forge に**コピー**したのも同じ制約の回避で、反転後は ts-std-forge の実装が正となり ts-data-forge 側は薄い re-export か削除候補になる。
- **計測(2026-09-08)**: ts-data-forge の `functional/` は 105 ファイル、テストを除き 5,037 行。functional が依存する外側は `others/`（15 箇所 — `unknownToString`、`castMutable` 等）・`guard/`（4 箇所）・`types.mts`(`Ok` / `Err` / `Some` / `None`)。ts-data-forge 内で functional を使う他ディレクトリは 13 ファイル（array 3、collections 4、number 2、json / object / promise 各 1、entry-point）。ts-std-forge が ts-data-forge から取っているのは `Result`（11 箇所）、`Num`（D-41 のコピー元の型）、`unknownToString`、`PanicError` 一式、`expectType`。ts-data-forge に依存するパッケージはリポジトリ内で 50。**規模から「すぐに対応」ではなく段階計画で行う。**
- **段階計画（提案）**:
    1. **ts-std-forge を自立させる（実施済み 2026-09-08）**: `functional/` とその依存（`types.mts` の ADT 型、`unknownToString`、必要な guard、`PanicError` 一式）を ts-std-forge に**移植**し、ts-std-forge の `dependencies` から ts-data-forge を外す。この時点では両パッケージに同じ実装が並ぶ（コピー）。ts-std-forge minor。
    2. **ts-data-forge を反転させる（実施済み 2026-09-09）**: ts-data-forge が ts-std-forge に依存し、自前の functional 実装を削除して **re-export** に置き換える(`export { Result, Optional, pipe, … } from 'ts-std-forge'`)。API は不変なので minor。内部の `others/` `guard/` の共有分も同様に扱う（残すか ts-std-forge から re-export するか）。1 と 2 は循環を作らないよう**この順序**で、別リリースにする。
    3. **推奨と整理（任意、major）**: eslint-plugin-ts-data-forge に「`Result` 等は ts-std-forge から import する」規則（autofix 付き）を足し、repo 内 50 パッケージを移す。ts-data-forge の re-export を落とすのは次の major で、必要が無ければ落とさない。
- **段階 1 の実施記録(2026-09-08)**: `functional/` 105 ファイルを**逐語コピー**で ts-std-forge に移した。外向きの import(`../../../types.mjs` / `../../../others/index.mjs` / `../../../guard/index.mjs` / `@sindresorhus/is` / `ts-type-forge`)が新しい場所でも同じ相対位置に解決するよう、`types.mts`（ADT の 4 型 `Some` / `None` / `Ok` / `Err` のみ。配列添字系は移さない）・`guard/`（`hasKey` / `isRecord` / `keyIsIn` と依存する `isNonNullObject`）・`others/`（`unknownToString`、`PanicError` 一式）・`expect-type.mts` を同じ階層に置いた。要点:
    - **`$$tag` の文字列は変えない**（`'ts-data-forge::Result.ok'` のまま）。判別子を変えると 2 つのコピーが相互に代入不能な別型になり、移行期間中に ts-std-forge が返す `Result` を ts-data-forge の `Result.map` に渡す既存コードが全部壊れる。`isPanicError` が `name` で判定するのと同じく構造的に一致させておく（ts-std-forge のテストに ts-data-forge 側の `isPanicError` が panic を認識することの検査を入れた）。
    - **curated な barrel を上書きしないこと**。`optional/index.mts` 等は `./impl/index.mjs` を**意図的に再 export しない**手書きの入口で（loose な `map` / `flatMap` を公開すると `export *` 同士が衝突して TS2308 — D-52 の実例）、`gi` が生成し直すと壊れる。ts-data-forge は `functional/` を生成対象から除いて回避しており、ts-std-forge では `gi:src` に `--preserve 'functional/index.mts' --preserve 'functional/**/index.mts'` を足した（リポジトリ内で `--preserve` の初使用）。
    - **ts-std-forge から ts-data-forge への参照は dependencies も devDependencies も残さない**（ユーザー指摘）。移行期間中に価値のある検査 — D-41 の等価性テスト（`SafeNumber.parse` が `Num.safeParseFloat` と同じ入力を受けるかの総当たり）と `PanicError` の相互運用 — は **ts-data-forge 側の `test/ts-std-forge-parity.test.mts` に置いた**。ts-data-forge は段階 2 でどのみち ts-std-forge に依存するので、依存の向きが最初から正しくなる。
    - **panic 系の定義は ts-std-forge の `panic/` にまとめた**。`PanicError` / `isPanicError` / `createPanicError` は `others/` ではなく `panic/panic-error.mts` に置き、`functional/` の `unwrapThrow` / `expectToBe` / `safeUnwrap` / `unwrapErrThrow` は `throw createPanicError(...)` をやめて `panic(...)` を呼ぶ（停止の入口を 1 つにする）。`functional/ → panic/ → others/` の一方向で循環しない。
    - 移植したテストが使っていた `Num.safeParseFloat` / `safeParseInt` は ts-std-forge 側の `SafeNumber.parse` / `parseInteger` に置き換えた（D-41 のコピー元・コピー先の関係なので参照先として等価）。
- **段階 2 の実施記録(2026-09-09)**: ts-data-forge が ts-std-forge に依存し、複製した実装をすべて re-export に置き換えた。`src/functional/` は 105 ファイルを消して `index.mts` 1 枚(named re-export)に、`types.mts` の ADT 4 型・`guard/` の 4 つ・`others/` の 2 つ・`expect-type.mts` も同様。**重複実装は残っていない**。作業中に見つかった落とし穴:
    - **`dist/types.d.mts` はパッケージの types entry の予約名**（ts-std-forge / ts-fortress など 6 パッケージが `package.json` の `types` にこれを指定し、ビルドが `export * from './entry-point.mjs';` の shim を書く）。移植した `src/types.mts` は同じパスに emit されるため shim に**上書きされ**、`Some` / `Ok` が消えて `Optional.map` の型引数推論が `unknown` に落ちた。**ビルドは成功したまま型だけ劣化する**ので気付きにくい。`src/adt-types.mts` に改名し、ts-std-forge の build スクリプトに「shim を書く前に同名ファイルがあれば失敗する」検査を足した（他の 5 パッケージは未対応 — 同じ罠が残っている）。
    - **`tools/configs/tsconfig.tsx.json` への登録が要る**。ビルドスクリプトは `tsx` で走り、パッケージ名を **dist** に解決するため、まだ dist の無いパッケージを参照すると clean checkout でビルドが壊れる。`ts-std-forge` を paths に追加した。
    - **samples と JSDoc の埋め込みも一緒に動かす**。`samples/src/functional/**` は `@example` ブロックの生成元かつ vitest の in-source テストなので、実装だけ動かすと生成器が壊れ、カバレッジも落ちる。埋め込みスクリプトと対応表を ts-std-forge にも用意して分割した（`guard/` の 4 つ分も同様）。`Num.safeParse*` を使っていた sample とテストは `SafeNumber.parse*` に置き換えた。
    - **(c) も同時に片付けた**（ユーザー指摘）。`Num.safeParse*` は `SafeNumber.parse*` への委譲になり、二重実装は残っていない。`test/ts-std-forge-parity.test.mts` は「2 実装の一致」ではなく「委譲の継ぎ目」（受け入れ集合の一致、`Num` が足すブランドと `Error` 契約の維持）だけを固定するものに書き換えた。`PanicError` は 1 実装の re-export になったので、その検査は実装のある ts-std-forge 側にだけ置く。
- **検討事項**: (a) ts-std-forge の名前と説明（「throw / null API の安全なラッパー」から「Sumi の prelude」へ広がる — 初回 publish は済んでいるので改名は別問題）。(b) `expectType` の置き場（両方が使う開発用ユーティリティ。ts-type-forge へ移す案）。~~(c) `Num.safeParseFloat` / `safeParseInt` と `SafeNumber.parse` / `parseInteger` の一本化~~ → **解決(2026-09-09)**: `Num.safeParse*` を `SafeNumber.parse*` への委譲にした。`Num` 側に残るのは自分の契約だけ（成功側の `FiniteNumber` / `Int` ブランド、失敗側の `Error`）。**副作用として `Num.safeParseInt` の穴が塞がった**: `Number('1e400')` は Infinity、`parseInt('1e400', 10)` は 1 なので旧実装は「両者が NaN でない」だけを見て `Ok(Infinity)` を `Int` として返していた。ブランドが嘘をついていたので修正扱いだが、挙動は変わる。~~(d) eslint-plugin-ts-data-forge の規則名・案内文（`prefer-num-safe-parse-*` 等）の更新。~~ → **解決（2026-09-09、D-54）**: 既存 plugin の規則名は変えず、移った API の分だけを新パッケージ eslint-plugin-ts-std-forge に切り出した。(e) D-48 の `PanicError` 分担の解消（反転後は ts-std-forge に統合）。(f) stdlib.md の層の記述（prelude の実体を ts-data-forge から ts-std-forge に書き換える）。

## D-50: Sumi のパッケージは npm org `sumi-lang`(`@sumi-lang/*`)に置く

- **ステータス**: 確定（2026-09-08、ユーザー決定。org は作成済み: <https://www.npmjs.com/settings/sumi-lang>）
- **判断**: 言語 Sumi の npm パッケージはすべて scope `@sumi-lang` の下に置く。現在の開発パッケージも同じ命名にした — `@sumi-lang/cli`(`sumi` コマンド、`languages/sumi/cli`)/ `@sumi-lang/oxlint-config`(preset、`languages/sumi/oxlint-config`)/ `@sumi-lang/eslint-config`(ブリッジ、`languages/sumi/eslint-config`)/ `@sumi-lang/conformance`（コーパス、`languages/sumi/conformance`）。D-55 の型認識チェッカー `@sumi-lang/checker`（`languages/sumi/checker`、2026-09-09）も同じ命名に従う。いずれも `private: true` のままで、publish の判断（初回は手動 — libs/first-release.md）は別。`bin` 名は `sumi` のまま（`npx @sumi-lang/cli check` / インストール後は `sumi check`）。
- **理由**: npm の `sumi` は無関係のパッケージが取得済み（D-46 の未決事項）。scope なら名前の衝突を気にせず、言語のパッケージ群が一目で分かる。
- **帰結**: D-46 の「公開名は未定」は解消。ts-std-forge / ts-data-forge は言語のパッケージではなく汎用ライブラリなので対象外（D-49 の依存反転後も同じ）。将来 `libs/` へ移すときも名前は変えない。

## D-51: コーパスのマーカーは `@sumi-expect-error <id>` とし、将来のユーザー向け抑制コメントも同じ形・同じ意味論にする

- **ステータス**: 確定（2026-09-08、ユーザー提案）
- **判断**: 適合性コーパスのマーカー `// @sumi-expect <rule-id>` を **`// @sumi-expect-error <rule-id>`** に改名する（ファイル全体は `// @sumi-expect-error-file <rule-id>` — 使い分けと置き場所は D-63）。用法は `@ts-expect-error` と同じ「この行にこの診断が出る」。コーパス内では**抑制ではなく期待の表明**（出なければ失敗、余分に出ても失敗 — conformance-corpus.md の exact match）。
- **理由**: `@sumi-expect banned-syntax/no-var` は「このルールを有効にする」設定ディレクティブに見える。`-error` を付ければ `@ts-expect-error` と同じ語形で一意に読め、`compiler/<code>` の診断にも自然に当てはまる（Sumi の診断はすべて error）。
- **帰結（将来 → 実施済み 2026-09-09）**: ユーザーコードでの Sumi 自身の抑制コメントを設けるなら同じ字面 `// @sumi-expect-error <中立 ID>` にし、意味論も `@ts-expect-error` と同じ「**診断が出なければそれ自体が違反**」とする（disable 系と違って古い抑制が残らない）。中立 ID で書くのでエンジン（oxlint → 専用チェッカー）を替えても変わらず、現在 synstate で使っている `oxlint-disable-next-line sumi/no-throw` のようなエンジン固有のコメントを置き換えられる。~~採用時期は `sumi check` の設定（`sumi.config.json`、D-46）と併せて決める。~~ → **`sumi check` に実装した（ユーザー決定）**。`sumi.config.json` を待たずに入れたのは、この機能に設定項目が無いため — マーカーはコード中にあり、有効・無効の選択肢が無い。要点:
    - マーカーが当たった lint 診断は抑制し、**当たらなかったマーカーは `unused @sumi-expect-error` として報告して exit 1** にする。後者がこのコメントの存在理由で、`oxlint-disable` 系と違って古い抑制が残らない。
    - **対象は lint 診断のみ**。コンパイラ診断には `@ts-expect-error` があり TypeScript 自身が同じ陳腐化検査をするので、1 つの仕事に 2 つのコメントを置くと「どちらが効くのか」が問題になるだけ。
    - **2 つのエンジン（oxlint プリセットと型認識チェッカー、D-55）をまとめて 1 パスで照合する**。マーカーが語れるのは中立 ID だけで、どちらのエンジンが出した診断かは書けない（コーパスが両者を 1 本のリストに統合するのと同じ理由）。エンジンごとに照合すると、他方が答えたマーカーがすべて unused になる。
    - **マーカーのパーサはコーパスと共有**する（`@sumi-lang/oxlint-config` の `expect-error-markers.mts` に移動）。字面と意味論が同じである以上、実装が 2 つあるとずれる。中立 ID への正規化(`toRuleId`)も同じ理由で共有に上げた。
    - 別 ID を書いたマーカーは「当たらなかった」扱いで、その行の診断はそのまま残る。そこにある診断を無条件に飲み込む方が blanket disable に近づくため。

## D-52: `export * from` を含むファイルは `export * from` だけで構成する（barrel の混在禁止）

- **ステータス**: 確定（2026-09-08、ユーザー決定）
- **判断**: `export * from '...'` を 1 つでも含むファイル(barrel)には、`export * from` / `export type * from` 以外の文を置けない。ローカル宣言(`export const foo`)、名前付き再 export(`export { foo } from`)、名前空間再 export(`export * as ns from`)、`import`、実行文はすべて禁止。barrel の中にインラインで書いていたものは別ファイルへ出し、そのファイルを `export * from` する。`export *` 同士の使用、`index.mts` の再帰的な配置（ディレクトリごとの生成 index）はそのまま許す。
- **理由**: 暗黙の shadowing を除く。ES の export 解決は「明示 export（ローカル宣言・`export { } from`）が星 export より優先」で、同名があっても診断は出ない — tsc も同じ挙動で、`export * from './a.mjs'` と `export { foo } from './c.mjs'` が同居する barrel では `a.mts` の `foo` が無警告で消える（tsgo 7.0.2 で実測）。一方 `export *` 同士の衝突は tsc が TS2308 を出し、実行時も名前指定 import が `SyntaxError: conflicting star exports` になる。つまり barrel を星 export だけにしておけば、名前の衝突は必ず診断になり、黙って別の実装に差し替わる経路がなくなる。混在を禁じても失うものはない: インラインのコードを別ファイルに移して `export *` すれば同じ公開面になる。具体例は [spec/modules.md](./spec/modules.md) の「barrel ファイル」節。
- **帰結**: D-28 (5) の保留は解消。enforcement-map に `sumi/no-mixed-star-export`（`ExportAllDeclaration` と他の文の同居を報告する構文ルール、型情報不要。同日 @sumi-lang/oxlint-config の JS plugin に実装、コーパス `modules/no-mixed-star-export`）を追加。名前衝突そのものは tsc(TS2308)が担当するので、ルールは形だけを見ればよい。この monorepo の `pnpm run gen:index` が生成する index.mts は `export *` のみで構成されるので既に適合し、`--preserve` で手書きにしている index（実行入口・厳選した名前付き再 export）は `export *` を含まない限り対象外。

## D-53: `panic` は `Error` も受け取り、panic の印は `name` ではなく専用ブランドに置く。相対 index は「自分のディレクトリ」だけ許す

- **ステータス**: 確定（2026-09-09、ユーザー決定）。D-48 と D-42 の運用を改める。
- **判断**:
    1. **panic の印を `$$panic` に移す**。`PanicError = Error & { $$panic: true }`（旧: `Error & { name: 'PanicError' }`）。`isPanicError` はこのキーを見る。`createPanicError` は表示のため `name: 'PanicError'` も付け続ける。
    2. **`panic` は `string | Error` を受ける**。`panic(message, options?)` は従来どおり新しい `PanicError` を投げ、`panic(error)` は**渡されたエラーそのもの**に印を付けて投げる（`markAsPanic` が同じ処理を throw せずに行う）。拡張不可のエラー(`Object.freeze` / `Object.seal` / `preventExtensions`)だけは印を付けられないので `cause` に載せて包む（判定は `Object.isExtensible`。`Object.isFrozen` では seal 済みのエラーを取りこぼし、`Object.assign` が `TypeError` を投げる）。
    3. **相対 index は `./index.mjs` を許し、`../index.mjs` 以上の遡りを禁止する**。ファイル名 `entry-point.mts` に対する oxlint の `overrides` は廃止([spec/modules.md](./spec/modules.md))。
- **理由**:
  1・2 について。D-27 が確立したクラスレスのエラー factory は `Object.assign(new Error(msg), { name: 'HttpError', kind: 'http' } as const)` で、**`name` にそのエラー自身の身元**を書く。panic の印を `name` に置くと 1 つの枠を 2 つの意味が奪い合い、既存のエラーは「身元を保つ」か「panic と認識される」かのどちらかしか選べない。印を別のキーに移せば両立し、`panic(error)` が `name` / `kind` / ペイロード、そして何より**失敗地点を指す stack** を保ったまま投げられる。panic は「復帰不能な `throw x` の代替」なので `throw error` が `panic(error)` に機械的に移せることには実用上の意味がある。印を構造的に持つこと自体は D-48 のまま（`instanceof` は使わない）。変更できたのは `panic` 一式が changeset 未消化で**未リリース**だったため。
  3 について。禁止規則の趣旨は「index を参照するならディレクトリ名で呼べ」であり、自分のディレクトリは内側から名前で呼びようがない。加えて `./index.mjs` が危険な場合（自分がその index に含まれる）は**循環と一致**し、循環 import 禁止が捕まえる。言語がファイル名をマジックワードにするのは避けたい（`index.{mts,ts}` は TS 自身が特別視するので別）。
- **帰結**: ts-std-forge / ts-data-forge の `PanicError` 両コピーを同じ印に揃えた（片方だけ変えると境界関数が相手方の panic を `Err` に化かす）。`markAsPanic` を ts-std-forge の公開 API に追加。oxlint に `no-cycle` 相当が無いため、3 の前提となる循環検出は `sumi check` では現在効かない — enforcement-map に穴として記録し、専用チェッカーで塞ぐ。[spec/exceptions.md](./spec/exceptions.md) の「`panic` は `Error` を受け取れるべきか」は選択肢 C で解決。

## D-54: 移った API の lint 規則は eslint-plugin-ts-std-forge に分ける。`Array(n)` の代替 `SafeArray` を ts-std-forge に置く

- **ステータス**: 確定（2026-09-09、ユーザー決定）。D-49 の検討事項 (d) を解決する。
- **判断**:
    1. **ts-std-forge から eslint-plugin-ts-data-forge を外す**。D-49 で ADT コアと guard が ts-std-forge に移った結果、この plugin は「実装そのものに対して代替 API を案内する」規則の集まりになっていた（`isRecord` の実装に「`isRecord` を使え」）。移植の際に足した inline disable 6 件はこの plugin を外すことで消える。ts-data-forge が自分の plugin を有効にしていないのと同じ理由で、**ts-std-forge も新しい plugin を自分には適用しない**。
    2. **新パッケージ eslint-plugin-ts-std-forge を作る**(`libs/eslint-plugin-ts-std-forge`、初回 publish は手動 — [libs/first-release.md](../../../libs/first-release.md))。移した API に対応する 6 規則だけを実装する: `prefer-is-record-and-has-key` / `prefer-is-non-null-object`（同名・同実装、案内先だけ差し替え）、`prefer-safe-number-parse` / `prefer-safe-number-parse-integer`（`prefer-num-safe-parse-float` / `-int` に対応）、`prefer-safe-array-is-array`(`prefer-arr-is-array`)、`prefer-safe-array-length-guard`（`prefer-canonical-length-guard` の空/非空の半分だけ）。branded number / array 系、`Obj`、nullish guard の規則は**移っていない API** を指すので作らない。
    3. **`Array(n)` の代替を ts-std-forge に置く**。D-41 の対応表は `Arr.newArray` / `Arr.seq`(ts-data-forge)を案内していたが、これは反転前の依存方向。他のラッパーに合わせて **`SafeArray`** とし、`create` は `Result` を返す。合わせて、上の 2 規則が案内先を持てるよう `Arr` の guard 3 つ(`isArray` / `isEmptyTuple` / `isNonEmptyTuple`)を `SafeArray.isArray` / `isEmpty` / `isNonEmpty` としてコピーする。
- **理由**: 規則の案内文は「どのパッケージから import するか」を含むので、API が動いたなら案内文も動く。既存 plugin の規則名を書き換える案(D-49 (d) の当初案)は、`Num.safeParseFloat` が**まだある**（`SafeNumber.parse` への委譲 + brand）ため嘘になる — ts-data-forge の利用者にとって正しい案内は今も `Num.safeParseFloat` で、ts-std-forge だけの利用者にとって正しいのは `SafeNumber.parse`。**同じ規則の 2 つの正しい答え**なので、パッケージを分けて利用者に選ばせるのが素直だった。
- **帰結・注意**:
    - **2 つの plugin を同じファイルに同時に有効にしてはいけない**。6 規則すべてが対になっており、同じコードを二重に報告して autofix が衝突する。README にその表と警告を書いた。
    - eslint-config-typed には**入れない**。あそこに入れると repo 全体で `ts-data-forge/*` と衝突する。使う側が明示的に選ぶ opt-in の plugin にとどめる。
    - **ラッパーモジュールは全部 namespace 経由だけにした**（`export * as SafeArray` 等）。`SafeArray` を足したときに `Regex` の `create` / `CreateError` と衝突して TS2308 になったのが発端だが、`Regex` / `SafeDate` / `SafeNumber` / `SafeString` も同じ形に揃えた — top-level に `create` / `parse` / `repeat` / `normalize` のような一般名を置く理由が無く、モジュールが増えるたびに同じ衝突が起きるため。破壊的変更だが 0.x なので minor（0.3.0 の前例）。bare 名を使っていた箇所はリポジトリ内に無かった。guard / ADT / `panic` は namespace を持たないのでそのまま。
    - barrel に `export * from` と `export * as ns from` は同居できない（D-52 が名前空間再 export を明示的に禁じている）ので、namespace を index に直接書くなら `impl/` の bare re-export は落とすことになる。この 2 つは同じ決定の表と裏。
    - `gi` は `export * from` しか吐けないため、これらの index は `--preserve`（`regex/index.mts` と `safe-*/index.mts`）で手書きにしている。
    - `SafeArray.create` の `Result` 化は throw だけが理由ではない。`Array.from({ length })` で書き換えると `ToLength` が負値を 0 に丸め小数を切り捨てるので、**throw せずに黙って違う配列**が返る。ts-std-forge が置き換えたい番兵そのもの。
    - copy した guard から `*Tuple` の接尾辞を落とした。ts-data-forge であれが要るのは branded な `isEmpty` / `isNonEmpty` と区別するためで、brand を持たない(D-26 / D-39)こちらには区別する相手がいない。

## D-55: 型情報が要るルールは TypeScript 7 同梱の JS API 上の自前チェッカーで実装する(`@sumi-lang/checker`)

- **ステータス**: 確定（2026-09-09、ユーザー決定）
- **判断**: 型情報を使う Sumi のルールは、既存 linter の拡張ではなく **TypeScript 7 が同梱する JS API(`typescript-native/unstable/*`)の上に書いた自前の薄いチェッカー**で実装する。新パッケージ `@sumi-lang/checker`(`languages/sumi/checker`)。1 プロジェクト = 1 プログラム = 1 パスで全ルールを回し、`sumi check` の第 4 段として走る。構文だけで決まるルールは従来どおり oxlint preset(`@sumi-lang/oxlint-config`)側に残し、**どちらのエンジンが出したかは中立ルール ID に正規化して隠す**。適合性コーパスは両エンジンの診断を混ぜて 1 つの多重集合として比較する。
- **理由**:
    - **速いネイティブ linter はどれも型情報付きカスタムルールを書けない**（2026-09 調査）。oxlint は JS plugin のドキュメントが「型情報に依存するルール」を未対応と明記し、ロードマップは placeholder の issue 1 本のみ。rslint は plugin ルールから `parserServices` が取れず、しかも**エラーも出さずに何も報告しない**とドキュメントにある。Biome の GritQL plugin は型に触れず 2026 のロードマップにも無い。typescript-eslint は書けるが遅い（Go 系との差は 12〜34 倍）。
    - **fork も選べない**。oxlint / tsgolint / rslint のどれを fork してもルールは **Go** で、しかも typescript-go の内部 API を公開化した shim に対して書くことになり、TypeScript のリリースごとにバイナリを再ビルドし、それでいて既存の構文ルールとは統合されない。
    - **TS 7 の公式 API で足りる**。`Project` が `program` と `checker` を持ち、`checker.getTypeAtLocation` / `getSymbolAtLocation` / `getTypeOfSymbol` と `TypeFlags` / `SymbolFlags`、`unstable/ast` に `SyntaxKind`・352 個の `is*` 述語・`node.forEachChild` が揃う。**`typescript-native` は既に `@sumi-lang/cli` の依存なので依存が 1 つも増えず**、lint と型検査が同じコンパイラ・同じバージョン・同じ tsconfig を見る。
    - **速い**。synstate（76 ファイル）の 1 パスが実測 262 ms — プロジェクトを開く 66 ms、全ファイルの構文走査 18 ms、宣言名 804 個への `getTypeAtLocation`(cold)164 ms、union 判定 11 ms。ノード 1 個あたり 0.2 ms なので、ESLint 流の「ルールがノードごとに checker に問い合わせる」API がそのまま成立する。batch オーバーロード(`getTypeAtLocation(nodes)`)もあるが 1.3 倍程度の差。
    - **Phase 2 の土台がそのまま手に入る**。D-46 が計画している「`sumi check` の内部を単一パスの専用チェッカーに置き換える」作業の前倒しであり、sugar でも同じ AST とスキャナを使える。sugar でどのみち自前実装が要る以上、既存ツールを複雑に使うより自前の単純な実装を選ぶ（ユーザー方針）。
- **代替案と却下理由**: **TSSLint** は「作ろうとしていた薄いチェッカーが既にある」に近く、組み込みルールを持たないハーネスで ESLint 互換層も持つが、**TS 6 側**である（`@tsslint/cli` 3.1.4 の peer dependency は `typescript: "*"` = このリポジトリの 6.0.3、依存に `@volar/*`）。TS 7 対応は v4 で `typescript-native-bridge` を埋め込む計画が進行中だが未着。加えて実質 1 人開発で破壊的な書き換えの最中であり、必須ステータスチェックの土台には維持リスクが重い。**tsl** は API の型付けが最も良いが TS 5.8/5.9/6.0 のみで、TS 7 対応は未着手の issue。**`typescript-native-bridge`** は TS 7 の公式 API で足りたので不要になった。
- **帰結**:
    - 最初のルールは `null/no-null-propagation`（spec/null-undefined.md の段階 3、境界正規化の強制）。適用範囲は変数宣言と分割代入の束縛。
    - コーパスの runner は 2 エンジンを混ぜる形に変わった（`test/engine.test.mts`、旧 `oxlint-engine.test.mts`）。
    - **`checker` は RPC 越し**で `Type` はハンドル。ルールは「構文で候補を絞ってから型を聞く」形に書く（全ノードに型を聞けばプログラム全体の型付けを払う）。
    - API 名が `unstable/*` なので TypeScript のマイナー更新で壊れうる。`typescript-native` を 7.0.2 にピン止めしているので更新は自分のタイミングで受け止める。
    - 残る型情報ルールも同じ場所に実装する。論理代入のオペランド boolean 限定(`boolean/strict-logical-assignment-operands`)は 2026-09-09、`mut_` 以外への破壊的操作(`mutation/no-mutation-without-mut-prefix`)は 2026-09-10、タプルへの破壊的メソッド(`mutation/no-tuple-mutating-method`)は 2026-09-14、複数シグネチャの型を文脈型に持つ関数式（`functions/no-overloaded-function-expression`、D-58）は 2026-09-15 に、`castMutable` 乱用の検出(`readonly/restrict-cast-mutable`)は 2026-09-30 に実装済み。
    - エディタ支援は未検証だが道はある: `API.fromLSPConnection` と `custom/initializeAPISession` で、動いている tsgo の LSP セッションに接続して同じ snapshot を共有できる。

## D-56: oxlint からの退避は段階的に行い、「言語仕様そのもの」を自前・「TS 一般の型安全規則」を既製品に置く線で分ける

- **ステータス**: 確定（2026-09-09、ユーザー了承）
- **背景**: D-55 で型情報ルール用の自前チェッカー(`@sumi-lang/checker`)ができ、`sumi check` は 2 エンジン（oxlint preset + 自前チェッカー）になった。Phase 2 の完了条件はもともと「対応表の全項目が専用チェッカーで検査され、preset が退役していること」なので、2 エンジン併存は**移行期間の姿**であって最終形ではない。では preset を今すぐ畳むか、が論点。
- **現状（2026-09-09 計測）**: preset の有効ルールは **57 本**。内訳は自前の JS plugin が **20**、oxlint / tsgolint のネイティブが **37**（eslint core 20、typescript 13、import 3、unicorn 1）。
- **判断**:
    1. **段階的に減らす**。(a) 型情報が要る残り 3 ルールを自前チェッカーに実装する(D-55)。(b) 構文だけで決まるネイティブルール（20 本ほど）を、コーパスで同値性を保証しながら 1 本ずつ移す。(c) 残るのは型情報が要るネイティブ 5 本前後になるので、そこで「これも自前で書くか、oxlint を残すか」を実物の分量を見て判断する。
    2. **分ける線は「Sumi の言語仕様そのもの」か「TypeScript 一般の型安全規則」か**。前者はコーパスで固定すべき Sumi の定義そのものなので自前で持つ。後者はどの TS プロジェクトでも同じもので、自前で書き直すのは車輪の再実装になる。現在の 20 / 37 の分かれ目はほぼこの線に沿っている。
- **理由**:
    - **一度に移すとコーパスがゲートとして機能しなくなる**。適合性コーパスが同値性を保証できるのは、片方を動かしてもう片方が固定されているときだけである。57 本を同時に移せば、コーパスは「新実装が旧実装と一致する」ではなく「新実装が自分自身と一致する」ことしか確認できない。
    - **型情報を要するネイティブルールの一部は、実績のある込み入った実装**である。`prefer-readonly-parameter-types`（再帰的 readonly 判定と循環参照）、`strict-boolean-expressions`、`no-unsafe-type-assertion`、`restrict-plus-operands`、`require-array-sort-compare`、そして `no-shadow`（スコープ解析）と `import/extensions`（モジュール解決）。書き直しは間違えたときに**黙って見逃す**種類の作業で、言語仕様の実装ではない。
    - 一方 2 エンジンのコストも実在する: oxlint プロセスの起動、JS plugin のロード、`dist` へのビルド、診断形式を中立 ID に正規化する層。(b) が進むほどこれらの価値は下がるので、(c) の判断はその時点の実物で行う。
- **帰結**: implementation-plan の Phase 2 完了条件は変わらない。中立ルール ID(`conformance/src/rule-ids.mts`)がエンジンの差を隠す仕組みは、この移行の間ずっと効き続ける前提であり、移行のたびにコーパスが同値性を確認する。

## D-57: `sumi check` は bulk suppressions で段階的移行を支え、suppressions が空であることを Sumi sugar 移行の前提条件にする

- **ステータス**: 確定(2026-09-09、ユーザー要望 — issue [#1753](https://github.com/noshiro-pf/mono/issues/1753) のコメント)。機構の細部は未決（下記「検討事項」）。
- **判断**:
    1. **ESLint の bulk suppressions に相当する機構を `sumi check` に持たせる**。既存の違反をファイル外の一覧（仮に `sumi-suppressions.json`）にまとめて記録し、記録済みの分だけを黙らせる。既存の TS プロジェクトが「今日からは新しいコードだけ Sumi に従う」形で移行を始められるようにするのが目的。
    2. **Sumi sugar への移行は suppressions が空であることを前提条件とする**。層の昇格ゲートであり、`sumi check` が config の層宣言(D-46)を読んで検査する。
- **理由**:
    - **移行の入口が要る**。数百〜数千件の違反を全部直すまで CI に載せられないのでは、大きなコードベースは Sumi を試すことすらできない。抑制を外部ファイルへ一括で追い出せば、初日から「新規の違反はゼロ」を強制できる。
    - **行単位の抑制コメント（D-51 の `@sumi-expect-error`）ではこれができない**。数千行にコメントを挿入するのはレビュー不能な diff であり、`git blame` を汚し、消し忘れが個別のファイルに散る。移行の負債は **1 か所にまとまっていて数えられる形**にあるべきで、それは「今どれだけ残っているか」を CI とレビューが読める唯一の形でもある。役割分担は「恒久的・意図的な逸脱は行コメント（理由が書けてレビューで見える）、移行中の負債は suppressions（まとめて数えられる）」。行コメントの側は 2026-09-09 に `sumi check` へ実装済み(D-51)。ファイルの性質としての恒久的な逸脱には、その間に `@sumi-expect-error-file` を置く(D-63)。
    - **層の昇格ゲートとして自然である**。Sumi sugar は Sumi lint の規則が成り立っていることを前提に、セマンティクスを変える codemod を機械的に適用する(D-3 / D-37)。抑制された違反とは「Sumi lint に従っていないコード」なので、そこでは codemod の前提が成立しない。つまり **suppressions が空であることは sugar 移行の実装上の前提そのもの**であり、規約として足したものではない。三層は機能の段階であると同時に「規則を満たす度合い」の段階でもある、という読み方がここで具体化する。
- **参考実装（ESLint 9.24+、10.9.1 の実装を確認）**: `Record<相対パス, Record<ruleId, { count: number }>>` の JSON（既定 `eslint-suppressions.json`）。`--suppress-all` / `--suppress-rule` で書き出し、`--prune-suppressions` で減った分を回収、`--pass-on-unpruned-suppressions` で未回収を許す。適用は**ファイル × ルールの件数比較**で、違反数が count 以下なら全件を `suppressedMessages` へ移し、count を超えたらそのルールの違反を**全件**報告する（超過分だけではない）。行番号もコード片も持たないので編集に強い。
- **検討事項（未決）**:
    1. **粒度**。count 方式（編集に強いが、同じファイル・同じルールで違反を入れ替えても気づかない）/ 行番号（編集で即壊れる）/ 違反箇所のコードのハッシュ（中間案。整形や周辺の変更に弱い）。第一候補は ESLint と同じ count 方式 — 精度より編集耐性を取る設計で、移行という用途に対しては正しい方の妥協に見える。
    2. **ratchet の既定**。未回収の抑制（prune 対象）が残っていたら失敗させるか。**既定は失敗**にしたい（負債が単調減少することを CI が保証する）。ESLint も既定は失敗で、`--pass-on-unpruned-suppressions` が逃げ道。
    3. **書式は中立ルール ID(`conformance/src/rule-ids.mts`)で書く**。2 エンジン併存(D-56)を跨いで同じファイルが効かなければならない。oxlint 側のルールを自前チェッカーへ移した瞬間に既存の suppressions が全部無効化されるのでは、D-56 の段階的移行と両立しない。
    4. **抑制の対象は Sumi の lint 規則だけに限る**。tsc 診断(`compiler/<code>`)や拘束 compilerOptions の違反（`sumi check` 第 1 段）を抑制対象にすると、大原則 1「Sumi lint の有効なプログラムは有効な TS プログラム」が壊れる。型エラーを抱えたまま green になる状態は Sumi では作らない。
    5. **置き場所**。`sumi.config.json`(D-46)に内包するか別ファイルにするか。生成物であり diff の性質（機械が書く・巨大・単調減少）が設定と違うので、**別ファイルが素直**。
    6. **コーパスへの影響はない**。適合性コーパスは suppressions を読まない（読めば期待診断が消える）。この機構は CLI の層にあり、ルールエンジンには見えない位置に置く。
    7. **`@sumi-expect-error`(D-51)との適用順**。両方が同じ診断に当たる行をどう扱うか。マーカーの方が具体的で自己回収する（当たらなければ失敗する）ので、**マーカーを先に適用し、残ったものを suppressions が濾す**のが素直に見える（ファイルマーカーも同じ — D-63）。逆順にすると、suppressions に飲まれたマーカーが `unused @sumi-expect-error` として報告され、移行中は直しようがない指摘が出る。ratchet の向きは両者で揃っている — マーカーは不要になった時点で失敗し、suppressions は prune で減る。

## D-58: オーバーロードは「実行時に分岐するもの」に限り、精密化は単一シグネチャで書く

- **ステータス**: 確定（2026-09-10、ユーザー了承。C の帰結を 2026-09-11 に、判断 3 / 4 を 2026-09-15 に改訂）。D-13 の結論は維持し、その適用範囲を定める。測定と根拠は [overload-design.md](./overload-design.md) が正典
- **背景**: D-13 はオーバーロードを許容したが、何をオーバーロードで書いてよいかを決めていなかった。[spec/functions.md](./spec/functions.md) に残っていた「記法が 2 つある」という論点を調べるうちに、より基本的な問題が出た。**このリポジトリの 19 個のオーバーロードのうち、引数の実行時の型で分岐するものは `panic` の 1 個だけ**で、6 個は arity（カリー化形）、残りは**分岐の一切無い戻り値型の精密化**だった。「オーバーロード」という一語が 3 つの別物を指している
- **判断**:
    1. **オーバーロードで書いてよいのは「節が実行時に判別可能で、かつ互いに素」なものだけ**とする。判別不能なもの・重なるものは**単一シグネチャ**で書く（戻り値は条件型、省略可能引数は条件付き rest タプル）。この 1 つの判定条件が、実行時分岐と精密化を分ける
    2. **Sumi sugar に「オーバーロード」機能は作らない。** 実行時分岐は**複数節関数**（節ごとに本体を持つ）として入れ、精密化には構文を足さない。sugar の複数節は上の条件 1 を構文レベルの要件とし、**互いに素であることを要求する**（TS の「最初にマッチしたものが勝つ」は、重なるシグネチャで順序が黙って意味を持つことを許す。互いに素なら順序は意味を失う）。emit は宣言列 + 各枝に節の本体をインライン展開した dispatcher で、**節ごとの戻り値型の検査は Sumi のチェッカーが持つ**
    3. **Sumi lint では記法 (1)（`function` 宣言のシグネチャ列挙）を正典とし、関数値の型注釈に呼び出しシグネチャのオブジェクト型リテラルを書くこと(記法 (2))を禁止する。** ~~ただし**型の中**の呼び出しシグネチャは禁止しない — `method-signature-style: "property"` の下でオーバーロードされたメンバーを書く唯一の手段だからである~~ → **2026-09-15 改訂**: 複数シグネチャの型を文脈型に持つ**関数式はすべて**禁止する（交差型の注釈も含む）。型の中の呼び出し / 構築シグネチャの**メンバーもすべて**禁止する
    4. **関数型を書く必要がある場所では、呼び出しシグネチャの列挙ではなく交差型を使う。**(2026-09-15 改訂で「型の中では交差型だけ」になった)
    5. **A（カリー化形）は `pipe` に `mapWith` を足して消す。** 構文を待たずに今日できる
- **理由**:
    - **TS のオーバーロードの不健全性は「1 つの本体が N 個のシグネチャを名乗る」ことに尽きる**（実測: 2 つのオーバーロードについて両方とも逆の型を返す実装が通る）。堅牢な実装方式とは例外なく「本体を 1 シグネチャ 1 つに戻す」やり方だった。したがって構文としてその形を書けなくするのが根本的な対処になる
    - **精密化（本体が 1 つ）をオーバーロードで書くのは TS 固有の歪み**である。言語間比較([overload-survey.md](./overload-survey.md))で、戻り値型の精密化をオーバーロードで解いている言語は無かった（Haskell なら GADT / 型族、Rust なら関連型の領分）。オーバーロードを 2 本書いた形と、条件型の戻り値を持つ単一シグネチャは**呼び出し側の挙動が完全に一致する**（実測）ので、後者にすれば「TS が一切検査しない宣言」が消え、検査されない主張が 1 か所の `as` として明示される
    - **交差型を選ぶ理由は消去(erasure)**。対象が呼び出しシグネチャを 2 本以上持つとき TypeScript は型引数を `any` に置換して比較するため、`{ <A>(a: A): A; <A>(a: A, b: A): A }` には嘘の実装が通る。同じ組を交差型で書くと拒否される。構造的には相互代入可能で解決順序も同じなので、**厳密な方を選ばない理由が無い**
    - **判別可能性と互いに素であることが線引きとして機能する**のは偶然ではない。`min` の 2 本(`readonly number[]` ⊂ `readonly unknown[]`)も `useObservableValue` の `InitializedObservable` ⊂ `Observable` も、判別不能かつ重なっている — つまり実行時には**同じ 1 つの本体**しかありえない。条件 1 は「本体が何個あるか」を型から読み取る判定になっている
- **帰結**:
    - 新規ルール **`functions/no-refinement-overload`**（判別不能なオーバーロード集合を拒否）と ~~**`functions/prefer-intersection-call-signature`**~~ を Sumi lint に足す。前者は現状 19 個中 12 個に当たる(19 個は標本 — 下の「測定の訂正」。実装は [#1952](https://github.com/noshiro-pf/mono/issues/1952))が、下記の書き換えを済ませたあとは**逆行を止める番人**になる。後者は 2026-09-15 の改訂で `functions/no-call-signature-member` と `functions/no-overloaded-function-expression` に置き換わった（下記）
    - ライブラリ側の書き換え: `pipe.mapWith` の追加 → カリー化オーバーロード 9 個の削除、~~`None` への `value?: undefined` 追加 →~~ `Optional.unwrap` の単一シグネチャ化（phantom field は下記の改訂で不採用）、`Result` / `TernaryResult` の `unwrapOk` の単一シグネチャ化、`min` / `max` / `minBy` / `maxBy` の条件付き rest タプル化
    - **ADT のデータモデルは変えない（2026-09-11 改訂、ユーザー判断）。** 当初の帰結は「`None` に `value?: undefined` を足して `Optional.unwrap` の射影を全域にし、`as` を消す」だったが、**phantom field は採らない**ことにした。ランタイム変更も破壊的変更も無い案ではあるが、(1) そのフィールドは情報を持たず、doc に書けることが「射影を全域にするためだけの宣言」しかない(D-15 が `Boolean(x)` を退けたのと同じ物差し)、(2) **一般化しない** — 必要な phantom は「射影ごとに、それを持たない variant の数」の総和で、`Optional` は 2 variant × 1 射影 = 1 個と安いだけ、`Result` は 2 個 + `Err.value` → `error` の破壊的改名、`TernaryResult` は 5 個 + 同じ改名になる、(3) `None` の表現できる形が `{ $$tag }` と `{ $$tag, value: undefined }` の 2 つに増え、`deepStrictEqual` はこれを区別する（リポジトリ内に `Optional.none` への構造比較が 93 か所）。**variant ごと・射影ごとに手当てを繰り返す必要がある技法は設計原理ではなく回避策である**、というのが判断の芯
    - **したがって `Optional` / `Result` / `TernaryResult` を同じ扱いにする**: いずれも条件型の戻り値を持つ単一シグネチャ + 局所的な `as` 1 個。未検査のオーバーロード宣言 6 本が消え（利得の大部分）、`as` 3 個は明示されて grep できる形で残る。`Err.value` の改名もしない
    - **残った `as` は Sumi refined のチェッカーで discharge する**: 「**条件型の戻り値は、型引数の制約が有限 union のとき、その member ごとに本体を検査する**」（`unwrap` なら `O := Some<S>` と `O := None` の 2 回）。ADT はまさにこの形なので 3 つとも一度に片付き、将来の分にも効く。**これは判断 2 と同じ原理の適用である** — TS が本体を 1 回しか検査しないことが両方の病因で、答えはどちらも「宣言されたケースごとに検査する」。片方を構文規則、もう片方をデータモデルの小技で解くより、1 つの原理で両方を説明できる方が言語として筋が通る
    - sugar の複数節構文を**入れるかどうかは未決**。上の書き換えのあと実行時分岐は `panic` の 1 個だけになる（2026-09-16: その `panic` も戻り値が同じ `never` の精密化で、`functions/unified-signatures` が報告する）ので、判断 2 は「入れるならこの形」であって「入れる」ではない
- **改訂(2026-09-15)— 判断 3 / 4 の「型の中の呼び出しシグネチャは残す」を撤回し、記法を値に 1 つ・型に 1 つにする**:
    - **判断 3 の例外の根拠は誤りだった。** `method-signature-style: "property"` の下でも、オーバーロードされたメンバーは**プロパティの型を交差型にすれば書ける**(`encode: ((v: string) => string) & ((v: number) => number)`、解決順序・`Parameters<>` / `ReturnType<>`・generic HOF への推論とも呼び出しシグネチャの列挙と同じ — 実測 TypeScript 7.0.2 / 6.0.3)。呼び出し可能な値にプロパティが付く形も `((v: number) => string) & Readonly<{ label: string }>` で書ける。したがってメンバーとしての呼び出し / 構築シグネチャは**書く必要が一度も無く**、判断 4 により厳密な交差型に一本化できる
    - **値の側では交差型の注釈も認めない。** 関数式が複数シグネチャの型に代入できるのは、自分のシグネチャが各シグネチャに代入可能なときだけ — つまり自分のシグネチャだけで全呼び出しを受け付け、戻り値もどのシグネチャより粗くない。**受理される形は判断 1 の精密化そのもの**で単一シグネチャで書け、戻り値が引数に従う本物のオーバーロードは逆に `as` 無しには受理されない。`panic` の 2 本（どちらも `never`）はこの意味で精密化であり、`typescript/unified-signatures` も報告する
    - **`Readonly<>` の危険は記法 (2) 固有ではない**（`Readonly<F1 & F2>` も呼べない — 実測）。ただし readonly 化の codemod と `readonly/require-readonly-type` が包むのは型リテラルなので、シグネチャのメンバーを禁じれば包まれる型リテラルが常にレコードになり、#1881 の経路は閉じる
    - **強制**: `functions/no-call-signature-member`（sumi プラグイン、`typescript/prefer-function-type` を包含）、`functions/no-overloaded-function-expression`（checker — 関数式の文脈型のシグネチャ数を見るので alias・`typeof`・注釈付きオブジェクトのプロパティも捕まえる）、`functions/adjacent-overload-signatures` と `functions/unified-signatures`（oxlint ネイティブ。後者は判断 1 のうち構文で決まる部分集合）。`functions/no-refinement-overload`（checker — 2026-09-30 実装。[#1952](https://github.com/noshiro-pf/mono/issues/1952)）。宣言と節の整合性の検査行（`expectType` の 2 行）を要求するルールも未実装([#1953](https://github.com/noshiro-pf/mono/issues/1953))。振り分けの正しさはどちらも保証しない
    - **適合性アサートの向きの訂正**: [overload-design.md](./overload-design.md) の D のレシピにあった `const _: typeof arm1 & typeof arm2 = f` は宣言を節へ代入する向きで、**宣言が節より狭い嘘を通していた**（実測）。節を宣言へ代入する向き(`expectType<typeof arm1 & typeof arm2, typeof f>('<=')`)に直し、generic は `typeof f<Opaque>` で型引数を固定して消去を避ける
    - **測定の訂正**: 「19 個・17 ファイル・31 シグネチャ」は過少だった。2026-09-15 に TypeScript の AST で数え直すと、本体の無い `function` 宣言を伴う関数は `libs/` だけで 157 個（ts-data-forge 76、ts-std-forge 38、ts-fortress 35、synstate 系 6、ts-repo-utils 2）。種別ごとの内訳と「実行時分岐は `panic` だけ」という結論は、この母集団で分類し直すまで暫定とする

## D-59: 副作用 import は例外なく禁止し、型だけの import 文の記法はそこから決まる

- **ステータス**: 確定(2026-09-13、ユーザー了承 — issue [#1753](https://github.com/noshiro-pf/mono/issues/1753) の 2026-09-12 のコメント)
- **判断**:
    1. **副作用 import(`import '...'`)は例外なく禁止する。** 代替は「CLI から実行する」か「関数として import して呼ぶ」。
    2. **束縛が全部型である import 文は `import type` で書く**（名前空間なら `import type * as X`）。値と型が混在する文は inline 形(`import { bar, type Foo }`)で書く（2026-10-10 追記 — 下の帰結）。**Sumi lint の段階から強制する。**
- **理由**:
    - **2 は 1 の帰結であって、記法の好みではない。** 拘束 compilerOption の `verbatimModuleSyntax`（常時 true — D-40）は「書いたとおりに出す」ので、inline の型指定子だけを消して**空の import 文を残す**。実測（TypeScript 7.0.2 / 6.0.3 で同結果）:

        | 書き方                               | 出力                                      |
        | :----------------------------------- | :---------------------------------------- |
        | `import { type Foo } from 'm';`      | `import {} from 'm';` ← **副作用 import** |
        | `import type { Foo } from 'm';`      | (完全に消える)                            |
        | `import { bar, type Foo } from 'm';` | `import { bar } from 'm';`                |
        | `import * as Ns from 'm';`(型専用)   | `import * as Ns from 'm';`                |
        | `import type * as Ns from 'm';`      | (完全に消える)                            |

        つまり inline 形は、その文の束縛が全部型のとき、**判断 1 が禁止している構文そのものを出力する**。1 を決めた時点で 2 は選択の余地がない。元のユーザー提案は「Sumi lint では記法を選ばない」だったが、この測定を受けて選ぶ方に改めた（ユーザー了承）。

    - **代替手段の有無は用途で割れるが、例外規定は要らない。** リポジトリ内の副作用 import 33 件のうち 20 件は `import 'dotenv/config'` で、これは `config()` の関数呼び出しに置き換わる。残る 13 件は `import './index.css'` で、**アセットの import はモジュールの実行ではなくバンドラへの指示**なので関数形が存在しない。しかし Sumi のモジュール解決（拡張子必須・パッケージは `exports` 経由）は `.css` を解決しないので、**そもそも Sumi 下ではモジュールグラフに載らない**。例外を設けるのではなく「アセットは `index.html` の `<link>` かバンドラ設定側に出す」が Sumi での書き方になる。
- **帰結**:
    - **強制手段は 2 つとも oxlint のネイティブルールで足りる**(2026-09-13 確認、いずれも現在 off): `typescript/no-import-type-side-effects`（inline 形が全部型の場合）と `typescript/consistent-type-imports` の `prefer: "type-imports"`（名前空間を含む、型にしか使わない import 全般）。preset に 2 行足すだけで、新規実装は要らない。
    - 副作用 import の禁止は `import/no-unassigned-import` を `allow: []` で**実装済み**。対応表の該当行は 🔧（allow リストの精査待ち）から ✅ に変わる — 精査の結論が「例外を作らない」だったため。
    - **アセットの扱いは利用者向けドキュメントに書く**（implementation-plan の「Sumi sugar / refined の利用者向けドキュメント」）。規則ではなく規則に従うための作法であり、`sumi check` の対象が synstate 3 パッケージだけで apps を含まない現在は表面化していないが、apps を対象に入れた時点で最初に当たる。
    - **2026-10-10 追記（ユーザー要望）: 値と型が混在する文は inline 形に限り、同じモジュールを `import type` と `import` の 2 文に分けない。** これは `verbatimModuleSyntax` の帰結ではなく記法の統一で、既存ルールの組み合わせで足りる: `typescript/consistent-type-imports` の `fixStyle: "inline-type-imports"` と `import/no-duplicates` の `preferInline: true`（中立 ID `modules/no-duplicate-import`）。eslint-config-typed も同じ組み合わせ（`import-x/consistent-type-specifier-style` は off）に揃え、リポジトリ全体に適用した。
    - Sumi sugar の emit では inline / 一括どちらの形で出すかを config で選べるようにする（ユーザー要望）。**ただし束縛が全部型の文は `import type` で出す** — でなければ出力が Sumi lint を通らない（大原則: sugar の出力は Sumi lint を満たす）。上の 2026-10-10 追記で混在する文も inline 形に決まったので、この config の選択肢は残らない。

## D-60: `sumi check` は他のリンタの disable コメントに従わず、マーカーはその next-line 指示の行を飛び越す

- **ステータス**: 確定（2026-09-28、ユーザー要望）
- **判断**:
    1. oxlint プリセットを `options.respectEslintDisableDirectives: false` で走らせる。Sumi の診断に答えられるのは `@sumi-expect-error`（D-51）だけにする。
    2. `@sumi-expect-error` は、マーカーの次の行が他のリンタの next-line 指示（`eslint-disable-next-line` / `oxlint-disable-next-line`、`//` と 1 行の `/* */` の両方）であれば、それを飛ばしてその次の行に掛かる。他のコメント行は飛ばさない — `// @ts-ignore` のようにコメント行そのものに診断が出るルールがある。
- **理由**:
    - **oxlint は `eslint-disable*` を既定で読み、ルール名の末尾だけで照合する。** `eslint-disable-next-line total-functions/no-unsafe-type-assertion` は `typescript/no-unsafe-type-assertion` も黙らせる（`foo/no-unsafe-type-assertion` でも同じ。oxlint 1.83.0 で実測）。synstate ではキャスト 22 件と `readonly/require-readonly-parameter` 1 件がこれで `sumi check` から見えていなかった。表に出たのはキャスト 7 件だけで、それも oxlint-tsgolint 7.0.2002 で、括弧から始まる複数行の式の診断が抑制から外れたためだった。D-51 の「出なければ違反」という保証は、ESLint 用のコメントで黙って迂回できていたことになる。
    - **ESLint と Sumi が同じ行を見る場合は両方のコメントが要る。** ESLint の `eslint-disable-next-line` は直後の行にしか掛からない。マーカーが直後の行に掛かるままだと、2 つを同じ行の上に重ねられない（それが #2097 のファイル単位マーカーの理由だった）。マーカーを先に書き、指示の行を飛ばして同じ行に掛かるようにすれば、両方とも行単位で書ける。順序を逆にすると ESLint の指示がマーカー行に掛かり、ESLint が未使用の指示として報告するので、誤りは黙って残らない。
- **帰結**:
    - synstate の 7 ファイルの `@sumi-expect-error-file` は行単位のマーカーに置き換えた。他の 16 件にもマーカーを足した。
    - `oxlint-disable*` は oxlint 自身の指示なので設定では止められない。そこで `sumi check` は、Sumi のプリセットのルールに掛かる `oxlint-disable*`（ルール名を書かないもの、または末尾の部分がプリセットのルール名と一致するルールを挙げるもの）を報告して失敗にする（2026-10-22、#2200）。プリセット外のルールだけを挙げるものは残す。ESLint から oxlint に移したルールはそれで止めるため（`tools/configs/oxlint-rules.mts`）。コメントは行単位の文字列として探すので、そう読める文字列リテラルも報告される（報告する側に倒れる）。
    - `total-functions/no-unsafe-type-assertion` は `typescript/no-unsafe-type-assertion` より厳しいわけではない（2026-09-28 に同じ入力で比較）。前者だけが報告するのは `any as unknown`・`unknown as unknown`・新しいオブジェクトリテラルの upcast（excess property による誤検知）で、書かれた `any` の方は `banned-syntax/no-any` が既に禁じている（npm の型定義から来た `any` への `as unknown` は、主エンジンの `typescript/no-unsafe-type-assertion` は報告せず、ESLint ブリッジの `total-functions/no-unsafe-type-assertion` は報告する。D-64 は `unknown` の注釈で受ける形を使う）。逆に後者だけが報告するのは `ReadonlySet<any> as ReadonlySet<string>` と `as any`。Sumi に同等のルールを足す必要は無い。

## D-61: Sumi sugar / Sumi refined は三項演算子を持たず、if 式で置き換える

- **ステータス**: 確定（2026-09-28、ユーザー決定）
- **判断**:
    1. Sumi sugar / Sumi refined は値の世界の三項演算子 `?:` を持たない。条件による値の選択は if 式 `if (c) a else b` で書き、emit は `c ? a : b` への一対一とする。型の条件型 `A extends B ? C : D` は変えない。
    2. if 式の形は Kotlin / Scala 型: 条件は括弧で囲む、`else` は必須、分岐は式で先頭の `{` は構文エラー（予約）、二項演算子などのオペランドにするときは括弧が必須、式が書ける位置ならどこにでも書ける。
    3. 文の `if` は波括弧を必須にする(`curly: all`)。Sumi lint の段階から強制する。
    4. JSX の `{…}` の直下で `else` を省略する特例は、最初は入れない。
    5. **Sumi sugar が新しく加える構文は、空白やインデントに依存しない。** 区別はトークンの綴り（2 文字の演算子など）で付ける。
- **理由**:
    - **後置 `?`（候補 3 の `f(v?)`、候補 4 のエラー伝播）のために `?` を空ける。** 三項演算子があると `parse(t)? - 1` は `parse(t) ? -1 : …` の書き出しとも読めて、`:` まで先読みしないと決まらない。三項演算子がなければ、式の中の `?` は後置 `?`・`?.`・`??` だけになる。Rust は if 式と `?` 伝播を持ち、三項演算子を持たない。
    - **Kotlin 型を選ぶのは、条件の括弧が文の `if` と揃うから。** Rust 型(`if c { a } else { b }`)は条件の括弧を外す代わりに分岐をブロックで区切り、ブロックの最後の式が値になる規則を持ち込む。
    - **`else` 必須は dangling else を無くす。** `if (a) if (b) x else y else z` は一通りにしか読めない。
    - **`{` を予約するのは、`?:` へ一対一に落ちない形を締め出すため。** ブロックに文を書いて最後の式を値にすると、emit に `mut_` 変数への持ち上げ（名前の生成）か IIFE が要り、受け入れ条件の名前保存・可読性に反する。候補 2 の emit と同じ難所なのでそちらと一緒に解き、予約しておけば後から入れても既存のコードを壊さない。
    - **オペランドでの括弧必須は、TS 側の三項演算子にも括弧が要るから。** 括弧はどちら向きの変換でもそのまま残る（D-37 の往復）。
    - **位置を制限しないのは、Sumi lint の三項演算子がどの位置にも現れるから。** 位置を制限すると lint から sugar への codemod が書けない。
    - **`curly` で文の `if` と式の `if` が字面で分かれる**: 文は必ず波括弧あり、式は必ず波括弧なし。
- **却下した代替案**:
    - **三項演算子を残し、Swift のように空白で区別する**（三項演算子の `?` は前後に空白が必須）。判断 5 により採らない。Python や YAML のインデント依存構文と同じく、好みが分かれる字句規則を言語に入れない。
    - **三項演算子を残し、後置 `?` を諦める。** 後置 `?` は使いたい（ユーザー判断）。
    - **Swift 5.9(SE-0380)のように if 式を `return`・変数の初期化・代入に限る。** 上の「位置を制限しない」理由による。
- **帰結**:
    - [spec/booleans-and-logic.md](./spec/booleans-and-logic.md) の「条件による値の選択は三項演算子で（確定 2026-08-27）」は Sumi lint の判断として残る。そこで挙げた「型の条件構文と字面が揃う」利点は sugar では失われ、値と型で構文が分かれる。入れ子の読みにくさは `else if` の連鎖で大半が解消する。
    - 構文と残る論点（JSX の冗長さ、`then` 側の入れ子の括弧）は [spec/future-syntax.md](./spec/future-syntax.md) の候補 10。
    - `curly: all` は eslint-config-typed では有効だが、oxlint preset には入っていない。oxlint 1.83.0 のネイティブ `curly` で足りるので、新規実装は要らない。

## D-62: `mut_` でない `const` が型を推論する配列・オブジェクトリテラルには `as const` を強制する

- **ステータス**: 確定（2026-09-16、ユーザー要望）。D-45 の「対象外」を改訂する。番号は、同時期に D-60（`sumi check` と他のリンタの disable コメント）と D-61（sugar の if 式）が別の PR で採番されたため D-62 とした
- **判断**:
    1. **型注釈の無い `const` 束縛で、名前が `mut_` で始まらないものは、型の推論元になる配列・オブジェクトリテラルに `as const` を付ける。** 新規ルール `readonly/require-as-const`（sumi プラグイン）。リテラルは `satisfies`、条件式の両分岐、`??` の両辺を通して探す（いずれも型をそのまま通すため）
    2. **対象外**: 型注釈のある束縛（注釈が型であり、`readonly/require-readonly-type` が検査する。`as const` は要求も禁止もしない — D-45 の「綴りを正規化しない」）、プリミティブ・テンプレートリテラル（変更可能な部分が無い）、分割代入の `const`（リテラルは束縛されず、どの名前が可変かを `as const` では言えない）、`let`（`mut_` 名にしか許されない）、呼び出しの引数・関数本体・他のリテラルの内側（引数と戻り値は注釈され、`as const` はリテラル全体に及ぶ）
    3. **`mutation/no-mutation-without-mut-prefix` は、対象の型が既に書き込みを禁じている代入・`delete` を報告しない。** その位置にはコンパイラが TS2540 / TS2542 / TS2704 を出すので、同じ指摘が二重になる
- **理由**:
    - **推論された型だけが readonly 強制の抜け穴だった。** 書かれる型は `require-readonly-type` が、引数は `prefer-readonly-parameter-types` が readonly にする。D-42 で戻り値型も書かれる。残る「型が書かれない場所」のうち、可変な型を生むのは配列・オブジェクトリテラルで、`const target = { a: 1 }` は `{ a: number }` になり、以後の `target.a = 2` をコンパイラは受け付ける
    - **D-45 はこの穴を `mut_` 側の規則に任せていた**（「破壊的操作は `mut_` 側の規則が担う」）。しかし `no-mutation-without-mut-prefix` は checker のルールで、**型に readonly が現れない限り、Sumi sugar で readonly をデフォルトにする codemod(D-3)の材料にもならない**。`as const` があれば、無注釈の束縛も注釈と同じく字面に readonly 性を持つ
    - **このリポジトリの運用の追認である。** `ts-codemod-lib` の `append-as-const` が `mut_` 以外のリテラルに `as const` を機械的に付けており([spec/future-syntax.md](./spec/future-syntax.md) の候補 9)、dogfood 対象の synstate 3 パッケージ（92 ファイル）は導入時点で違反 0 件だった。codemod はプリミティブにも付ける（免除は Sumi と同じ D-14 の `mut_` と、4.0.0 で加わった、`Mutable` / `mut_` 始まりの型や `typeof mut_x` に代入される値（注釈・`satisfies`・アロー関数の戻り値）。4.0.0 より前は `_mut_` / `draft` も免除していた）が、Sumi が要求するのは readonly に効く範囲だけ
    - **判断 3 は判断 1 の帰結。** リテラル由来の値が readonly になると、それへの書き込みはコンパイラが拒否する。checker が同じ行を重ねて報告しても情報は増えず、`sumi check` の出力で同じ誤りが 2 件に数えられる
- **帰結**:
    - `no-mutation-without-mut-prefix` の役割は「**型が書き込みを許しているのに、名前が `mut_` でない**」ケースに絞られる: `new Map()` など literal 以外から作った値、`Object.assign` / `Reflect.set`（引数が `object`）、`Readonly<Date>` の setter（mapped type はメソッドを消さない）、可変な型を返す外部 API の値、`mut_` 値の別名、そして `as` を挟んだ代入(`(t.a as number) = 3` はコンパイラが通す — 実測)。代入・`delete`・破壊的メソッドの 3 種類はどれも残る
    - 抑制の判定は**型ではなくコンパイラの診断で行う**。対象ノードの範囲に TS2540 / TS2542 / TS2704 があるときだけ報告しない。型から readonly 性を推し量ると、上の `as` のように型は readonly でもコンパイラが通す書き込みを取りこぼす
    - 破壊的メソッドは元から二重にならない: readonly 配列には `push` が無く(TS2339)、宣言元のインターフェースを引けないのでルールは報告しない
    - 適合性コーパスでは、型注釈の無いリテラルを使っていた fixture に `as const` を足した（検査対象が変わらないもの）。分割代入の元になる値だけは、`as const` にすると要素がリテラル型になり `let` への `+= 1` が型エラーになるので、型注釈にした。`no-mutation-without-mut-prefix` の fixture は、コンパイラに任せる書き込み（`compiler/2540` のみ）と、ルールが報告し続ける経路（`mut_` 値の別名、`as` を挟んだ代入）を並べる形に書き直した
    - ESLint ブリッジに対応するルールは無い（`append-as-const` は codemod であって lint ではない）

## D-63: `@sumi-expect-error-file` は「ファイルの性質としての逸脱」に使い、最初のコード行より前に置く

- **ステータス**: 確定（2026-10-21、ユーザー要望 — `@sumi-expect-error` のファイル単位版）。字面と照合は D-51 で既にあった（コーパスでは 2026-09-08、`sumi check` では 2026-09-09 から有効）ものをそのまま使い、ここでは位置付け・置き場所・報告を決める
- **判断**:
    1. **抑制の手段は 3 つで、役割で使い分ける**（D-57 の役割分担の拡張）:
        - **行マーカー `// @sumi-expect-error <id>`**: 箇所ごとの恒久的・意図的な逸脱。理由をその場に書け、レビューで見える。
        - **ファイルマーカー `// @sumi-expect-error-file <id>`**: **ファイルの性質として**そのルールが当てはまらない恒久的な逸脱。例: ts-fortress のテストは `null` を検証の入力として扱うので、`null/no-null-literal` はファイル中の何十か所にも出る。どの 1 か所も個別の理由を持たない。
        - **`sumi-suppressions.json`（D-57、未実装）**: 移行中の負債。恒久的ではなく、減っていくことを数えるためのもの。
    2. **ファイルマーカーは最初のコード行より前に置く。** その前に来てよいのはコメント（行コメント・ブロックコメント）、空行、1 行目の shebang、他のマーカーだけ。コードより後にあるものはマーカーとして扱わず、不正なマーカーとして報告する（何も抑制しない）。
    3. **件数は数えない。** ファイル中にそのルールの診断が 1 件以上あれば当たったことになり、すべて抑制される。0 件なら `unused @sumi-expect-error-file` として報告し exit 1。
    4. **報告はマーカー自身の行で行う。** unused のファイルマーカーも、不正なマーカーも `file(line)` の形で出す。
    5. **`sumi check` は不正なマーカー（書式の誤り、何にも掛からない行マーカー、コードより後のファイルマーカー）を報告して exit 1 にする。**
    6. **D-57 検討事項 7 の適用順はファイルマーカーにも当てはまる**: 行マーカーとファイルマーカーを先に適用し、残ったものを suppressions が濾す。
- **理由**:
    - **行マーカーを全行に付けるのは、ファイル単位の逸脱には過剰である。** 何十か所に同じコメントが並ぶと、個別の理由を持つ行マーカーが埋もれる。ファイルの先頭に 1 行あれば、読み手はコードを読む前にそのファイルの前提を知る。
    - **先頭に限るのは、読む向きと効く範囲を揃えるため。** コードの途中にあるファイルマーカーは「ここから下」に効くように読めるが、実際には上の行にも効く。字面が範囲を偽るのは、D-51 が `disable` 系を避けた理由（古い抑制が理由と離れて残る）と同じ種類の問題である。
    - **件数を数えないのは、件数で縛るのが suppressions の仕事だから。** ファイルの性質としての逸脱では、診断が増えても減っても意図は変わらない。件数で管理したいのは減らすべき負債で、それは D-57 の count 方式が担う。数えるファイルマーカーは suppressions をコードの中に置いたものになり、役割が重なる。
    - **不正なマーカーを黙って捨てると、利用者は理由の分からない診断を見る。** マーカーのつもりで書いたコメントが何も抑制しないなら、それは利用者の誤りであって、報告されるべきである。これまで `sumi check` はパースの問題をコーパス専用として捨てていた。
- **却下した代替案**:
    - **ファイルマーカーを廃止して行マーカーだけにする**: D-60 で synstate の 7 ファイルを行マーカーに置き換えたのは、ESLint の指示と同じ行を指すための回避策だったから（ファイルの性質ではなかった）。ts-fortress の 30 ファイルのように、本当にファイル全体が逸脱するものには向かない。
    - **位置を問わない**: 1 つ目の理由の通り、字面が効く範囲を偽る。
- **帰結**:
    - `parseMarkers` の `problems` は `{ line, message }` の構造を持つようにし、`markerLine` はファイルマーカーでも自身の行を持つ（以前は 0）。
    - `sumi check` の結果に `invalidExpectErrors` を加え、`ok` の条件に含めた。導入時点で synstate 3 パッケージと ts-fortress には不正なマーカーが無かった。

## D-64: 外から入る `any` 型の値は、`unknown` として受ける以外に使わせない

- **ステータス**: 確定（2026-12-19、ユーザー依頼 — npm の型定義から入る `any` を塞ぐ実装を依頼された）
- **背景**: `banned-syntax/no-any` は**書かれた** `any`（注釈・`as any`）しか見ない。npm パッケージの型定義（`.d.ts`）は Sumi のコードではないので `any` を書いてよく、そこから import した値は `any` 型のまま Sumi のモジュールに入る。2026-12-19 に、`.d.ts` が `any` を返す関数の結果を `number` の変数へ代入し、プロパティを読み、呼び出す例を `sumi check` にかけたところ、**どの段も何も報告しなかった**（tsc の `--strict` も通す）。ESLint ブリッジの eslint-config-typed は `@typescript-eslint/no-unsafe-*` で捕まえていたが、主エンジンの oxlint preset にはその 5 本が入っていなかった
- **判断**:
    1. **`any` 型の値は、`unknown` として受け取る以外に使ってはならない。** 受け取り方は `unknown` 型の注釈・引数・戻り値のどれでもよい（`as unknown` は主エンジンでは報告されないが、ESLint ブリッジの `total-functions/no-unsafe-type-assertion` が報告するので、境界の書き方としては注釈を使う）。新しい中立ルール ID `banned-syntax/no-any-value` で、主に次の使い方を報告する: プロパティの読み出し、呼び出し（`new` とタグ付きテンプレートのタグを含む）、配列への spread、`unknown` 型でない束縛・代入先への代入（型注釈の無い `const x = v` も、`x` が `any` になるので報告される）、`unknown` 型でない引数への受け渡し、`unknown` 型でない戻り値型の関数からの return。報告されない使い方が残ることは下の「残る穴」に書く。`===` / `!==` と `switch` の比較は `unknown` にも許される操作なので、ここでいう「使う」に含めない
    2. **強制は oxlint-tsgolint の 5 本**（`typescript/no-unsafe-argument` / `-assignment` / `-call` / `-member-access` / `-return`）で、5 つの診断コードを 1 つの中立 ID に対応させる。`no-unsafe-member-access` の `allowOptionalChaining` は `false`（`?.` は値が無いことを飛ばすだけで、読むものは `any` のまま）
    3. **値が `any` になる経路は問わない。** `require` の戻り値と、specifier が文字列でも置換の無いテンプレートリテラルでもない（`satisfies` で包んだものなど）dynamic import は、コンパイラがエラーを出さずに `any` を返す。解決できない import や、strict-ts-lib が `globalThis` に載せない名前へのアクセスは型エラーになり、その結果の error type も `any` として報告される。後者はコンパイラのエラーと二重になる。型エラーを直せば両方消えるが、`@ts-expect-error` で型エラーを抑えると error type は残るので、その値を使う各行に `@sumi-expect-error banned-syntax/no-any-value` が要る（`@sumi-expect-error` は lint 診断だけを抑制し — [README](../README.md)、`@ts-expect-error` は TypeScript の診断だけを抑制する）。解決できない import なら、`@ts-expect-error` は import の行に、マーカーは import した名前を使う行に付くので、2 つが同じ行に並ぶとは限らない。どちらの抑制も理由を書いて残すものなので、両方が要るのはそこが型の穴であることの記録として受け入れる。同じ行の上に並べるときは `@ts-expect-error` を先、マーカーを後に書く（マーカーが飛ばすのは他のリンタの next-line 指示だけで、上に置くと `@ts-expect-error` のコメント行に掛かってしまう。TypeScript の `@ts-expect-error` はコメント行を越えて次のコード行に掛かる）
    4. **`Function` 型の値の呼び出しも同じ ID で報告される。** tsgolint の `no-unsafe-call` がそう扱うためで、結果が `any` になる呼び出しなので、この規則の範囲に入れてよいと判断した
- **理由**:
    - **`any` は境界で `unknown` に変えるのが Sumi の型の境界の作法**（ts-std-forge の境界ラッパーと同じ考え方 — D-6）。外から来た値を検証せずに使える経路が残ると、Sumi のコードの中で `any` が増殖する。条件式の `any` は `strict-boolean-expressions` が既に報告するが、読み出しや代入を止めるルールは主エンジンに無かった
    - **新規実装は要らない。** tsgolint 7.0.2004 に 5 本とも揃っていて、ESLint ブリッジ側の設定（eslint-config-typed）と同じ挙動になる。dogfood 対象の synstate 3 パッケージと ts-fortress は導入時点で違反 0 件だった（ESLint で既に同じルールが効いていたため）
    - **中立 ID を 1 つにするのは、言語の規則が 1 つだから。** 5 本の分け方（代入・呼び出し・…）は typescript-eslint の実装の都合で、利用者が覚えるべき区別ではない。将来 checker へ移すときも、1 つのルールとして書き直すのが自然に見える
- **残る穴**（2026-12-19 に実測して見つかったもの。網羅ではない — 5 本は typescript-eslint の同名ルールと同じ範囲を見るので、そこで報告されない使い方はここでも報告されない）:
    - **`for…of` の反復対象**（`for (const x of v)`）。束縛される `x` も `any` になり、`x` を使う側は 5 本が報告するが、反復そのもの（`v` が反復可能でなければ実行時に TypeError）は報告されない。`unknown` に対してはコンパイルエラーになる
    - **オブジェクトへの spread を `unknown` で受けるとき**（`const o: unknown = { ...v }`）。`{ ...v }` 自体が `any` になるので、`unknown` 以外の型で受ければ代入として報告されるが、`unknown` で受けると何も報告されない。`unknown` の spread はコンパイルエラーになる
    - **算術・関係・単項の演算子のオペランド**（`v * 2`、`v < 1`、`-v`）。`unknown` に対してはコンパイルエラーになる
    - **readonly 配列の型へ渡る配列リテラルの要素**（`const xs: readonly number[] = [v]`、`readonly number[]` を受ける引数への `[v]`、`new Map<string, number>([['a', v]])`）。可変の配列型への代入と、関数からの直接の `return [v]` は報告される。Sumi では配列の型が readonly なので、ふつうの書き方で当たる穴である
    - **`yield v`**。`no-unsafe-return` は `return` とアロー関数の本体しか見ない
    - **`any` を渡してくるコールバックの引数**（型定義が `(cb: (data: any) => void)` のとき、`(data: number) => …` と書く）。引数に具体的な型を書いても何も報告されない。イベントハンドラや JSON の reviver で、外の `any` が入ってくるいちばん多い経路である
    - **型引数の中の `any` を readonly の型で受けるとき**（`any[]` を `readonly string[]` の変数や引数で受ける、`Set<any>` / `Map<string, any>` を `ReadonlySet<string>` / `ReadonlyMap<string, number>` で受ける）。代入と引数では、5 本は型引数の `any` を同じ型（`any[]` から `string[]`）へ渡るときにしか報告しない。return では `any[]` を `readonly string[]` として返すのは報告されるが、`Set` / `Map` を readonly の型として返すのは報告されない
    - 以上は、値が `any` かどうかを型から聞いてノードの種類で報告する checker のルールで塞げる見込み（確度 中）。ESLint ブリッジの 5 本（typescript-eslint）も同じ規則の実装なので、同じく報告しない見込みである
    - **テンプレートリテラルへの埋め込み**（`` `${x}` ``）は穴とは別扱いにする。`unknown` の埋め込みも TypeScript は受け付け、`restrict-template-expressions` なら報告するが、`any` だけを禁じる設定が無く、オブジェクトの埋め込みまで禁じることになる。それは暗黙の文字列化を禁じるかどうかという別の判断なので、ここでは入れない
- **対象外**: `no-unsafe-function-type`（`Function` 型の禁止）、`no-unsafe-unary-minus`、`no-unsafe-enum-comparison`、`no-unsafe-declaration-merging` は `any` の伝播ではないので、この判断には含めない（それぞれ要否を別に決める）
- **帰結**:
    - 適合性コーパスに `banned-syntax/no-any-value` を足した。npm の型定義の代わりに、ルールのディレクトリに `untyped-package.d.mts`（エンジンは読まず、tsc は `skipLibCheck` で通す）を置き、そこから import した値で 5 本を 1 つずつ踏む
    - 既存の fixture のうち、値が `any` になる 6 ファイル（判断 3 の例。型エラーによるものが 4 つ、`require` と dynamic import が 2 つ）にこの ID のマーカーを足した。1 行に複数のルールが当たるところでは同じマーカーが重なる（コーパスは件数で照合する）。このうち `no-new-array/invalid/through-global-object.mts` と `no-internal-module-import/invalid/dynamic-import-specifier.mts` は ESLint ブリッジの既知の食い違い（`knownDivergences`）でファイルごと照合から外れているので、ブリッジ側ではこの ID も照合されない
    - `sumi check` と同じ検査を利用者の ESLint / oxlint の設定から外すための表（`eslint-rules-by-rule-id.mts` から作る `eslintConfigOffForSumiCheck` と `oxlint-config-off.json` — D-46）に 5 本を載せた。それを自分の設定に足したプロジェクトでは、ESLint と oxlint が同じ指摘を重ねない
    - [spec/classes.md](./spec/classes.md) の「残る不健全性」のうち、`any` の伝播は上の「残る穴」を除いて塞がる。型アサーションは `banned-syntax/no-unsafe-type-assertion`、配列の共変性は未対応
