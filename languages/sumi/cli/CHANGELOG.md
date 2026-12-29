# @sumi-lang/cli

## 0.1.19

### Patch Changes

- Updated dependencies [709cf89]
    - ts-data-forge@15.1.2
    - @sumi-lang/checker@0.0.17
    - @sumi-lang/oxlint-config@0.1.19

## 0.1.18

### Patch Changes

- @sumi-lang/checker@0.0.16
    - @sumi-lang/oxlint-config@0.1.18
    - ts-data-forge@15.1.1

## 0.1.17

### Patch Changes

- Updated dependencies [eb9be0c]
    - ts-data-forge@15.1.1
    - @sumi-lang/checker@0.0.16
    - @sumi-lang/oxlint-config@0.1.17

## 0.1.16

### Patch Changes

- @sumi-lang/oxlint-config@0.1.16
    - @sumi-lang/checker@0.0.15
    - ts-data-forge@15.1.0

## 0.1.15

### Patch Changes

- Updated dependencies [0f38111]
    - ts-data-forge@15.1.0
    - @sumi-lang/checker@0.0.15
    - @sumi-lang/oxlint-config@0.1.15

## 0.1.14

### Patch Changes

- Updated dependencies [e68e601]
- Updated dependencies [6f38584]
- Updated dependencies [38a2075]
- Updated dependencies [d92c572]
- Updated dependencies [6790e63]
- Updated dependencies [e6a4dac]
- Updated dependencies [745a60e]
- Updated dependencies [8f59370]
- Updated dependencies [e45e274]
- Updated dependencies [7f9658b]
    - ts-data-forge@15.0.1
    - @sumi-lang/checker@0.0.14
    - @sumi-lang/oxlint-config@0.1.14

## 0.1.13

### Patch Changes

- @sumi-lang/checker@0.0.13
    - @sumi-lang/oxlint-config@0.1.13
    - ts-data-forge@15.0.0

## 0.1.12

### Patch Changes

- Updated dependencies [e9340d0]
- Updated dependencies [a6d03ea]
- Updated dependencies [e7b459f]
- Updated dependencies [d5640ce]
    - ts-data-forge@15.0.0
    - @sumi-lang/checker@0.0.13
    - @sumi-lang/oxlint-config@0.1.12

## 0.1.11

### Patch Changes

- Updated dependencies [931ba22]
    - ts-data-forge@14.13.0
    - @sumi-lang/oxlint-config@0.1.11
    - @sumi-lang/checker@0.0.12

## 0.1.10

### Patch Changes

- Updated dependencies [7b52a2d]
    - ts-data-forge@14.12.1
    - @sumi-lang/checker@0.0.11
    - @sumi-lang/oxlint-config@0.1.10

## 0.1.9

### Patch Changes

- Updated dependencies [39ac703]
    - ts-data-forge@14.12.0
    - @sumi-lang/oxlint-config@0.1.9
    - @sumi-lang/checker@0.0.10

## 0.1.8

### Patch Changes

- Updated dependencies [36ffebb]
- Updated dependencies [23bfcbe]
    - ts-data-forge@14.11.1
    - @sumi-lang/checker@0.0.9
    - @sumi-lang/oxlint-config@0.1.8

## 0.1.7

### Patch Changes

- @sumi-lang/oxlint-config@0.1.7
    - ts-data-forge@14.11.0
    - @sumi-lang/checker@0.0.8

## 0.1.6

### Patch Changes

- Updated dependencies [e9420e9]
- Updated dependencies [a48864f]
- Updated dependencies [1f78470]
- Updated dependencies [d567a6a]
    - ts-data-forge@14.11.0
    - @sumi-lang/checker@0.0.8
    - @sumi-lang/oxlint-config@0.1.6

## 0.1.5

### Patch Changes

- Updated dependencies [eb65772]
- Updated dependencies [5618786]
- Updated dependencies [c53c17d]
- Updated dependencies [86c41cb]
- Updated dependencies [b7a2d57]
- Updated dependencies [a5235cf]
    - ts-data-forge@14.10.2
    - @sumi-lang/checker@0.0.7
    - @sumi-lang/oxlint-config@0.1.5

## 0.1.4

### Patch Changes

- Updated dependencies [ad2df6c]
    - ts-data-forge@14.10.1
    - @sumi-lang/checker@0.0.6
    - @sumi-lang/oxlint-config@0.1.4

## 0.1.3

### Patch Changes

- @sumi-lang/checker@0.0.5
    - @sumi-lang/oxlint-config@0.1.3
    - ts-data-forge@14.10.0

## 0.1.2

### Patch Changes

- @sumi-lang/checker@0.0.5
    - @sumi-lang/oxlint-config@0.1.2
    - ts-data-forge@14.10.0

## 0.1.1

### Patch Changes

- @sumi-lang/checker@0.0.5
    - @sumi-lang/oxlint-config@0.1.1
    - ts-data-forge@14.10.0

## 0.1.0

### Minor Changes

- 9d31620: `sumi check` now reports an `oxlint-disable`, `oxlint-disable-line` or `oxlint-disable-next-line` comment that silences a rule of the Sumi preset, and fails on it: one that names no rule, or names a rule whose last segment is a preset rule's name (oxlint matches by that segment alone, so `foo/no-throw` silences `sumi(no-throw)`). Such a comment answered a Sumi diagnostic without `@sumi-expect-error`, which is meant to be the only way to (D-60). A comment naming only other rules is left alone. `@sumi-lang/oxlint-config` exports the scan as `findSumiSilencingDirectives`.

### Patch Changes

- Updated dependencies [9d31620]
- Updated dependencies [7f3e173]
    - @sumi-lang/oxlint-config@0.1.0
    - ts-data-forge@14.10.0
    - @sumi-lang/checker@0.0.5

## 0.0.8

### Patch Changes

- @sumi-lang/oxlint-config@0.0.8
    - @sumi-lang/checker@0.0.4
    - ts-data-forge@14.9.0

## 0.0.7

### Patch Changes

- Updated dependencies [079cb28]
    - ts-data-forge@14.9.0
    - @sumi-lang/checker@0.0.4
    - @sumi-lang/oxlint-config@0.0.7

## 0.0.6

### Patch Changes

- 26a1f5f: `@sumi-expect-error-file` now has to stand before the first code line (D-63): only comments, blank lines, a shebang and other markers may precede it. One placed below code is reported as an invalid marker and suppresses nothing, because it would read as covering only the lines after it.

    `sumi check` now reports every comment that looks like a marker but is not one — malformed, applying to nothing, or a misplaced file-scoped marker — and fails on it; it used to drop them silently, leaving the diagnostic they meant with no word about why. An unused file-scoped marker is reported on its own line instead of line 0. `parseMarkers` returns its `problems` as `{ line, message }` and gives a file-scoped marker its own `markerLine`.

- Updated dependencies [f89dc57]
- Updated dependencies [d1ae3cf]
- Updated dependencies [26a1f5f]
- Updated dependencies [6eb1699]
    - ts-data-forge@14.8.0
    - @sumi-lang/oxlint-config@0.0.6
    - @sumi-lang/checker@0.0.3

## 0.0.5

### Patch Changes

- 0dd92aa: Enforce `import type` for type-only imports (D-59), the inline form for
  imports mixing values and types, and braces on every statement body (D-61).

    The preset now enables `typescript/no-import-type-side-effects` and
    `typescript/consistent-type-imports` (`prefer: "type-imports"`,
    `fixStyle: "inline-type-imports"`), both reported as
    `modules/require-import-type`: under `verbatimModuleSyntax`,
    `import { type X } from 'm'` is emitted as `import {} from 'm'`, the side-effect
    import the preset already bans. `import/no-duplicates` (`preferInline: true`,
    reported as `modules/no-duplicate-import`) keeps one statement per module, so a
    mixed import is `import { bar, type Foo }` rather than a separate
    `import type`. It also enables `curly: "all"` (`boolean/require-braces`), which
    keeps a statement `if` visibly apart from Sumi sugar's `if (c) a else b`
    expression.

    The ESLint off fragment turns off `curly`,
    `@typescript-eslint/no-import-type-side-effects` and `import-x/no-duplicates`.

- Updated dependencies [9cfb401]
- Updated dependencies [0dd92aa]
    - @sumi-lang/checker@0.0.2
    - @sumi-lang/oxlint-config@0.0.5
    - ts-data-forge@14.7.1

## 0.0.4

### Patch Changes

- be1da31: Stop `sumi check` from obeying ESLint's disable comments, and let
  `@sumi-expect-error` sit above one.

    oxlint reads `eslint-disable*` comments by default and matches them by rule
    name alone, so `// eslint-disable-next-line total-functions/no-unsafe-type-assertion`
    silenced `typescript/no-unsafe-type-assertion` as well. A comment written
    for ESLint went past the one guarantee `@sumi-expect-error` exists for: a
    marker nothing answers fails. The preset now sets
    `respectEslintDisableDirectives: false`.

    A line both engines report then needs both comments, and ESLint's applies
    only to the line right after it. A marker therefore skips over an
    `eslint-disable-next-line` or `oxlint-disable-next-line` line beneath it and
    applies to the code after that. Any other comment line is still the line a
    marker applies to, because a diagnostic can sit on a comment (`// @ts-ignore`).
    An unused marker is reported on its own line, which is no longer always the
    line above the code.

- Updated dependencies [be1da31]
    - @sumi-lang/oxlint-config@0.0.4
    - @sumi-lang/checker@0.0.1
    - ts-data-forge@14.7.1

## 0.0.3

### Patch Changes

- Updated dependencies [6e23aed]
    - ts-data-forge@14.7.1
    - @sumi-lang/checker@0.0.1
    - @sumi-lang/oxlint-config@0.0.3

## 0.0.2

### Patch Changes

- 003c848: Adopt `@sumi-expect-error` in `sumi check`, with `@ts-expect-error` semantics.

    The marker existed only inside the conformance corpus, where it states the
    diagnostic a fixture must produce. On user code `sumi check` did not read it
    at all: it suppressed nothing, and — the half that matters — it reported
    nothing when the diagnostic it names had stopped appearing. D-51 chose the
    spelling precisely so the two would behave alike, and left adopting it for
    user code open; this closes that.

    `sumi check` now suppresses the lint diagnostic a marker names on the line it
    applies to, and reports `unused @sumi-expect-error` (exit 1) for a marker
    nothing answered. That is what separates it from an `oxlint-disable` comment,
    which goes stale silently once the code around it is fixed.

    Both engines are covered in one pass — the oxlint preset and the type-aware
    checker (D-54) report into the same neutral vocabulary, and which of them
    answered a marker is not something the marker can say.

    Only lint diagnostics are covered. A compiler error already has
    `@ts-expect-error`, which TypeScript checks for staleness the same way, and
    two comments for one job would only raise the question of which one applies.

    The parser moves from `@sumi-lang/conformance` to `@sumi-lang/oxlint-config`
    so that the corpus and the CLI share one implementation — one spelling and one
    meaning cannot survive two parsers. The neutral-ID normalization (`toRuleId`)
    moves with it for the same reason; it was a private helper in the corpus test.

- Updated dependencies [003c848]
    - @sumi-lang/oxlint-config@0.0.2

## 0.0.1

### Patch Changes

- Updated dependencies [9c21467]
    - ts-data-forge@14.7.0
    - @sumi-lang/oxlint-config@0.0.1
