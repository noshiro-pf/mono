# 適合性コーパスの設計(Phase 0)

エンジン非依存の言語適合性テスト資産の形式定義。[implementation-plan.md](./implementation-plan.md) Phase 0 の成果物で、Phase 1(ESLint preset)・Phase 2（専用チェッカー）・Sumi refined が**同じフィクスチャ**で検証される。エンジン乗り換え時の同値性ゲートを兼ねる。

## 設計原則

1. **フィクスチャはエンジンに依存しない。** 期待する診断は ESLint のルール名ではなく、この言語の**中立ルール ID**（後述）で書く。エンジンごとの対応（中立 ID → ESLint ルール名 / tsc エラーコード / 将来のチェッカー診断コード）は runner 側のマッピング 1 箇所に集約し、[enforcement-map.md](./enforcement-map.md) と同期させる。
2. **期待診断は行アンカーのインラインマーカーで書く**（sidecar の JSON に行番号を書く方式は編集で番号がずれるため不採用）。
3. **1 フィクスチャ 1 論点。** 検査対象のルール以外の違反を含めない（valid 側は素の言語で合法、invalid 側はマーカーの診断**だけ**が出ることを runner が検証する — 余計な診断もエラー）。例外は、検査対象の書き方そのものが生む付随の診断で、書き方を変えると検査対象が変わるもの（型エラーになる式の `compiler/<code>`、その式の値が `any` になることによる `banned-syntax/no-any-value` — D-64）。これはマーカーを付けて残し、fixture のコメントで理由を書く。
4. フィクスチャは自己完結したモジュール。prelude(ts-data-forge)からの import は可。

## ディレクトリ構造

```text
fixtures/
  <spec-area>/            spec ファイル名に対応(banned-syntax, mutation, readonly, null, boolean, modules, functions, exceptions, classes, jsx, compiler)
    <rule-id>/            中立ルール ID の末尾セグメント
      valid/*.mts         診断ゼロであるべきコード
      invalid/*.mts       マーカーどおりの診断が出るべきコード
```

## 中立ルール ID

`<spec-area>/<rule>` の形式。例:

- `banned-syntax/no-var`、`banned-syntax/no-loose-equality`、`banned-syntax/no-enum`
- `mutation/no-let-without-mut-prefix`、`mutation/no-mutation-without-mut-prefix`
- `readonly/require-readonly-parameter`、`readonly/require-readonly-type-declaration`
- `null/no-null-literal`、`null/no-null-in-declaration`
- `boolean/strict-logical-operands`、`boolean/no-expression-statement-logical`
- `modules/require-extension`、`modules/no-default-export`
- `compiler/<tsc エラーコード>`(compilerOptions 固定に由来する診断は tsc コードをそのまま名前空間 `compiler/` で参照: 例 `compiler/2532`)

ID の一覧と各エンジンへの対応は runner のマッピングファイルが単一の真実になる（enforcement-map.md はその文書ビュー）。

## 期待診断マーカー

```ts
// @sumi-expect-error banned-syntax/no-var
var x = 1;

// 同一行に複数の診断が出る場合はマーカーを重ねる
// @sumi-expect-error banned-syntax/no-loose-equality
// @sumi-expect-error boolean/strict-logical-operands
const b = a == c && n;
```

- マーカーは**直後の 1 行**に適用される。ただし直後が他のリンタの next-line 指示（`eslint-disable-next-line` / `oxlint-disable-next-line`）ならそれを飛ばす（D-60）。ESLint の指示と同じ行を指すには、マーカーを指示の上に書く。
- オプションでメッセージ部分文字列を検証できる: `// @sumi-expect-error null/no-null-literal "use undefined"`
- ファイル全体に対する診断（モジュール形式の違反など）は `// @sumi-expect-error-file <rule-id>` で表す。最初のコード行より前（コメント・空行・shebang・他のマーカーの間）に置き、コードより後にあるものはマーカーの誤りとして報告される（D-63）。ファイル中のどの行の診断にも当たり、件数は数えない。
- 語形は `@ts-expect-error` に揃えている（D-51、2026-09-08 に `@sumi-expect` から改名）。コーパス内では**抑制ではなく期待の表明**で、出なければ失敗・余分に出ても失敗。~~ユーザーコードでの抑制コメントとして同じ形を採用するかは D-51 の将来項目。~~ → **ユーザーコードでも採用済み(2026-09-09)**: `sumi check` は当たったマーカーの lint 診断を抑制し、当たらなかったマーカーを `unused @sumi-expect-error` として報告する。字面も意味論も同じなので**パーサは 1 つ**（`@sumi-lang/oxlint-config` の `expect-error-markers.mts`）をコーパスと共有している。コーパス側との違いは、余分な診断がコーパスでは失敗になるのに対し、`sumi check` では単にその診断が報告される点だけ。
- 1 つの中立 ID に複数のエンジンルールが対応するもの（`banned-syntax/no-any-value` など — D-64）は、1 行に同じ ID の診断が複数出ることがある。**コーパスはマーカーを件数として照合する**ので、同じマーカーを出る数だけ重ねる。一方 `sumi check` では 1 つのマーカーがその行のその ID の診断をすべて抑制するので、ユーザーコードでは 1 つで足り、重ねた 2 つ目以降は unused にもならない。
- ユーザーコードで `@ts-expect-error` と並べるときは、`@ts-expect-error` を先、マーカーを後に書く。マーカーが飛ばすのは他のリンタの next-line 指示だけなので、上に置くと `@ts-expect-error` のコメント行に掛かる（D-64 の判断 3）。
- `compiler/<code>` のマーカーはコーパス専用。`sumi check` の抑制は lint 診断だけが対象（コンパイラエラーには `@ts-expect-error` がある）なので、ユーザーコードに書くと unused と報告される。
- `valid/` 配下のファイルはマーカーを含んではならない（runner が検証）。

## runner の契約（Phase 1 で実装）

1 つの fixture ファイルに対し、対象エンジン（Phase 1: 固定 compilerOptions の tsc + subset ESLint preset / Phase 2: 専用チェッカー）を実行し:

- 出た診断の集合を中立 ID へ正規化し、マーカーの集合と**完全一致**することを検査する（過不足ともエラー）。
- `valid/` は診断ゼロ。
- マーカー構文の整合（未知のルール ID、`valid/` 内のマーカー等）自体も検査する。

複数エンジンが有効な期間（ESLint → 専用チェッカーの移行中）は、**両エンジンで同じ結果になること**を CI で検証する — これが移植の同値性ゲート。

実装（2026-09-16 時点）: `conformance/test/engine.test.mts` が oxlint preset(D-43)+ checker(D-55)+ native tsc を合わせてマーカーと完全一致で照合し、`conformance/test/eslint-bridge.test.mts` が ESLint preset（ブリッジ）を、対応表に ESLint ルールがある中立 ID に限って照合する。ブリッジは主エンジンと別の preset なので完全な同値にはなっておらず、食い違いはテスト内の `knownDivergences` に理由付きで列挙している（一致したら外さないと失敗する）。

## 収集の優先順位

1. 仕様の `確定` 項目のうち enforcement-map で ✅/🔧/⏻ のもの（既存ルールの挙動を仕様として固定する意味がある）。
2. 🆕（新規実装）項目 — 実装前にフィクスチャを書くこと自体が仕様の曖昧さ検出になる(TDD)。
3. `提案`/`未定` 項目はフィクスチャを書かない（仕様確定を待つ）。

整備状況の単一の真実は `languages/sumi/conformance/src/rule-ids.mts`（登録された中立 ID = フィクスチャ整備済みルール）。enforcement-map への列追加は表の churn が大きいため採らない。

## 運用上の注意

- **fixture はリポジトリ全体の品質ゲートから除外が必要**: invalid フィクスチャは意図的に違反コードを含むため、リポジトリ自身の ESLint / tsc の対象にしてはならない。**Prettier からも除外する必要がある**（例: `<T,>` のフィクスチャをフォーマッタが書き換えると検査対象が消える。Prettier の ignore はルートの `.prettierignore` のみ有効 — CLAUDE.md 参照）。cspell はディレクティブで個別対応可。
- 置き場所は CI diff ゲートとの相互作用がある: ルート `docs/` と `**.md` は code-checks ゲートの ignore 対象のため、**docs 配下に置くとフィクスチャ変更で型チェック系 CI が走らない**。runner と同じワークスペースメンバー内に置くのが安全（→ 置き場所の決定は未確定、下記）。

## 確定事項(2026-08-28)

- **置き場所**: 言語開発用トップレベル `languages/` 配下の `languages/sumi/conformance/`（D-8 改訂。仮名、言語名決定後にリネーム）。ワークスペースメンバー。実体は [#1707](https://github.com/noshiro-pf/mono/pull/1707)。
- **fixtures はルート `.prettierignore` で除外**し byte-for-byte 保存(D-9)。
- **Phase 1 の subset preset は独立パッケージ**(D-10)。
