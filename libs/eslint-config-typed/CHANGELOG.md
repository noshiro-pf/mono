## [5.8.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.8.3...v5.8.4) (2026-08-09)

## 7.16.2

### Patch Changes

- 4f942dd: Update dependencies
- 709cf89: Ship the license notices of code taken from elsewhere, under `third-party/`:
  `eslint-config-typed` those of `eslint-plugin-total-functions`,
  `eslint-plugin-tree-shakable` and `eslint-plugin-strict-dependencies`, which its
  plugins were forked from; `eslint-plugin-ts-restrictions` ESLint's, whose
  `no-restricted-syntax` schema its rule copies; and `ts-data-forge` that of
  `fast-deep-equal`, which `fastDeepEqual` was forked from. Each is the upstream
  license text, copied verbatim.
- Updated dependencies [4f942dd]
- Updated dependencies [709cf89]
    - eslint-plugin-ts-restrictions@1.0.7
    - ts-data-forge@15.1.2

## 7.16.1

### Patch Changes

- a6eefd8: Turn off the rules whose reports another enabled rule already makes, so a violation is reported once and a suppression names one rule: the `vitest/padding-around-*` and `jest/padding-around-*` rules and `playwright/consistent-spacing-between-blocks` (covered by `@stylistic/padding-line-between-statements`), `n/prefer-node-protocol`, `import-x/no-anonymous-default-export`, `math/prefer-number-is-safe-integer`, `array-func/prefer-flat`, `security/detect-new-buffer`, `security/detect-eval-with-expression`, `security/detect-non-literal-require`, `promise/no-return-wrap`, `promise/no-multiple-resolved`, `functional/prefer-property-signatures`, `consistent-this`, `@typescript-eslint/no-invalid-this`, `@typescript-eslint/prefer-for-of`, and `unicorn/prefer-string-starts-ends-with`, `unicorn/prefer-array-from-map`, `unicorn/prefer-math-abs`, `unicorn/no-static-only-class`, `unicorn/no-this-assignment`, `unicorn/no-unnecessary-boolean-comparison`, `unicorn/no-useless-coercion`, `unicorn/no-useless-template-literals`, `unicorn/no-unnecessary-await` and `unicorn/prefer-then-catch`. Each rule's comment names the rule that covers it. An `eslint-disable` comment that names one of these rules is now reported as unused for that rule: drop the name, and name the covering rule instead where that rule now reports the line.

    The `@link` on `prefer-arrow-functions/prefer-arrow-functions` in the rule types now leads to the plugin's repository; the plugin publishes a URL to a repository that does not exist.

- Updated dependencies [076cc43]
- Updated dependencies [7fccf39]
- Updated dependencies [076cc43]
    - eslint-rule-forge@0.14.0
    - ts-type-forge@9.2.8
    - eslint-plugin-vitest-coding-style@1.0.4
    - eslint-plugin-immer-coding-style@1.0.4
    - eslint-plugin-react-coding-style@1.0.4
    - eslint-plugin-synstate@0.8.1
    - eslint-plugin-synstate-dom-a11y@1.0.4
    - eslint-plugin-ts-restrictions@1.0.6
    - eslint-plugin-ts-ui-restrictions@1.0.5

## 7.16.0

### Minor Changes

- 839a0d8: eslint-plugin-synstate gains `no-aria-string-conversion`, which reports an
  `aria-*` value whose last step is only a conversion to a string (`String(x)`,
  `x.toString()`, `map(String)`, `x ? 'true' : 'false'`): synstate-dom writes a
  boolean on an `aria-*` attribute as `"true"` or `"false"` and a number through
  `String` itself. It is in the `synstate-dom` preset, and eslint-config-typed's
  `eslintConfigForSynstateDom` turns it on.
- 1bfcc20: eslint-plugin-synstate gains `no-unfocusable-focus-handler`, which reports
  `onFocus` / `onBlur` on an intrinsic element that cannot take the focus itself
  and suggests the bubbling `onFocusIn` / `onFocusOut`: synstate-dom binds the
  DOM's `focus` and `blur` events, which do not bubble, so on a wrapper they never
  run. It is for synstate-dom code alone, so it is not in `recommended` but in a
  new `synstate-dom` preset (`eslintPluginSynstate.configs['synstate-dom']`).

    eslint-config-typed's `eslintConfigForSynstateDom` turns it on, and
    eslint-config-typed now depends on eslint-plugin-synstate, registered as
    `synstate`.

### Patch Changes

- d0cb7aa: `prefer-assert-is-true-over-assert` and
  `prefer-assert-is-false-over-assert-not-ok` fix `assert(X)`, `assert.isOk(X)`,
  `assert.ok(X)`, `assert.isNotOk(X)` and `assert.notOk(X)` only when `X` is a
  boolean at every layer of its type wrappers; any other operand is reported under
  a message that asks for the assertion meant (`assert.isDefined(X)`,
  `assert.isUndefined(X)`, …), since `assert.ok(X)` passes for any truthy `X` and
  `assert.isTrue(X)` for `true` alone:
  the rewrite of `assert(el)` with `el: T | undefined` made a passing test fail,
  or one that did not compile.
  `prefer-assert-is-false-over-negated-assert-is-true` and
  `prefer-assert-is-true-over-negated-assert-is-false` report `assert.isTrue(!X)`
  / `assert.isFalse(!X)` only when `X` is a boolean:
  on any other, `!X` is already a strict boolean. The four rules read type
  information now; without it (another parser, or no project) the first two write
  no fix and report under the message that asks for the assertion meant, and the
  negation rules report nothing, rather than throw. A call with no operand
  (`assert.ok()`), which the type checker reports, is left alone.
- 5052026: `no-expect-to-strict-equal` leaves `expect(x).toStrictEqual(y)` alone when
  either side refers to Vitest's `expect`, or reads a member named `expect`, other
  than to call it, as an asymmetric matcher does (`expect.any(Date)`,
  `v.expect.arrayContaining([1])`, `ctx.expect.any(Date)`, a helper handed
  `expect`): only `toStrictEqual` understands the matcher, and the rewrite to
  `assert.deepStrictEqual` type-checked and failed. A call `expect(…)`, a property
  key spelled `expect` and a binding that shadows it are still fixed.
- Updated dependencies [d0cb7aa]
- Updated dependencies [8c46d7d]
- Updated dependencies [5052026]
- Updated dependencies [290de0c]
- Updated dependencies [7ead3ad]
- Updated dependencies [839a0d8]
- Updated dependencies [1bfcc20]
- Updated dependencies [eb9be0c]
    - eslint-plugin-vitest-coding-style@1.0.3
    - eslint-rule-forge@0.13.0
    - eslint-plugin-ts-restrictions@1.0.5
    - eslint-plugin-synstate@0.8.0
    - ts-data-forge@15.1.1
    - eslint-plugin-immer-coding-style@1.0.3
    - eslint-plugin-react-coding-style@1.0.3
    - eslint-plugin-synstate-dom-a11y@1.0.3
    - eslint-plugin-ts-ui-restrictions@1.0.4

## 7.15.0

### Minor Changes

- b5b0d08: The `synstate-dom-a11y/` rules, jsx-a11y's rules reading an attribute bound to synstate-dom's `constant(x)` as bound to `x`, move into a plugin of their own, `eslint-plugin-synstate-dom-a11y`, which this package depends on and registers under `synstate-dom-a11y` as before; the rule ids and `eslintConfigForSynstateDom` are unchanged. The plugin is exported as `eslintPluginSynstateDomA11y`, and `withSynstateDomConstants` is re-exported from it.

### Patch Changes

- bb5158d: Update `eslint-plugin-import-x` to 4.18.0 and turn off its new rules (`avoid-barrel-files`, `avoid-importing-barrel-files`, `avoid-namespace-import`, `avoid-re-export-all`). `import-x/extensions` no longer checks an import written with `.js` or `.jsx`, which 4.18.0 would otherwise report even where it names a `.ts` / `.tsx` module; such an import of a real JavaScript file or a package subpath, which 4.17 reported, is accepted too
- Updated dependencies [f785bd5]
    - eslint-rule-forge@0.12.0
    - eslint-plugin-immer-coding-style@1.0.2
    - eslint-plugin-react-coding-style@1.0.2
    - eslint-plugin-synstate-dom-a11y@1.0.1
    - eslint-plugin-ts-restrictions@1.0.4
    - eslint-plugin-ts-ui-restrictions@1.0.3
    - eslint-plugin-vitest-coding-style@1.0.2

## 7.14.1

### Patch Changes

- 0208c99: `total-functions/no-hidden-type-assertions` looks into the constraint and default of a type parameter that an inner signature or `infer` type declares. On the return type side it reports `f<Foo>()` for `declare function f<T>(): <U extends T>() => U` (and `<U = T>() => U`, and `Foo extends infer U extends T ? U : never`), whose inner type parameter has no value parameter to infer it from and so falls back to `T`. A returned function that hands back what its caller passes, `<U extends T>(u: U) => U`, still passes. On the value parameter side, `f<string>(<U extends string>(u: U) => {})` for `declare function f<T>(cb: <U extends T>(u: U) => void): T` is no longer reported, since the argument ties `T` down.
- 537d770: `synstate-dom-a11y/no-autofocus` reports synstate-dom's `autofocus`, the DOM
  property's spelling, as `jsx-a11y/no-autofocus` reports React's `autoFocus`:
  `<input autofocus />` was never reported. No other jsx-a11y rule compares a name
  it has built in with React's spelling exactly.

    `synstate-dom-a11y/prefer-tag-over-role` no longer reports an SVG element given
    a role, such as `<g role={constant('button')}>` or
    `<svg role={constant('img')}>`:
    the HTML tag it asked for cannot stand inside an `<svg>`. An HTML element given
    a role is reported as before.

## 7.14.0

### Minor Changes

- d5ff4f6: The `vitest-coding-style/*`, `react-coding-style/*` and `immer-coding-style/*`
  rules are now also published on their own, for projects that want them without
  the third-party ESLint plugins this package depends on:
  `eslint-plugin-vitest-coding-style`, `eslint-plugin-react-coding-style` and
  `eslint-plugin-immer-coding-style`. This package depends on them and exports the
  same plugin objects under the same names, registered under the same ids, so a
  config needs no change. Each now also carries a `recommended` preset
  (`configs.recommended`), which this package's own configs do not use.

    The forked plugins (`total-functions`, `tree-shakable`, `strict-dependencies`)
    stay in this package only. `strict-dependencies/strict-dependencies` gains a
    `meta.docs.description`, and `tree-shakable/import-star`'s description reads
    "Forbid" for "Forbits".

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
- Updated dependencies [b494544]
    - ts-data-forge@15.0.1
    - eslint-plugin-immer-coding-style@1.0.1
    - eslint-plugin-react-coding-style@1.0.1
    - eslint-plugin-ts-restrictions@1.0.3
    - eslint-plugin-ts-ui-restrictions@1.0.2
    - eslint-plugin-vitest-coding-style@1.0.1

## 7.13.0

### Minor Changes

- bc7bd89: `ts-ui-restrictions/require-ime-guard` checks Escape too, under the new message id `missingImeGuardOnEscape`: the Escape that cancels an input method's conversion closes a dialog or drops an edit just as the confirming Enter submits. The new `keys` option (default `["Enter", "Escape"]`) turns either off. The rule now also follows a key read into a `const` (`const key = event.key; key === 'Enter'`) and sees `includes` / `has` on a literal array or `Set`, or a `const` bound to one, that holds the key (`['Enter', ' '].includes(event.key)`). A guard function imported by name or through a namespace is matched by the name its module exports, so `import { isImeKeyDown as imeKey }` counts and another export imported as `isImeKeyDown` does not; an import of `default`, a local declaration and a method (`keys['isImeKeyDown'](event)` included) are matched by the name they are called by. A `guardFunctions` entry that named a renamed import by its local name (`imeKey` above) no longer matches it; name the export instead. A `const` bound to the event or to a member chain on it (`const native = event.nativeEvent`) is read as what it names, on the key's side and the guard's. A `new Set` counts only when `Set` is the standard one, not a value the file declares or imports. An optional chain in a guard's argument (`isImeKeyDown(event?.nativeEvent)`), inside a type wrapper or not, is read through.
- 3b80d7c: `ts-restrictions/jsx-boolean-logical-operands` and `ts-restrictions/require-ime-guard-on-enter` move to a plugin of their own, `eslint-plugin-ts-ui-restrictions`, as `ts-ui-restrictions/jsx-boolean-logical-operands` and `ts-ui-restrictions/require-ime-guard` (it checks Escape as well as Enter). `ts-restrictions` keeps the rules about TypeScript code in general; the new plugin holds those about code that runs a user interface. This package depends on the new one, registers it under `ts-ui-restrictions`, exports it as `eslintPluginTsUiRestrictions`, and turns both rules on through the new `eslintTsUiRestrictionsRules`, as it turned them on before.

    The old ids stay registered until the next major, deprecated and off in the presets, so that a config or an `eslint-disable` comment naming one still loads; rename them to the new ids. A config that sets an old id to `error` runs the rule twice. In a config typed with `defineKnownRules` or `EslintTsRestrictionsRules`, an old id accepts only `0`, as every deprecated rule does: one that sets it to `'off'` or gives it options no longer type-checks until it names the new id.

### Patch Changes

- 82d252e: The description of `ts-data-forge/prefer-is-record-and-has-key` in the rule types names `Reflect.has(obj, key)`, which the rule now reports on a plain record.
- aa9c9a3: The documentation of the `ts-data-forge/prefer-range-for-loop` rule type says the rule offers suggestions.
- Updated dependencies [3b80d7c]
- Updated dependencies [82d252e]
- Updated dependencies [eb39008]
    - eslint-rule-forge@0.11.0
    - ts-type-forge@9.2.7
    - eslint-plugin-ts-restrictions@1.0.2
    - eslint-plugin-ts-ui-restrictions@1.0.1

## 7.12.0

### Minor Changes

- 7d63bd1: Export the types its exported values name: `KnownRules` (what `defineKnownRules` takes), `RestrictedImportsObjectOptions`, `NodeVersionGated`, `NodeVersionGatedApi` and `NodeVersionGatedStaticApi`.
- be3c18d: The `ts-restrictions/*` rules are now also published on their own, as
  `eslint-plugin-ts-restrictions`, for projects that want them without the
  third-party ESLint plugins this package depends on. This package depends on that
  one and registers the same rules under the same ids, so a config using
  `eslintPluginTsRestrictions` or `eslintTsRestrictionsRules` needs no change.

    `ts-restrictions/prefer-catch` and `ts-restrictions/prefer-global-this` stay in
    this package only: they wrap rules of `eslint-plugin-promise` and
    `eslint-plugin-unicorn`, which the standalone plugin does not depend on.
    `editorconfig-without-wasm` is no longer a direct dependency; it comes through
    the new package. `@types/estree` is dropped: nothing this package publishes
    imports it any longer.

### Patch Changes

- 92bba92: The documentation comment of the `ts-data-forge/prefer-canonical-array-slicing` rule type says that a rewrite to `Arr.tail` or `Arr.butLast` is a suggestion, not a fix, as `eslint-plugin-ts-data-forge` now reports it.
- Updated dependencies [1e5abc2]
- Updated dependencies [2f758a4]
- Updated dependencies [ae57625]
- Updated dependencies [47af2c3]
- Updated dependencies [e9340d0]
- Updated dependencies [a6d03ea]
- Updated dependencies [e7b459f]
- Updated dependencies [d3a20c8]
- Updated dependencies [d5640ce]
- Updated dependencies [40645fa]
- Updated dependencies [b1aa42c]
    - eslint-rule-forge@0.10.0
    - ts-type-forge@9.2.6
    - ts-data-forge@15.0.0
    - eslint-plugin-ts-restrictions@1.0.1

## 7.11.0

### Minor Changes

- ca4ca7d: `eslintConfigForSynstateDom(files?)` brings the jsx-a11y rules of `eslintConfigForReact` to components written with synstate-dom, registered a second time under `synstate-dom-a11y/` (rule set `eslintSynstateDomA11yRules`). Those rules read an attribute bound to synstate-dom's `constant(x)` as bound to `x`, so `role={constant('button')}` counts as a role and `aria-hidden={constant('yes')}` is reported; the element's other attributes, and those of the elements around and inside it, are read the same way. A child in `{...}` is read as React's is, as content jsx-a11y does not look into, and an attribute's name is read as written (`autofocus`, not React's `autoFocus`). `jsx-a11y` itself is registered unchanged.

### Patch Changes

- 0052b93: The `restrictedSyntax` entry that bans the `in` operator now names `Reflect.has` beside `Object.hasOwn`, and no longer reports a private brand check (`#field in obj`). `Object.hasOwn` answers `false` for a property inherited through the prototype chain (a method, a DOM accessor, a Promise's `then`), and neither function can name a private field, so the old message offered no replacement for those checks.

## 7.10.0

### Minor Changes

- 45089cc: Add `ts-restrictions/no-optional-phantom-property`, enabled as an error: an optional property keyed by a type-only symbol (`declare const tag: unique symbol`) is satisfied by every value that lacks it, so the claim it stands for is never checked. Make the marker required, or put the claim in a type the implementation must produce.

### Patch Changes

- 10b7612: `import-x/no-internal-modules` allows `react-dom/server`, the entry point React publishes for server rendering, as it already allows `react-dom/client`.

## 7.9.0

### Minor Changes

- 7174d10: Add `ts-restrictions/no-clock-read-at-module-load`, on by default: it reports `Date.now()`, `new Date()` with no argument, and the callees named in its `functions` option, when the call runs as the module loads, which keeps that moment for as long as the module lives.

### Patch Changes

- Updated dependencies [7174d10]
    - ts-type-forge@9.2.5

## 7.8.0

### Minor Changes

- 931ba22: `total-functions/no-partial-division` checks the remainder too: `x % y` and `x %= y` are reported, as `x / y` is, unless the divisor is provably non-zero, since `x % 0` is `NaN` and `x % 0n` throws a `RangeError`. Use `Num.isNonZero` and `Num.rem` from ts-data-forge, or a divisor with a non-zero literal type.

    The denominator is read through `as`, `satisfies`, `!` and `<T>`, and by its type whatever its shape. `x / (2 satisfies number)`, `x / -1`, `x / -(2 as number)` and `x / obj.n` with `n: 2` are no longer reported; `x / null`, `x / '0'`, `x / (y as unknown as 1)` with `y: number` and `x / (foo as 42 | null)` are. A denominator that is not a non-zero number or bigint literal (or a sign applied to one) is safe only when the type of every wrapper layer is a non-zero number or bigint literal, so `x / foo!` with `foo: 42 | undefined` stays reported: a `!` vouches for nothing.

- d3480af: New rule `ts-restrictions/prefer-catch`, on in `eslintTsRestrictionsRules`: `promise/prefer-catch` with its fix offered only as a suggestion. `promise/prefer-catch` stays off, since its fix rewrites `p.then(a, b)` into `p.catch(b).then(a)`, which runs `a` after a rejection too; the wrapper restores its reports — `.then(null, b)`, a `Readonly<Promise<T>>` receiver and other thenables, which `unicorn/prefer-then-catch` does not report — without letting `--fix` apply the rewrite.
- 43a6f97: `eslintTsDataForgeRules` and its types `EslintTsDataForgeRules` / `EslintTsDataForgeRulesOption` follow `eslint-plugin-ts-data-forge` again: they are generated from the plugin by `gen:rule-types` rather than kept by hand. The preset no longer names `prefer-arr-is-min-length-array`, `prefer-arr-is-max-length-array`, `prefer-arr-is-bounded-length-array`, `prefer-arr-is-fixed-length-array` and `prefer-arr-is-non-empty`, which the plugin replaced with `prefer-canonical-length-guard` and which ESLint refused as unknown rules, and turns on at `error` the rules it had not listed: `prefer-canonical-length-guard`, `prefer-canonical-length-cast`, `prefer-arr-generate`, `prefer-arr-scan`, `prefer-arr-uniq`, `no-side-effect-import`, `prefer-obj-over-entries-round-trip` and `prefer-pipe-map-nullable`, as the plugin's `recommended` config does. A rule entry with options is typed `readonly [severity, options]`, and a rule that offers suggestions says so in its JSDoc table.

### Patch Changes

- 72f799b: `immer-coding-style/mut-prefixed-draft` reports only the recipe of immer's own `produce` / `produceWithPatches` — a named, aliased, default or namespace import from `immer` that nothing nearer shadows — as `prefer-curried-produce` already did. A `produce` from another module, a local one, a parameter shadowing the import and one with no import at all are left alone; a namespace call (`immer.produce(state, (draft) => …)`) is now reported too.
- b322c71: `ts-restrictions/no-date-only-string-to-date` leaves alone `new Date` with more than one argument or a spread (`new Date(year, 10, 3)`), which reads numbers and parses no string; `Date.parse` and the callees named in `functions` are still checked whatever follows their first argument. It also sees a date-only literal behind an indexed access (`T['day']`, `T[K]`) as it does behind a type parameter, and stops at a template literal type, which is its own constraint.
- 5dfb8d2: `total-functions/no-hidden-type-assertions` reports a type argument the contextual type infers where no argument supplies it: a type parameter that only an omitted optional parameter, an empty rest parameter, a `NoInfer<…>` or the parameters of a callback given a lambda that leaves its parameter types to the context mention (`declare function g<T>(x?: T): T; const s: string = g();`). An `unknown` default no longer passes such a call (`parse<T = unknown>(): T` under `const s: string = parse()`), nor does a `never` default where the return type is the type parameter alone (`parse<T = never>(): T`); a `never` default the call does not overwrite still passes where the declared return type is a union with a member the type parameter is not in, as for `ok<S, E = never>(s: S): { ok: S } | { err: E }`. These need TypeScript 5.8 or later, whose checker gives the resolved type arguments; with an older one the rule reports what it did. In either, a cast of a function whose type parameter its value parameters mention only under `NoInfer` (`(h as (x: string) => string)('a')` for `h<T>(x: NoInfer<T>): T`) is reported as a cast of a hidden type assertion.
- 00010f5: `vitest-coding-style/no-expect-to-strict-equal`, `ts-restrictions/prefer-range-in-number-line-order` and `ts-restrictions/prefer-ternary` judge whether moving or dropping an expression is safe with `eslint-rule-forge`'s `mayHaveEffect`. `no-expect-to-strict-equal` no longer moves a message after a spread that runs an iterator (``expect(a, `seen ${it.count}`).toStrictEqual([...it])`` is reported without a fix), and fixes an expected value whose only tagged template is inside a function body. `prefer-range-in-number-line-order` only suggests reordering an operand that is a tagged template, and `prefer-ternary` does not merge a `let` whose initial value is one.
- 0378aad: `vitest-coding-style`'s `no-expect-to-strict-equal`, `prefer-assert-is-true-over-expect-true` and `prefer-assert-is-false-over-expect-false` report an `expect` destructured from a test's context (`test.concurrent('x', ({ expect }) => …)`, with Vitest's own `test` or `it`) or from `import.meta.vitest`, without a fix, since neither offers an `assert` the fix could name. The `assert` rules also recognize an `assert` destructured from `import.meta.vitest`.
- Updated dependencies [b0c7efb]
- Updated dependencies [00010f5]
- Updated dependencies [72f799b]
- Updated dependencies [931ba22]
    - eslint-rule-forge@0.9.0
    - ts-data-forge@14.13.0

## 7.7.0

### Minor Changes

- 78395d0: New rule `ts-restrictions/no-date-only-string-to-date`, on as `error` in the preset: it reports an ISO date-only string — `'YYYY'`, `'YYYY-MM'` or `'YYYY-MM-DD'` — given to `new Date` or `Date.parse` (`globalThis.Date` and `Date['parse']` included). `Date` reads such a string as midnight UTC, not local midnight, so the local getters (`getDate`, `getMonth`, …) give the day before wherever the offset is negative. Build the date from its numbers, or write the time and zone (`'2026-11-03T00:00:00Z'`) when UTC is meant.

    The argument is judged by its type, so a literal at the call, a `const` holding one and a row of an `as const` table are reported, and a `string` is not. The argument and the callee are read through `as`, `satisfies`, `!` and `<T>`. The `functions` option names further callees, called or constructed, that pass their first argument to `new Date`, as dotted paths such as `'DateUtils.from'`.

### Patch Changes

- b4640ca: `vitest-coding-style/no-expect-to-strict-equal` reports `expect(X, message).toStrictEqual(Y)` too, and its fix keeps the message: `assert.deepStrictEqual(X, Y, message)`. Because the message is then evaluated after `Y`, the fix is written only when that order cannot matter — the message or `Y` is a literal, or neither may have a side effect — and the call is otherwise reported, as `useAssertMovingMessage`, without a fix. A spread argument or three or more arguments to `expect` are still left alone.
- 4cee32f: `total-functions/no-hidden-type-assertions` reports fewer calls that assert nothing. With TypeScript 5.8 and later it also asks the type arguments the checker resolved for a call, besides the written type argument or default: a call whose type argument is neither written nor inferred, such as `isT(v)` for `isT<T>(x: unknown): x is T` or `f()` for `f<T>(): T`, resolves it to `unknown` and is no longer reported, while one inferred from the contextual type, as in `const s: string = f()`, still is, unless the type parameter defaults to `unknown` or `never` as before. Each type parameter only the return type uses is judged on its own, so one that a value parameter uses no longer needs a `never` default for the call to pass. A cast to a type guard or assertion function of `unknown` or `never`, or to `asserts x`, asserts nothing. The message says that a type argument inferred from the context counts too.
- Updated dependencies [6d6c016]
- Updated dependencies [7b52a2d]
- Updated dependencies [1394a6b]
    - ts-type-forge@9.2.4
    - ts-data-forge@14.12.1

## 7.6.1

### Patch Changes

- 8128f6c: A rule whose `meta.schema` is an array with one array-valued option now takes that option as one element of its entry, as ESLint does: `'n/callback-return': ['error', ['done', 'next']]` type-checks and `['error', 'done', 'next']`, which ESLint refuses at load, no longer does. The same goes for `n/no-restricted-import`, `n/no-restricted-require`, `playwright/no-restricted-locators`, `playwright/no-restricted-roles`, `eslint-plugin/meta-property-ordering`, `eslint-plugin/test-case-property-ordering` and `react/no-invalid-html-attribute`. Rules whose schema is a single object, such as `consistent-this`, still spread their options. For these eight rules, `['error']` with no option no longer type-checks, as is already the case for every other rule with positional options; write `'error'`.
- Updated dependencies [9c5c814]
- Updated dependencies [95c464f]
- Updated dependencies [b2ce1b1]
- Updated dependencies [39ac703]
    - eslint-rule-forge@0.8.0
    - ts-data-forge@14.12.0

## 7.6.0

### Minor Changes

- 490ca88: Turns off `unicorn/prefer-temporal`, `unicorn/prefer-temporal-conversion`, `unicorn/prefer-iterator-zip` and `unicorn/prefer-dispose`, whose fixes and suggestions write `Temporal`, `Iterator.zip` and `using`, which Node.js 22, still in `engines.node`, lacks. `no-restricted-properties`, `no-restricted-globals` and `no-restricted-syntax` now also report a hand-written `Uint8Array.fromHex`, `#toHex`, `#setFromHex`, `#setFromBase64`, `Iterator.concat`, `Iterator.zip`, `Temporal` and `using` declaration. Each entry of the gated tables names its rules, and a test holds them off while the entry stands.

    `eslintConfigForNodeJs(files, { nodeMajor })` lifts the gate for files that run only on a known Node.js, such as a repository's own scripts: what that runtime has is allowed, and what it lacks is still reported. `nodeVersionGateAt(nodeMajor)` gives the three rules' options for it.

- 23fad6b: New rule `ts-restrictions/no-export-type-side-effects`, on in the preset: a re-export whose specifiers are all inline `type` (`export { type A } from 'm'`) is emitted under `verbatimModuleSyntax` as `export {} from 'm'`, a runtime load of `m`, and is fixed to `export type { A } from 'm'`. It is the re-export twin of `@typescript-eslint/no-import-type-side-effects`.

### Patch Changes

- 0588417: `immer-coding-style/prefer-curried-produce` reports only a `produce` imported from `immer` (named, aliased, default or through a namespace import) that nothing nearer shadows, so a local or another library's `produce(topic, callback)` is no longer rewritten.

    It no longer fixes an updater whose base is cast to a type other than the parameter's annotation, such as `(state: State | undefined) => produce(state as State, recipe)`, into `produce<State>(recipe)`, which narrowed what callers may pass. Such an updater, and one that casts an unannotated parameter, is now left alone.

    It now also reports, without a fix, an updater whose call is under `satisfies` or `!`, or whose callee or namespace object is in a type wrapper (`(produce as typeof produce)(state, recipe)`), which it did not see before. An updater with a comment outside the recipe is still reported, but the fix, which deleted the comment, is withheld.

- 2d97845: `vitest-coding-style`'s `prefer-assert-is-true-over-expect-true`, `prefer-assert-is-false-over-expect-false` and `no-expect-to-strict-equal` fixes now name Vitest's `assert` where they write it: its local name when imported under an alias, through a namespace import of `vitest`, added to the `vitest` import when `expect` is imported and `assert` is not, and no fix when `assert` is bound to something else there, such as `node:assert`. `no-expect-to-strict-equal` now reports only Vitest's `expect`, a global or an import from `vitest`, as the other two already do: not a Playwright or local one, and, for now, not one destructured from the test context or `import.meta.vitest`. The two `toBe` rules no longer report an `expect` call they cannot carry over — no argument, a spread argument, or more than a value and a message — and their fix keeps the message of `expect(X, message)` (`assert.isTrue(X, message)`) instead of dropping it.
- Updated dependencies [23fad6b]
- Updated dependencies [36ffebb]
- Updated dependencies [23bfcbe]
    - eslint-rule-forge@0.7.0
    - ts-data-forge@14.11.1
    - ts-type-forge@9.2.3

## 7.5.0

### Minor Changes

- 3bc80ae: `unicorn/prefer-error-is-error` is off and `unicorn/no-instanceof-builtins` no longer fixes `instanceof Error` into `Error.isError`, which Node.js 22 (still in `engines`) does not have; `no-restricted-properties` now reports a hand-written `Error.isError`, and its options are exported as `restrictedProperties`.
- 29cc0e8: `ts-restrictions/no-ragged-comment-wrap` resolves its default width as Prettier does: a Prettier configuration's `overrides` for the file apply, and with no `printWidth` there, the `.editorconfig` `max_line_length` is read (`off` turns the rule off) before falling back to 80.
- 63deb4b: `unicorn/prefer-promise-try`, `unicorn/prefer-regexp-escape`, `unicorn/prefer-uint8array-base64` and `unicorn/prefer-get-or-insert-computed` are off, because their fixes write `Promise.try`, `RegExp.escape`, `Uint8Array` base64 and `Map#getOrInsertComputed`, which Node.js 22 (still in `engines`) does not have. A hand-written call to any of these or to `Error.isError` is reported by `no-restricted-properties`, and its `globalThis.`-qualified form by `no-restricted-syntax`, both built from the new `nodeVersionGatedApis` table (exported with `nodeVersionGatedStaticApis`, `nodeVersionRestrictedProperties` and `nodeVersionRestrictedSyntax`).
- 6c94060: Add `ts-restrictions/require-ime-guard-on-enter`, enabled as an error. It reports a comparison of a keyboard event's `key` or `code` with `'Enter'` (or `'NumpadEnter'`) by `===`, `!==`, `==`, `!=` or a `case` of a `switch` on it when nothing checks the same event for input method composition. Without that check, the Enter that confirms a conversion triggers the handler too, and a half-typed Japanese value is submitted. The check is a call that passes the event to one of the `guardFunctions` option's names (default `["isImeKeyDown"]`, the helper `synstate-dom` exports, which also covers Safari's Enter after `compositionend`), or a read of `isComposing` on the event or on a React event's `nativeEvent`. It may be in the same condition or anywhere else on the same variable, such as an early return before a `switch`.

### Patch Changes

- e6e9860: `total-functions/no-hidden-type-assertions` finds a type parameter under every kind of type node — parentheses, type predicates, rest and optional tuple elements, mapped, constructor, template literal and `typeof` types, and the parameters of method and call signatures — and no longer counts a shadowing type parameter of the same name as a use. A generic type guard whose type parameter only its predicate uses (`<T>(x: unknown) => x is T`, or `asserts x is T`) is now reported when called with a type argument other than `unknown` or `never`, or with none.
- Updated dependencies [292016d]
    - eslint-rule-forge@0.6.0

## 7.4.0

### Minor Changes

- a48864f: `eslint-config-typed`: add `ts-restrictions/no-detached-jsdoc` (`error` in the TypeScript config), which reports a `/** … */` block that TypeScript attaches to no node — one left above another block, at the end of a file or a block, inside an expression, on a JSX attribute or a call argument — so that an editor shows it nowhere. A top-level block with only imports before it and a blank line after it, or with `@module` / `@packageDocumentation` / `@file` / `@fileoverview`, is left alone as the module's documentation. The generated rule option types no longer leave their `### schema` block detached above the `Options` description: the two are one block.

    `ts-data-forge`: the documentation of `NumberClass` in the refined number utilities is attached to it again.

- fa51571: Add two rules to `react-coding-style`, both on in `eslintConfigForReact`. `react-coding-style/require-use-memo` reports a value declared directly in a React component or custom hook body that is computed again on every render: anything but a primitive O(1) expression (property access, operators, template literals, hook calls, and calls of `Math.*`, `Number`, `Number.*`, `String`, `Boolean`, `Object.is`, `*.toFixed` and `*.toString`; more through `allowedCalls`) must be wrapped in `React.useMemo` / `React.useCallback` or moved out of the component. `react-coding-style/single-jsx-return` reports a function that returns JSX, or a component, with more than one `return` statement; branch inside the one returned expression instead. The cases of a final `switch` count as one return. Both take `componentWrappers` for higher order components such as `memoNamed`, which the preset sets.

### Patch Changes

- 1f78470: `import-x/no-internal-modules` allows `ts-data-forge/array`, the subpath ts-data-forge now exports for bundles that should keep only the `Arr` functions they call.
- d567a6a: `import-x/no-internal-modules` allows `ts-data-forge/number`, the subpath ts-data-forge now exports for bundles that should keep only the `Num` functions they call.
- 972a573: Turn off two rules whose `--fix` changed or broke the code. `promise/prefer-catch` rewrote `p.then(a, b)` into `p.catch(b).then(a)`, which calls `a` after a rejection too; `unicorn/prefer-then-catch` still reports `.then(a, b)` on a standard `Promise` and only suggests a rewrite; `.then(null, b)`, a `Readonly<Promise<T>>` receiver and other thenables are no longer reported. `unicorn/prefer-iterator-concat` rewrote `new Map([...a, ...b])` into `new Map(Iterator.concat(a, b))`, which Node.js 22 does not have and the TypeScript standard library does not declare (TS2339).
- 67bd429: `ts-restrictions/prefer-optional-chain-over-ternary` no longer reports, or fixes, a ternary whose access goes through a parenthesized `as`, `satisfies` or optional chain between its links, such as `x == null ? undefined : (x.b as T).c`. The fix spliced `?.` in after `x`, giving `(x?.b as T).c`, and the parentheses end the optional chain, so for a nullish `x` the fixed code read `.c` of `undefined` and threw where the ternary gave `undefined`. A wrapper around the whole access, and a `!` anywhere, are still looked through.
- 66f1ce3: `ts-restrictions/prefer-ternary` no longer puts a `;` before its fix when the `if` is the braceless body of a `for`, `while`, `if` or label. There the token before the `if` is that statement's head, so the `;` became the whole body and the folded assignment ran once after it: `for (const k of ks) if (c) (o as T).p = 1; else (o as T).p = 2;` was fixed into `for (const k of ks) ;(o as T).p = c ? 1 : 2;`. The `;` is now added only to a statement in a statement list, where it can join the line before.
- Updated dependencies [e9420e9]
- Updated dependencies [01dc5be]
- Updated dependencies [a48864f]
- Updated dependencies [1f78470]
- Updated dependencies [d567a6a]
    - ts-data-forge@14.11.0
    - eslint-rule-forge@0.5.1

## 7.3.1

### Patch Changes

- df50478: `total-functions/no-partial-division` now checks `x /= y` as it checks `x / y`. It listened only to `/`, so `unicorn/operator-assignment`'s autofix of a reported `x = x / y` into `x /= y` made the error disappear without the denominator being shown non-zero.
- Updated dependencies [eb65772]
- Updated dependencies [5618786]
- Updated dependencies [c53c17d]
- Updated dependencies [86c41cb]
- Updated dependencies [b7a2d57]
- Updated dependencies [a5235cf]
    - ts-data-forge@14.10.2

## 7.3.0

### Minor Changes

- cf44538: Add `ts-restrictions/no-ragged-comment-wrap`, `error` in
  `eslintTsRestrictionsRules`. Prettier does not reflow comments, so a comment
  paragraph edited after it was wrapped keeps the line breaks the edit left. The
  rule reports a line, in a run of `//` comments or a `/** … */` block, with room
  for the first word of the line after it within the print width, and its fix
  refills the paragraph, keeping the indentation and the comment prefix and never
  starting a line with a word that means something else there (`@tag`, `-`, `>`,
  `#`, `1.`).

    The print width is the `printWidth` option, else that of the nearest Prettier
    configuration, looked for as Prettier does and read only when it is JSON
    (`package.json`'s `prettier` key, `.prettierrc`, `.prettierrc.json`); any other
    nearest configuration, and no configuration, gives 80.

    The rule leaves alone what it cannot judge: list items, JSDoc tags and what
    follows them, fenced or indented code, tables, headings, URLs, East Asian text
    and emoji, directives, markers and labels, commented-out code, license headers,
    and paragraphs with an unpaired backtick or tab indentation. It neither reports
    nor joins after a line that ends a sentence or a Markdown hard line break,
    after a one-word line, before a line that starts with a capital, or between two
    lines that end with commas. A code span or an inline tag is one word. No fix is
    offered in a file with `\r\n` line endings.

### Patch Changes

- 757f952: `immer-coding-style/prefer-curried-produce` leaves four wrappers alone that its rewrite to `produce(recipe)` broke: an async one (`async (s) => produce(s, recipe)`), which returns a `Promise` of the next state where the curried form returns the state itself; a generic one (`<S extends State>(s: S) => …`), whose type parameter the rewrite dropped; one whose base is under `!` (`produce(s!, recipe)`), whose curried form would take only the narrowed type; and one whose parameter is optional (`(s?: State) => …`), which the curried form would require.
- 7001f62: `react-coding-style/display-name` looks for a memo component's `displayName` assignment in the statement right after its declaration, in the same statement list, wherever it is declared (a function body, a block, a `case`, a class static block, a namespace). A component declared inside a function is no longer reported when the next statement assigns its `displayName`; an assignment placed after the enclosing top-level variable declaration, which used to be accepted, is now reported as missing.
- d0dd6cd: `total-functions/no-hidden-type-assertions` no longer stops searching a signature's types at the 100th node among siblings. A type parameter used only from the 101st member of a union, intersection, tuple, type literal or type-argument list on is now found, in the return type (so the call is reported) and in the value parameters (so it is not). The search had no real bound on depth and now has none by design, since a type annotation is a finite syntax tree. A function type's parameters are also explored once instead of twice, so deeply curried callback types no longer take exponential time.
- a62effb: `react-coding-style/use-memo-hooks-style` reads the values a `useMemo` factory returns, from an expression body or from the factory's own `return` statements, and reports an assertion that decides their type: on the value, under `!`, `satisfies` or `await`, on a branch of `? :`, of `||` / `??` or the right side of `&&`, or the last expression of a sequence. It now reports such an assertion in a block-bodied factory and in a non-generator `function` factory (and a `function` factory's return type), which it missed. An assertion inside the value, such as `!(x as boolean)`, `f(x as T)`, the left side of `&&` or one in the body of a function the factory returns, is no longer reported: it either does not decide the memoized type or may be a cast `useMemo<T>` could not replace.
- Updated dependencies [ad2df6c]
- Updated dependencies [ae82fef]
- Updated dependencies [7001f62]
- Updated dependencies [5a9d62a]
    - ts-data-forge@14.10.1
    - eslint-rule-forge@0.5.0

## 7.2.1

### Patch Changes

- 3a5c400: The README links to a new `libs/eslint-config-typed/docs/rule-rationale.md` (in Japanese). It explains why loops prefer `for-of` while loop statements stay allowed, and why `reduce` is allowed only with an initial value and a type argument. It also says how to fix a report from each of these rules.

## 7.2.0

### Minor Changes

- edacc5b: Add `ts-restrictions/function-order`, `error` in `eslintTsRestrictionsRules`.
  It orders a module's top-level functions — `function` declarations and
  `const`s initialized with a function expression:

    - an exported function comes before every non-exported helper;
    - a helper comes before the helpers that call it (lower-level first). Helpers
      that call each other are not ordered against each other.

    A non-exported function the module refers to outside every function body (a
    `main()` called at the top level, a function passed by name to `memoize(...)`)
    is not a helper and stays where it is, as do types, constants and anything whose
    initializer is a call (`memo(...)`). The fix moves the reported function up,
    with its overload signatures and the comments directly above it; moving a
    function earlier cannot change what the module does.

## 7.1.0

### Minor Changes

- 772af53: Add `immer-coding-style/mut-prefixed-draft`, enabled in `eslintConfigForImmer`. It reports the draft parameter of a `produce` / `produceWithPatches` recipe whose name lacks the `mut_` prefix (a destructured draft and one that is never referenced are left alone), which `functional/immutable-data` otherwise reports on every line that writes to it without saying the fix is a rename. The autofix renames the parameter and its references (`(draft) => { draft.x = 1; }` → `(mut_draft) => { mut_draft.x = 1; }`), and is withheld when it could change the code's meaning or add shadowing: the new name is declared in or around the recipe or read in it, the recipe calls `eval`, an enclosing recipe's draft has the same name, the recipe declares the draft's name again, or it assigns to the draft itself.

### Patch Changes

- Updated dependencies [2d09754]
    - eslint-rule-forge@0.4.0

## 7.0.0

### Major Changes

- 1136296: `strict-dependencies` no longer reads `baseUrl`, which is deprecated in TypeScript 6.0: a `paths` entry is resolved from the directory of the `tsconfig.json` that declares it, as `tsc` resolves it when `baseUrl` is not set. Write `paths` relative to that `tsconfig.json` (`"@/*": ["./src/*"]` in place of `"baseUrl": "src"` with `"@/*": ["*"]`).

    - With `baseUrl` set, the rule used to resolve an aliased import to an absolute path, which a `module` written relative to the project root does not match, so such imports went unchecked.
    - A `paths` entry was taken as relative to the working directory, which differs from the `tsconfig.json`'s directory when ESLint runs below it, or when `paths` is declared in a configuration named by `extends` in another directory.

## 6.0.0

### Major Changes

- dcd6937: `mut_` is the only prefix that marks a variable or property name as mutable, as in ts-codemod-lib 4.0.0 (which also leaves type names starting with `Mutable` mutable; no ESLint rule here reads type names).

    - `functional/immutable-data` no longer ignores names starting with `draft`, `_mut_` or `#mut_`, and `functional/no-let` (which never ignored `draft`) those starting with `_mut_` or `#mut_`; `ignoreIdentifierPattern` is `['^mut_']` for both (plus `this`, `super` and `window.location.href` for `immutable-data`). Rename an immer recipe's `draft` to `mut_draft`, and `_mut_x` to `mut_x`. `^#mut_` matched no identifier, since a private name is never the root of a member chain; a private field is written inside its class, which `ignoreClasses: true` exempts.
    - Remove the rules `total-functions/no-unsafe-enum-assignment` and `total-functions/no-unsafe-optional-property-assignment`. Both were deprecated and did nothing; they were registered, and switched off in `eslintTotalFunctionsRules`, only so that a configuration naming them kept loading. Delete any mention of them from your configuration.

## 5.20.1

### Patch Changes

- df02523: Update dependencies
- df02523: Declare each rule's default options as `meta.defaultOptions` instead of the top-level `defaultOptions` that `@typescript-eslint/utils` 8.72 deprecates. ESLint 9.15 and later now merge them into `context.options` too, so a rule that is not configured sees its defaults there instead of an empty list; the defaults themselves are unchanged.
- Updated dependencies [df02523]
- Updated dependencies [df02523]
    - eslint-rule-forge@0.3.2

## 5.20.0

### Minor Changes

- d94f344: Add `ts-restrictions/explicit-collection-type-arguments` and
  `ts-restrictions/prefer-global-this`, both `error` in
  `eslintTsRestrictionsRules`; `unicorn/prefer-global-this` is now `off`.

    - `explicit-collection-type-arguments` requires type arguments on `new Set`,
      `new Map`, `new WeakSet` and `new WeakMap` called with no argument or with an
      array literal. Their type arguments then come from the context or from the
      literals, and the result depends on the standard library: the stock one makes
      `new Set()` a `Set<any>`, and the strict standard library widens what it
      infers from a `ReadonlySet<'a' | 'b'>` context back to `string`. An argument
      that is any other expression (`new Set(ids)`) keeps its own element type and
      is not reported. The fix copies the type arguments of a `ReadonlySet<…>` /
      `ReadonlyMap<…>` annotation on the variable or class property the expression
      initializes.
    - `prefer-global-this` runs `unicorn/prefer-global-this` and drops its report
      where `globalThis` cannot stand in for `window` / `self` / `global`: a member
      access or destructuring that reaches a name `typeof globalThis` lacks. Under
      the strict standard library a window's own globals (`history`, `document`,
      …) are declared with `const` and are not on `typeof globalThis`, so the
      upstream rule demanded a `globalThis.history` that does not type-check. With
      the stock library it reports what the upstream rule does. A
      `// eslint-disable-next-line unicorn/prefer-global-this` now has to name
      `ts-restrictions/prefer-global-this` instead.

    `restrictedGlobalsForBrowser` now points the bare `location` and `navigator` at
    `globalThis.location` and `globalThis.navigator`, which exist where there is no
    `window`; `history` still points at `window.history`. `eslintConfigForBrowser`
    no longer declares `location`, `history` and `navigator` as globals, so
    `unicorn/no-unnecessary-global-this` stops rewriting `globalThis.location` back
    to the bare name `no-restricted-globals` forbids; a bare reference is still
    reported. Before this, only destructuring
    (`const { location } = globalThis`) satisfied all three rules.

    The type arguments the fix and the suggestion of
    `explicit-collection-type-arguments` write come from the context first — the
    annotation, the parameter, the property — and from what TypeScript infers only
    when there is no context, since the inference differs between the libraries.

## 5.19.2

### Patch Changes

- ca74a91: Update dependencies
- Updated dependencies [ca74a91]
    - eslint-rule-forge@0.3.1

## 5.19.1

### Patch Changes

- 9ceeb95: Close three gaps the lint rule audit left open:

    - `no-hidden-type-assertions` now reports a call through a cast of a generic
      function whose type parameter only its return type uses, such as
      `(parse as (text: string) => Foo)(text)`. The cast picks `Foo` as surely as
      `parse<Foo>(text)` does, and `no-unsafe-type-assertion` does not report it,
      because the generic function is assignable to every instantiation of it. A
      cast to a function returning `unknown` or `never` is still accepted.
    - `no-unnecessary-array-from` and `prefer-non-mutating-array-method` keep the
      `Array.from()` copy under a `satisfies` that the original array does not
      meet: `(Array.from(xs) satisfies number[])` with `xs: readonly number[]` was
      rewritten to `xs satisfies number[]`, which does not type-check.
    - `prefer-assert-is-true-over-expect-true` and
      `prefer-assert-is-false-over-expect-false` treat `X` as a boolean only when
      the type at every type-wrapper layer is one, as the `ts-restrictions` rules
      do: `expect(v as boolean).toBe(true)` on an `unknown`, or `expect(flag!)` on
      a `boolean | undefined`, is no longer reported.

- Updated dependencies [384b952]
    - eslint-rule-forge@0.3.0

## 5.19.0

### Minor Changes

- 6c57a2e: `no-sequences` now reports a comma operator in parentheses too (`allowInParentheses: false`), so `(0, f)(x)` and `const r = (a(), b())` are errors. A `for` header's initializer and update are still allowed. Write the expressions as separate statements, or call `f` through a variable instead of `(0, f)`.
- 5e3d670: `eslintConfigForPreact` now keeps the base `no-restricted-imports` pattern against importing `index.mjs` by relative path. It used to set the rule with its own `preact/compat` paths only, and a config that sets a rule replaces the options an earlier one set, so the pattern was lost in every Preact package. New exports let a config after it restrict more imports without dropping either: `restrictedImportsOptions` (the base options), `restrictedImportsOptionsForPreact` (those plus the `preact/compat` hooks), the `RestrictedImportsOptions` type, and `mergeRestrictedImportsOptions`, which concatenates the `paths` and the `patterns` of the options it is given.

### Patch Changes

- 76b4283: `react-coding-style/display-name` now accepts a `displayName` assignment wrapped in a type wrapper (`(C.displayName = 'C') satisfies string;`), which it used to report as missing.
- 77970f1: `total-functions/no-partial-string-normalize` now judges any argument by its type, not only an identifier, so `s.normalize(cond ? 'NFC' : 'NFD')`, `s.normalize(options.form)` and `s.normalize(getForm())` are no longer reported when every value they may have is a valid form. A conditional or logical expression is judged by its operands, so a cast inside one still does not make it safe.
- 03697ca: `eslintConfigForPreact` now lets `react/no-unknown-property` accept `tabindex` and `onDblClick`, the names Preact needs. Preact writes a prop to the DOM under the name it is spelled with, so `tabIndex` on an SVG element becomes an attribute browsers do not read as `tabindex`, and `onDoubleClick` listens for an event that never fires; the rule used to ask for exactly those spellings. The `css` prop the base config allows stays allowed.
- d7e4f3c: `ts-restrictions/prefer-curried-call` no longer rewrites a call that has explicit type arguments, which the fix used to drop (`(a) => f<T>(a, 1)` → `f(1)`). It also no longer rewrites one whose callee has side effects, which the curried form would evaluate once instead of on every call (`(a) => getF()(a, 1)` → `getF()(1)`).
- 0c83927: `immer-coding-style/prefer-curried-produce` no longer rewrites an updater whose recipe could read the extra arguments the curried `produce` passes on. It now fixes only an arrow recipe with at most one parameter, so `xs.map((s) => produce(s, recipe))` stays as it is. It also no longer moves a patch listener into the initial-state position, and it keeps the type of an `as` around the base state as the type argument (`(s) => produce(s as State, r)` → `produce<State>(r)`).
- fba7527: `ts-restrictions/prefer-logical-over-boolean-ternary` negates a logical test by De Morgan: `a || b ? false : c` becomes `!a && !b && c` rather than `!(a || b) && c`. The negation it writes now comes from `negationOf` in `eslint-rule-forge`, which `eslint-plugin-ts-data-forge` shares.
- 4fc0b5c: `react-coding-style/use-memo-hook-style` now finds `useMemo`'s factory through type wrappers. It reports an `as` around the factory (`React.useMemo((() => x) as () => T, deps)`), and it no longer misses the return type or the body's assertions of a factory wrapped in `satisfies`.
- 66e251a: `eslintConfigForVitest` now sets `settings.vitest.typecheck`, so that the Vitest rules read types. Without it, `vitest/prefer-describe-function-title` took any import named as a `describe` title for a function, a type-only import included, and its autofix replaced the string with a reference to that import, which does not compile and throws at runtime. With the setting, `vitest/expect-expect` also counts `expectTypeOf` and `assertType` as assertions, and `vitest/valid-expect` leaves `expectTypeOf` alone; a config that turns `vitest/valid-title` on gets it accepting a title whose type is a function or a string. The setting needs type-aware linting, which the config already needed for `vitest/unbound-method`.
- Updated dependencies [fba7527]
- Updated dependencies [f89dc57]
    - eslint-rule-forge@0.2.0
    - ts-data-forge@14.8.0

## 5.18.0

### Minor Changes

- 85b40dd: Add `vitest-coding-style/prefer-assert-strict-equal-for-primitives`, enabled by `eslintConfigForVitest`, which rewrites `assert.deepStrictEqual(X, Y)` to `assert.strictEqual(X, Y)` when the types of `X` and `Y` are primitives. The two compare numbers differently — `deepStrictEqual` treats `NaN` as equal to itself and `-0` as unequal to `0` — so when both arguments may be `NaN` or a zero the rule offers a suggestion instead of a fix.

### Patch Changes

- 52ba89d: `ts-restrictions/prefer-curried-call` no longer rewrites `(a) => f(a)` to `f` when `f` is a global the host provides, such as `requestAnimationFrame`, `setTimeout` or `fetch` from the default libraries, which can throw `Illegal invocation` once detached from `globalThis`. ECMAScript's own global functions (`parseFloat`, `Boolean`, ...) are still fixed, and any other global ambient declaration is reported with a suggestion instead of an automatic fix.
- b5d3469: The type-aware `ts-restrictions` rules now draw a conclusion from a type only
  when it holds at every type-wrapper layer (`as`, `satisfies`, `!`, `<T>`),
  instead of asking only the innermost expression. A cast widening a value is
  taken as the author saying it may hold more, so these are no longer reported
  or fixed:

    - `(b as boolean | number) ? true : c` in `prefer-logical-over-boolean-ternary`,
      and a `(b as boolean | number)` operand in `jsx-boolean-logical-operands`;
    - `!((v as number) < 1)` on a `ValidNumber` in `no-negated-comparison`, which
      now offers the inversion as a suggestion;
    - a strict check on `(x as B | null | undefined)` in
      `prefer-optional-chain-over-ternary`;
    - `(a as string | undefined) || 'x'` on an `'a' | undefined` in
      `prefer-nullish-coalescing-when-safe`, and `(x as T | null) ?? undefined` in
      `no-unnecessary-coalesce-undefined`;
    - `Array.from(xs as Iterable<T>)` in `no-unnecessary-array-from` and
      `prefer-non-mutating-array-method`;
    - a callee widened to take more arguments in `prefer-curried-call`;
    - a property a cast leaves out (`props as Pick<Props, 'a'>`) in
      `check-destructuring-completeness`.

## 5.17.4

### Patch Changes

- 01d19b3: Take the shared rule helpers (type wrappers, parentheses, import resolution) from the new `eslint-rule-forge` package instead of a copy in this one. The rules behave as before.

## 5.17.3

### Patch Changes

- d299586: Update dependencies

## 5.17.2

### Patch Changes

- b58c0c7: Stop checking the same thing twice:

    - `logical-assignment-operators`, `operator-assignment` and `no-useless-concat` are off in favor of the `unicorn/` rules of the same name, which wrap or replace them; `unicorn/logical-assignment-operators` takes over `enforceForIfStatements: true`.
    - `no-unused-private-class-members` is off in favor of `@typescript-eslint/no-unused-private-class-members`.
    - `no-class-assign`, `no-new-native-nonconstructor`, `no-with` and `@typescript-eslint/no-dupe-class-members` are off, because TypeScript reports them (ts(2629), ts(7009), ts(1101) / ts(2410), ts(2393) / ts(2300)).
    - `eslintConfigForVitest` turns off `@typescript-eslint/unbound-method`, which `vitest/unbound-method` extends.

## 5.17.1

### Patch Changes

- 2a22af0: Update dependencies

## 5.17.0

### Minor Changes

- 0dd92aa: Write a type-only import as `import type { A }` and an import mixing values and
  types as `import { a, type B }`.

    `@typescript-eslint/no-import-type-side-effects` is now `error`: under
    `verbatimModuleSyntax`, `import { type A } from 'm'` is emitted as
    `import {} from 'm'`, a side-effect import. `import-x/no-duplicates` now runs
    with `prefer-inline: true`, so a separate `import type` beside a value import
    of the same module is merged into the inline form.
    `import-x/consistent-type-specifier-style` is turned off, since neither of its
    options describes this style.

## 5.16.0

### Minor Changes

- 73de32b: Enable `security/detect-invisible-characters`, added in
  `eslint-plugin-security` 4.1.0, as `error` alongside
  `security/detect-bidi-characters`. It reports the Hangul fillers U+3164 and
  U+FFA0, which render as nothing and can hide code from review.

### Patch Changes

- 99963b8: Allow `firebase-admin/*` imports in `import-x/no-internal-modules`, as
  `firebase-functions/**` already is. `firebase-admin` exposes its services only
  through those entry points (`firebase-admin/app`, `firebase-admin/firestore`).
- 6e76d33: Update dependencies

## 5.15.1

### Patch Changes

- b569e73: Read through `as`, `satisfies`, `!` and `<T>` in the `react-coding-style`
  rules.

    A type wrapper around a React call, its callee or the component passed to it
    hid the component from these rules, and a wrapper around a display name made
    one rule report a name that matched. Each now looks at the expression
    underneath:

    - The rules that look for a React call recognize one whose callee or `React`
      object is wrapped: `(React.memo as typeof React.memo)(...)`, `React.memo!(...)`,
      `(React as typeof React).memo(...)`. This alone makes
      `ban-use-imperative-handle-hook` report
      `(React.useImperativeHandle as typeof React.useImperativeHandle)(...)`.
    - `props-type-annotation-style`, `react-memo-props-argument-name` and
      `react-memo-type-parameter` find the arrow function in
      `React.memo(((props) => …) satisfies React.FC<Props>)`.
      `react-memo-type-parameter` no longer asks for a type parameter when that
      wrapped function takes no props.
    - `component-name` and `display-name` check `const C = React.memo(...) satisfies T;`.
    - `display-name` accepts `C.displayName = 'C' as const;` and
      `'C' satisfies string`, which it reported as mismatched, and a wrapped
      component on the left, as in `(C as T).displayName = 'C'` and
      `C!.displayName = 'C'`, which it reported as missing.
    - `require-react-memo` reports a component that is wrapped before it is bound
      or passed to `React.forwardRef`, as in
      `const Foo = ((props: Props) => <div />) satisfies T;` and
      `const Foo = React.forwardRef(...) as unknown as React.FC;`. A component
      wrapped inside `React.memo(...)` still counts as memoized.
    - `use-memo-hook-style` reports an `as` placed after `!` or `satisfies`, as in
      `React.useMemo(...)! as T` and `React.useMemo(...) satisfies T as T`.
      `satisfies` alone is still allowed.

- b569e73: Read through `as`, `satisfies`, `!` and `<T>` in the `total-functions` and
  `vitest-coding-style` rules, and fix a wrong fix for a parenthesized
  sequence expression.

    A type wrapper hid a call from these rules, or vouched for a type the value
    did not have. Each now looks at the expression underneath:

    - `total-functions/no-partial-array-reduce`: `xs.reduce!(f)`,
      `(xs.reduce satisfies unknown)(f)`, `xs['reduce' satisfies string](f)`,
      `xs[k!](f)` and a receiver cast to a type that is not an array are
      reported. A receiver is an array, and a key is `reduce`, if the type at
      any wrapper says so; a cast to a non-empty tuple does not prove the array
      non-empty.
    - `total-functions/no-partial-string-normalize`: the same for the callee,
      the receiver and the key. `s.normalize('NFC' satisfies string)` is
      accepted, and `s.normalize(form as 'NFC')` is still reported.
    - `total-functions/no-partial-url-constructor`:
      `new (URL as new (url: string) => URL)(input)` is reported, and a literal
      argument is recognized through its wrappers.
    - `total-functions/no-premature-fp-ts-effects`: `(effect as () => void)()`
      is reported. The callee is an effect if the type at any wrapper says so.
    - `total-functions/no-unsafe-mutable-readonly-assignment` and
      `total-functions/no-unsafe-readonly-mutable-assignment`: a type assertion
      is checked as an assignment of its operand to the asserted type, so
      `func(mutable as ReadonlyA)` and `readonly as unknown as MutableA` are
      reported. `as const` is left to the position it stands in.
    - `vitest-coding-style/*`: `(assert as typeof assert).deepEqual(a, b)`,
      `assert!.ok(x)`, `assert.notOk!(x)` and `(expect as typeof expect)(x)`
      are recognized, and the fix keeps the wrapper.
      `vitest-coding-style/prefer-assert-is-true-over-assert` reports
      `(assert as typeof assert)(x)` without a fix.
    - `vitest-coding-style/no-expect-to-strict-equal`: `expect(x)!.toStrictEqual(y)`
      and a wrapped `expect` are reported.
    - `vitest-coding-style/prefer-assert-is-false-over-assert-negation` and
      `vitest-coding-style/prefer-assert-is-true-over-assert-negated-is-false`:
      `assert.isTrue(!flag as boolean)` is `assert.isFalse(flag)`.
    - `vitest-coding-style/prefer-assert-is-true-over-expect-true` and
      `vitest-coding-style/prefer-assert-is-false-over-expect-false`:
      `expect(flag).toBe(true as const)` is reported.

    `no-expect-to-strict-equal`, the two negation rules and the two
    `expect(…).toBe(…)` rules dropped the parentheses around a sequence
    expression: `expect((setup(), x)).toStrictEqual(y)` became
    `assert.deepStrictEqual(setup(), x, y)`, which passes three arguments. The
    sequence is now kept in parentheses.

- b569e73: Read through `as`, `satisfies`, `!` and `<T>` in the older `ts-restrictions`
  rules, and keep the parentheses their fixes used to drop.

    A type wrapper hid a pattern from these rules, or vouched for a type the
    value did not have, and several fixes rebuilt an operand from its text
    without the parentheses around it. Each rule now looks at the expression
    underneath and keeps the wrappers in its fix:

    - `ts-restrictions/prefer-nullish-coalescing-when-safe`: the left side is
      judged by the value's own type. `m.get(k)! || def` used to lose its
      `|| def` because `!` made the left side look never nullish; it now becomes
      `m.get(k)! ?? def`. `(s as 'a' | undefined) || 'x'` is left alone, since `s`
      may still be `''`. A fallback in `satisfies` and a `||=` target behind `!`
      are recognized.
    - `ts-restrictions/no-unnecessary-coalesce-undefined`: `x ?? (undefined satisfies undefined)`
      is reported. `x! ?? undefined` and `(x as string) ?? undefined` are left
      alone when `x` may be `null`. `(log(), b) ?? undefined` becomes
      `(log(), b)`, not `log(), b`.
    - `ts-restrictions/no-unnecessary-array-from`: `(Array.from(xs) satisfies readonly number[]).toSorted()`
      becomes `(xs satisfies readonly number[]).toSorted()`.
      `Array.from(s as unknown as readonly number[]).map(f)` on a `Set` is left
      alone, since `s.map` would throw.
    - `ts-restrictions/prefer-non-mutating-array-method`: `(Array.from(xs) as number[]).sort()`
      becomes `(xs as number[]).toSorted()`, and `Array.from(xs).fill(0 satisfies number)`
      becomes `xs.map(() => 0 satisfies number)`. A `Set` cast to an array is
      left alone. `sort((log(), cmp))` keeps the parentheses of its argument.
    - `ts-restrictions/prefer-curried-call`: the callee's curried signature is
      read from its value, so `(f as unknown as Curried)(a, 1)` is left alone.
      A remaining argument such as `x as number` counts as pure.
      `(a) => (c ? g : h)(a, 1)` becomes `(c ? g : h)(1)`, not `c ? g : h(1)`.
    - `ts-restrictions/no-string-spread`: `[...(s as Iterable<string>)]` is
      reported when `s` is a string, as is a spread of a value cast to `string`.
    - `ts-restrictions/check-destructuring-completeness`: `const { a, b } = props satisfies Props`
      (or `props!`, `props as Props`) in a component is checked against the
      props' own type, and a component whose returned JSX is wrapped
      (`(<div />) satisfies React.ReactNode`) is recognized as one.
    - `ts-restrictions/no-restricted-cast-name`: a `type` fix of `x as any`
      replaces only the type, so `() => ({ a: 1 }) as any` keeps its
      parentheses. A `<any>s` rewritten as `as` is parenthesized where needed
      (`1 + (s as unknown)`), and a `function` fix keeps a comma expression's
      parentheses (`cast((log(), x))`).
    - `immer-coding-style/prefer-curried-produce`: `(s) => produce(s satisfies State, recipe)`
      is reported.
    - `tree-shakable/import-star`: `(ns as typeof ns).foo` and `ns!.foo` are
      member accesses, no longer reported as a use of the whole namespace.

## 5.15.0

### Minor Changes

- 80559d7: Require booleans on both sides of `&&` and `||` in JSX, and stop
  `unicorn/prefer-logical-operator-over-ternary` from undoing it.

    `ts-restrictions/jsx-boolean-logical-operands` replaces
    `react/jsx-no-leaked-render`, which is turned off. It checks the operand
    types: `{a && b}` and `disabled={a || b}` with two booleans pass, and
    anything else is written as a ternary. `{a && <X />}` becomes
    `{a ? <X /> : undefined}` as a child, and `v={a && x}` becomes
    `v={a ? x : false}` as an attribute, keeping the exact value. A left
    operand that is not a boolean (`{count && <X />}`, `{s || 'none'}`) is only
    reported, because the comparison it stands for is the author's to write. A
    ternary's branches and the operands of a longer chain count as JSX too; a
    ternary's test does not.

    `ts-restrictions/prefer-logical-over-boolean-ternary` now follows the same
    line. In JSX it rewrites `a ? false : b` to `!a && b` only when `b` is a
    boolean too, instead of never writing `&&` there at all.

    `unicorn/prefer-logical-operator-over-ternary` is turned off. Since
    eslint-plugin-unicorn v76 it also rewrites boolean-literal branches, with
    no option to leave them out, and it turns `{a ? false : <X />}` back into
    `&&` and inverts comparisons that may be `NaN`. What it covered is left to
    the ts-restrictions rules above, `prefer-optional-chain-over-ternary`, and
    `no-unneeded-ternary`.

- be1da31: Add `ts-restrictions/prefer-optional-chain-over-ternary`, which writes a
  ternary that yields `undefined` for a nullish value and an access on it
  otherwise as the optional chain it spells out:
  `x == null ? undefined : x.b` → `x?.b`, `x != null ? x.m(1) : undefined` →
  `x?.m(1)`, `x === undefined ? undefined : x[0]` → `x?.[0]`.

    The check must catch every nullish value, or the chain would short-circuit
    where the ternary did not. `== null` and `x === null || x === undefined`
    always do. A single strict check does when the type of `x` rules out the
    other value: `x === undefined` for `B | undefined`, but not for
    `B | null | undefined`, `any`, or an unconstrained type parameter.
    `unicorn/prefer-logical-operator-over-ternary` reports only the loose and
    paired forms, and offers them as suggestions.

    It leaves a ternary alone where the chain would behave differently: as a
    callee or a tag (`(x?.f)()` passes `x` as `this`), and under `delete`.

### Patch Changes

- be1da31: Update dependencies
- f0267fe: Read through `as`, `satisfies`, `!` and `<T>` in the rules on logical
  operators and ternaries, and fix a wrong fix for parenthesized operands.

    A type wrapper hid a pattern from these rules, or vouched for a type the
    value did not have. Each now looks at the expression underneath:

    - `ts-restrictions/prefer-logical-over-boolean-ternary`:
      `a ? (false satisfies boolean) : b` is `!a && b`. `(n as unknown as boolean) ? true : b`
      is left alone, because `n || b` would yield the number. Two literal
      branches that a wrapper hides from `no-unneeded-ternary` are written as
      `a` or `!a`.
    - `ts-restrictions/prefer-optional-chain-over-ternary`: `undefined`, the
      checked value, the access and the whole check may be wrapped. A cast
      cannot rule out the `null` that a strict check leaves.
    - `ts-restrictions/jsx-boolean-logical-operands`: an operand is judged by
      the type of its value. A cast to `boolean`, or a non-null assertion, does
      not make it one.
    - `ts-restrictions/no-negated-comparison`: `!((a === b) satisfies boolean)` is
      `a !== b`. A `number` cast to a brand that excludes `NaN` is still treated
      as possibly `NaN`.
    - `ts-restrictions/prefer-range-in-number-line-order`: finds a comparison
      wrapped in `satisfies boolean`, and a value tested written as
      `(x as number)`.
    - `ts-restrictions/prefer-ternary`: `(o as T).x = …` and `o!.x = …` assign
      the same target.

    `prefer-logical-over-boolean-ternary` also dropped the parentheses the
    source wrote around an operand: `(a || b) ? false : c` became
    `!a || b && c`, whose meaning is different. It now writes `!(a || b) && c`.
    `prefer-range-in-number-line-order` reports a message whose parentheses
    balance.

## 5.14.0

### Minor Changes

- 8d21527: Turn `curly` on with `all`, and add two rules that normalize boolean
  expressions:

    - `ts-restrictions/prefer-logical-over-boolean-ternary` writes a ternary with
      one boolean literal branch as the logical operator it spells out:
      `a ? false : b` → `!a && b` and `a ? b : true` → `!a || b` always, and
      `a ? true : b` → `a || b` and `a ? b : false` → `a && b` when `a` is a
      boolean, since otherwise they would yield `a` itself instead of `true` or
      `false`.
    - `ts-restrictions/no-negated-comparison` folds a negation into the comparison
      it negates: `!(a === b)` → `a !== b`, `!(a < b)` → `a >= b`. A relational
      comparison is fixed only when no operand can be `NaN` — strings, `bigint`,
      number literals, and number brands declaring `NaNValue: false`; for a plain
      `number` the inversion is offered as a suggestion, because `!(x >= 0)` is
      `true` for `NaN` and `x < 0` is not. It replaces
      `unicorn/no-negated-comparison`, which is turned off.

    `curly` had been off with the rest of what eslint-config-prettier disables;
    only its `multi-line` and `multi-or-nest` options can disagree with a
    formatter, and `all` is neither.

- 89bddd9: Add `ts-restrictions/prefer-range-in-number-line-order`, which writes a range
  check in the order of the number line, smaller to the left:
  `x >= min && max >= x` → `min <= x && x <= max`, and
  `min > x || x > max` → `x < min || max < x`. A range check is two relational
  comparisons adjacent in a chain of `&&` or `||` that share the value tested;
  the comparison with the lower bound is moved first if it is not. An operand
  with a side effect gets a suggestion instead of a fix, since the fix changes
  the order in which operands are evaluated.
- 3ec19f7: Add `ts-restrictions/prefer-ternary`, which reports everything
  `unicorn/prefer-ternary` does and also folds a whole chain of them:
  consecutive `if`s that return, `else if` branches, and a fallback that is
  already a ternary become one `return a ? 1 : b ? 2 : 3;`. unicorn folds one
  `if` at a time and refuses a branch that returns a ternary, so it left every
  chain folded at its last link only.

    A chain only this rule would fold is left alone when a comment sits inside it,
    since the fix has nowhere to put the comment; the part below the last comment
    is still folded. Under `only-single-line`, a fallback ternary is measured
    branch by branch, so one Prettier has wrapped over several lines still folds.

    The configuration turns `unicorn/prefer-ternary` off and turns
    `ts-restrictions/prefer-ternary` on with the same `only-single-line` option.

## 5.13.0

### Minor Changes

- eb2187b: Follow `eslint-plugin-unicorn` to v75 and `eslint-plugin-playwright` to v2.12.

    New unicorn rules turned on: `no-async-iterator-callback`,
    `no-unused-builtin-method-return` (which replaces the deprecated
    `no-unused-array-method-return`), `no-unused-iterator-helper`,
    `no-useless-set-construction`, `no-using-resource-escape`,
    `prefer-iterator-zip` and `prefer-temporal-conversion`.

    Turned off: `prefer-combined-guards` (it cannot merge guards that have a
    comment between them), `prefer-json-import`, `prefer-uint8array-hex`
    (`Uint8Array#toHex()` is not in every supported Node.js version), and the ten
    rules that only support the `css/css` language.

    New playwright rules turned on: `no-identical-title`,
    `no-test-return-statement`, `prefer-ending-with-an-expect`,
    `no-action-timeout`, `no-magic-timeouts` and `require-annotation-reason`.
    Turned off: `no-export` (as in the jest rules) and
    `no-template-literal-title`.

### Patch Changes

- eb2187b: Update dependencies

## 5.12.0

### Minor Changes

- 5933dff: `react-coding-style/require-react-memo` reports a component that was never
  memoized.

    The rest of the `react-coding-style` rules describe how a component created
    with `React.memo` is written — its name, its props annotation, its
    `displayName` — so a component defined as a plain function passed every one of
    them, which is the case that costs the most.

    A component passed to a function the rule knows nothing about (`memoNamed(...)`
    and other higher order components, which may well memoize it) is left alone.
    Reported are the components bound to a name directly, and those wrapped in
    `React.forwardRef` alone. `ignoreName` exempts a component by name.

## 5.11.10

### Patch Changes

- cdb5c50: fix: resolve `types@>=X.Y` export conditions in the import resolver

    A package may choose its declaration file by the compiler's own version —
    jotai 3 ships `"types@>=5.5": "./dist/index.d.ts"` next to a plain `"types"`
    pointing at a stub whose whole content is its own file name. TypeScript reads
    the versioned key; the resolver behind `import-x/resolver` matches condition
    names as literal strings, so it took the plain `"types"` branch and resolved
    every subpath of such a package to that one stub. Two imports from one package
    then looked like the same module to `import-x/no-duplicates`, whose fixer
    merged them into an import naming things the entry point does not export.

    The config now states the `types@>=X.Y` conditions the running TypeScript
    satisfies, so those packages resolve to their real declarations.

- bd2ea5d: Update dependencies

## 5.11.9

### Patch Changes

- fe4a4d2: Update dependencies

## 5.11.8

### Patch Changes

- fed0b20: Update dependencies

## 5.11.7

### Patch Changes

- 0fbbe3e: Update dependencies

## 5.11.6

### Patch Changes

- 55a93f9: Correct the rationale documented on `vitest-coding-style/no-expect-to-strict-equal`, and pin the underlying behavior as executable tests.

    The rule's description claimed that `expect(X).toStrictEqual(Y)` "also checks type equality between X and Y". It is the other way round: every `expect` matcher is `<E>(expected: E) => void` and constrains nothing, while `assert.deepStrictEqual: <T>(actual: T, expected: T) => void` binds both arguments to one type parameter. That compile-time check is what the rule is for.

    The trade-off it makes in exchange is now written down too: Vitest's `assert.deepStrictEqual` is Chai's `deepEqual` under a second name — the same function object, not Node.js's `node:assert` function of that name — and compares structure without regard to prototypes, where `toStrictEqual` separates a class instance from a plain object of the same shape. A test that has to pin a class needs `assert.instanceOf` alongside it.

    No rule behavior changes.

- 68247c9: Resolve the binding behind `assert` and `expect` in the `vitest-coding-style` rules, instead of matching the identifier's spelling.

    `includeSource` puts in-source tests in ordinary `src/**` modules, so `eslintConfigForVitest()` cannot be scoped to `*.test.*` files and is applied to every file. Matching on the name alone therefore reported `assert(x)` imported from `node:assert` — whose fix output, `assert.isTrue`, does not exist there — along with any local named `assert` or `expect`. Those are no longer reported.

    The same change closes the opposite gap: `import { assert as a } from 'vitest'` is Vitest's `assert` under another name and is now recognized through the imported name. Fixes rewrite only the method, so the receiver keeps the name the file gave it (`a.ok(x)` becomes `a.isTrue(x)`, not `assert.isTrue(x)`).

    Affects `prefer-assert-is-true-over-assert`, `prefer-assert-is-false-over-assert-not-ok`, `prefer-assert-deep-strict-equal-over-deep-equal`, `prefer-assert-is-false-over-negated-assert-is-true`, `prefer-assert-is-true-over-negated-assert-is-false`, `prefer-assert-is-true-over-expect-true` and `prefer-assert-is-false-over-expect-false`. A codebase that imports these from Vitest under an alias may see reports it did not before.

## 5.11.5

### Patch Changes

- 2b9eff0: Update dependencies

## 5.11.4

### Patch Changes

- 89e14c8: Update dependencies

## 5.11.3

### Patch Changes

- 77b5bfe: Update dependencies

## 5.11.2

### Patch Changes

- bbe7b48: Update dependencies

## 5.11.1

### Patch Changes

- 30de8fa: Build with the native TypeScript compiler and drop Rollup. Each module in `dist/` is emitted by `tsc` as written, then the type tests, the in-source tests, the identity casts and the comments are removed from it. The declarations are unchanged, every module exports the same names as before, and the JavaScript is smaller: 1437 KB across these packages before, 1041 KB after.

    Two things change in the published JavaScript. `export` declarations appear inline rather than in a trailing `export { ... }` list, and the line structure is the source's rather than a bundler's, so a stack trace or a source map lands where the code was written.

    `github-settings-as-code` was already compiled by `tsc`; what it gains here is the removal pass, so its `dist/` no longer carries `expectType(...)` calls.

- Updated dependencies [30de8fa]
    - ts-data-forge@14.6.3

## 5.11.0

### Minor Changes

- 90b61b5: Add `ts-restrictions/prefer-dedent`, on at `error`: a string that spans source lines has to be a tagged template rather than a bare multi-line template literal.

    ```ts
    // reported
    const usage = `usage:
      cmd --flag`;

    // not reported
    const usage2 = dedent`
        usage:
          cmd --flag
    `;
    const usage3 = ['usage:', '  cmd --flag'].join('\n');
    ```

    A template literal keeps every character between its backticks, indentation included, so a multi-line one has to choose between a correct value with broken indentation (the first form above, written flush against the left margin) and intact indentation that has silently become part of the value. The second is the worse of the two: the string then depends on how deeply the expression happens to be nested, so extracting a function or wrapping the code in an `if` changes it, with nothing at the point of use to say so.

    The rule reports only. There is no fix, because wrapping an already-indented template in `dedent` changes its value and only a reader can say whether that was the intent.

    Not reported: any tagged template — the tag decides what the whitespace in its own template means, and `dedent`, `String.raw` and a `sql`/`gql` tag do not agree on that — and a template whose line breaks are all `\n` escapes, which occupies one source line and carries no indentation.

- e32fb6a: Turn `@stylistic/quotes` on, for the one thing no formatter does: report a template literal that has nothing left in it to be a template.

    ```ts
    // reported, and mechanical to fix
    const key = `--good`;

    // left alone: tagged, or carrying a substitution or a real line break
    const sql = dedent`
        select 1
    `;
    const label = `--${kind}`;
    const help = `usage:
      cmd --flag`;
    ```

    The rule is configured `['error', 'single', { allowTemplateLiterals: 'never', ignoreStringLiterals: true }]`. `ignoreStringLiterals` is what keeps it out of the formatter's way: eslint-config-prettier turns `quotes` off because the rule can disagree with the formatter over which quote a string gets, and with string literals ignored it is never asked — every quoted string stays with whatever quote the project's formatter prefers, single or double. What no formatter touches is the backtick: neither Prettier nor oxfmt will ever rewrite `` `a` `` into `'a'`, however little of a template is left in it.

    Only the three things `quotes` counts as using a feature of a template exempt it — a tag, a substitution, or a real line break. A backtick inside is not one of them, and needs no escape once the quotes change.

    `avoidEscape` is deliberately absent. On its own it does nothing here, since the string-literal branch returns early; set together with `allowTemplateLiterals: 'avoidEscape'` it would exempt every template whose text merely _contains_ a `'` — a far wider net than the escaping it is named for, and one that catches templates the formatter would otherwise turn into ordinary double-quoted strings needing no escape at all.

- d051208: Turn `functional/readonly-type` off.

    `ts-codemod-lib`'s `convertToReadonlyTransformer` performs the same normalization and more of it: the rule rewrites a type literal whose members are already `readonly` into `Readonly<{ ... }>`, while the transformer wraps the literal whether or not anything in it was readonly to begin with. Every type the transformer has touched is therefore in the form the rule wants before the rule runs — measured against the repository this config is developed in, the rule reports nothing at all across `libs/`, `apps/` and `tools/`, and it needs type information to say so.

    Projects that do not run that transformer and want the `Readonly<T>` spelling enforced by ESLint can turn the rule back on:

    ```js
    {
        rules: {
            'functional/readonly-type': ['error', 'generic'],
        },
    }
    ```

### Patch Changes

- d004c25: Update dependencies

## 5.10.5

### Patch Changes

- ce87449: Build with the native TypeScript compiler instead of Rollup. Each module in `dist/` is now emitted by `tsc` as written, with the type tests, in-source tests and identity casts removed afterwards, so `export` declarations appear inline rather than in a trailing `export { ... }` list. The declarations are unchanged and every module exports the same names as before.
- Updated dependencies [ce87449]
    - ts-data-forge@14.6.2

## 5.10.4

### Patch Changes

- 068de1d: Update dependencies

## 5.10.3

### Patch Changes

- 8d052b6: Update dependencies

## 5.10.2

### Patch Changes

- e69fe64: Update dependencies

## 5.10.1

### Patch Changes

- 057a4b7: Update dependencies

## 5.10.0

### Minor Changes

- 17523a3: Add the `ts-restrictions/prefer-nullish-coalescing-when-safe` rule (enabled as
  `error`) with an auto-fixer that rewrites `||` to `??` (and `||=` to `??=`)
  when the operand types prove the replacement cannot change the behavior.
  Unlike `@typescript-eslint/prefer-nullish-coalescing`, which reports every
  nullable `||` and offers only a suggestion because the rewrite may change
  what happens on falsy non-nullish values, this rule fires exactly when that
  case is impossible or unobservable, so the fix is applied by `--fix`:

    - the left-hand side is nullable and has no falsy value other than
      `null` / `undefined` (an object or array type, `1 | 2 | undefined`,
      `'a' | 'b' | null`, a symbol, …) — any right-hand side qualifies; or
    - the left-hand side's only possible falsy non-nullish value (`''` for
      strings, `false` for booleans, `0n` for `bigint`, a literal `0`) is exactly
      what the side-effect-free right-hand side evaluates to, so both operators
      produce the same value either way.

    When the same falsy-case condition holds but the left-hand side can _never_
    be nullish, `??` would never take its right-hand side at all, so the rule
    instead removes the redundant `|| <fallback>` entirely — `<string> || ''`
    becomes just the string, `<1 | 2> || 3` just the union; in the no-falsy-value
    case even a fallback with side effects may be dropped, because it was never
    evaluated.

    For `||=`, when the falsy case is reachable the target must additionally be a
    plain identifier, because on a property `||=` performs an assignment where
    `??=` performs none — observable through setters, `Proxy` traps, or a frozen
    receiver. The fixer parenthesizes an adjacent `&&` / `||` operand where the
    grammar requires it (`a && b || c` → `(a && b) ?? c`) and skips an
    unparenthesized `||` nested inside another logical expression.

## 5.9.5

### Patch Changes

- a26e6e6: Regenerate the rule option types with the record style unified to `ts-type-forge`'s `ReadonlyRecord<K, V>` (semantically identical to the previous `Readonly<Record<K, V>>` spelling). The rule-type generator now runs the codemod once more after `eslint --fix`, since `@typescript-eslint/consistent-indexed-object-style` used to re-introduce `Readonly<Record<...>>` after the codemod had already run.

## 5.9.4

### Patch Changes

- f00f042: Update dependencies

## 5.9.3

### Patch Changes

- 332fd6b: Update dependencies
- Updated dependencies [1fe0b59]
    - ts-data-forge@14.4.0

## 5.9.2

### Patch Changes

- 786fe2e: Update dependencies

## 5.9.1

### Patch Changes

- 7fa151b: Update dependencies

## 5.9.0

### Minor Changes

- f883ac1: Support eslint-plugin-unicorn v73.

    Five rules are new in v73 and the exported rule map has to name all of them.
    `no-unsafe-sqlite-interpolation` is on; `no-barrel-files` is off, because
    barrel files are how this repository is organized; the other three are off as
    stylistic, `single-line-block-comment-style` among them — its fix rewrites
    one-line JSDoc comments into three lines without the leading asterisk.

    `prefer-single-call` and `no-array-fill-with-reference-type` stopped reporting
    on code they used to flag, so the `eslint-disable` comments naming them are no
    longer needed and have gone.

### Patch Changes

- 4f8d4e3: Update dependencies

## 5.8.6

### Patch Changes

- 141ff02: Stop claiming to work with TypeScript 7. Both packages import the TypeScript
  compiler API, which version 7 no longer provides, so a consumer installing the
  declared peer range `>=5.0.0` and getting 7 hit

    ```text
    SyntaxError: The requested module 'typescript' does not provide an export named 'SyntaxKind'
    TypeError: Cannot read properties of undefined (reading 'Any')
    ```

    at load time, before any rule ran. The range is now `>=5.0.0 <7.0.0`.

## 5.8.5

### Patch Changes

- 3d6bca7: Declare `@eslint/core` and `@types/estree` as dependencies. Both are imported
  by modules this package publishes while being declared only as
  devDependencies. `@eslint/core` is the more serious of the two: the published
  `flat-config.d.mts` imports a type from it, so it resolved for consumers only
  when their package manager happened to hoist it out of `eslint` — under pnpm it
  does not, and type-checking against this config failed.
- 5e2a339: Drop the unused `@types/eslint` and `typescript-eslint` dependencies. ESLint 10
  ships its own type definitions, and the `typescript-eslint` meta-package was
  never imported — this config depends on `@typescript-eslint/parser`,
  `@typescript-eslint/utils` and the individual plugins directly.
- Updated dependencies [3d6bca7]
    - ts-data-forge@14.2.1
    - ts-type-forge@9.2.1

### Bug Fixes

- turn off unicorn/no-unreadable-for-of-expression ([#408](https://github.com/noshiro-pf/eslint-config-typed/issues/408)) ([016ead5](https://github.com/noshiro-pf/eslint-config-typed/commit/016ead54b20ee984b5a477a1b809d4e12c78e2c3))

## [5.8.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.8.2...v5.8.3) (2026-08-07)

### Bug Fixes

- make CI pass after the pnpm update ([#404](https://github.com/noshiro-pf/eslint-config-typed/issues/404)) ([2067cae](https://github.com/noshiro-pf/eslint-config-typed/commit/2067caeb747cff5217a7b83142c0d03ec19d4675))

## [5.8.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.8.1...v5.8.2) (2026-08-01)

### Bug Fixes

- bump typescript-eslint from 8.62.0 to 8.65.0 ([#393](https://github.com/noshiro-pf/eslint-config-typed/issues/393)) ([2829d4c](https://github.com/noshiro-pf/eslint-config-typed/commit/2829d4c4916825909212b3254e61be8daa1852e5))

## [5.8.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.8.0...v5.8.1) (2026-07-27)

### Bug Fixes

- remove trailing space from CODEOWNERS filename ([#389](https://github.com/noshiro-pf/eslint-config-typed/issues/389)) ([c5cf5e6](https://github.com/noshiro-pf/eslint-config-typed/commit/c5cf5e621f26a25a64a8c2114e94a4e003f0e22d))

# [5.8.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.7.0...v5.8.0) (2026-07-23)

### Features

- **ts-restrictions:** add prefer-curried-call rule ([#387](https://github.com/noshiro-pf/eslint-config-typed/issues/387)) ([263212b](https://github.com/noshiro-pf/eslint-config-typed/commit/263212b9faf54796d7251675876c874894ee5e89))

# [5.7.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.6.2...v5.7.0) (2026-07-22)

### Features

- add ts-restrictions/no-string-spread rule ([#386](https://github.com/noshiro-pf/eslint-config-typed/issues/386)) ([2f86ad9](https://github.com/noshiro-pf/eslint-config-typed/commit/2f86ad9d5a7c092f5530de1cb703d357dea3aa9d))

## [5.6.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.6.1...v5.6.2) (2026-07-21)

### Performance Improvements

- disable import-x resolution rules that are redundant with TypeScript ([#384](https://github.com/noshiro-pf/eslint-config-typed/issues/384)) ([d78e4ae](https://github.com/noshiro-pf/eslint-config-typed/commit/d78e4ae0f1b5957e9bb0472bac63f7a4fcb70205))

## [5.6.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.6.0...v5.6.1) (2026-07-20)

### Bug Fixes

- remove deprecated eslintConfigForTsDataForge from plugins defini… ([#383](https://github.com/noshiro-pf/eslint-config-typed/issues/383)) ([5de9552](https://github.com/noshiro-pf/eslint-config-typed/commit/5de9552cf61370bbb68d7634285d5a9154b42a86))

# [5.6.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.5.1...v5.6.0) (2026-07-20)

### Features

- deprecate eslintConfigForTsDataForge ([#374](https://github.com/noshiro-pf/eslint-config-typed/issues/374)) ([fbead79](https://github.com/noshiro-pf/eslint-config-typed/commit/fbead794d687ca12958074505014b6f020141f4c))

## [5.5.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.5.0...v5.5.1) (2026-07-20)

### Bug Fixes

- bump eslint-plugin-n from 18.2.1 to 18.2.2 ([#378](https://github.com/noshiro-pf/eslint-config-typed/issues/378)) ([6f378be](https://github.com/noshiro-pf/eslint-config-typed/commit/6f378bee3e49dd19076fd678486217bb5d70c637))

# [5.5.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.4.2...v5.5.0) (2026-07-20)

### Features

- **ts-data-forge:** update custom plugin for ts-data-forge v10 ([#373](https://github.com/noshiro-pf/eslint-config-typed/issues/373)) ([3689d25](https://github.com/noshiro-pf/eslint-config-typed/commit/3689d2517dfec3910658144ccbd0a505e120e485))

## [5.4.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.4.1...v5.4.2) (2026-07-13)

### Bug Fixes

- bump eslint-plugin-cypress from 6.4.1 to 6.4.2 ([#372](https://github.com/noshiro-pf/eslint-config-typed/issues/372)) ([052e837](https://github.com/noshiro-pf/eslint-config-typed/commit/052e83708fffcb6da459ac9e5565cc9b31e6485d))

## [5.4.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.4.0...v5.4.1) (2026-07-13)

### Bug Fixes

- bump eslint-plugin-eslint-plugin from 7.4.0 to 7.4.1 ([#370](https://github.com/noshiro-pf/eslint-config-typed/issues/370)) ([c5914b7](https://github.com/noshiro-pf/eslint-config-typed/commit/c5914b7f6b05404e2b1295e8861621c1ce8507c5))

# [5.4.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.3.3...v5.4.0) (2026-07-06)

### Features

- create canonical array methods rules ([#365](https://github.com/noshiro-pf/eslint-config-typed/issues/365)) ([a8f864b](https://github.com/noshiro-pf/eslint-config-typed/commit/a8f864ba1f32910c8e5990cd3c0406b642a985da))

## [5.3.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.3.2...v5.3.3) (2026-07-06)

### Bug Fixes

- bump typescript-eslint from 8.61.1 to 8.62.0 ([#364](https://github.com/noshiro-pf/eslint-config-typed/issues/364)) ([f5699b9](https://github.com/noshiro-pf/eslint-config-typed/commit/f5699b9ba946e853302fcdc92013ab0343a00a8e))

## [5.3.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.3.1...v5.3.2) (2026-07-06)

### Bug Fixes

- bump eslint-plugin-n from 18.1.0 to 18.2.1 ([#362](https://github.com/noshiro-pf/eslint-config-typed/issues/362)) ([d8a6c76](https://github.com/noshiro-pf/eslint-config-typed/commit/d8a6c76bf635fb050409167dd2e462d12e970d11))

## [5.3.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.3.0...v5.3.1) (2026-07-06)

### Bug Fixes

- bump @typescript-eslint/parser from 8.61.1 to 8.62.0 ([#360](https://github.com/noshiro-pf/eslint-config-typed/issues/360)) ([a33a7b9](https://github.com/noshiro-pf/eslint-config-typed/commit/a33a7b9cc26010576cb63cde8a0db6d5e29822d8))

# [5.3.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.2.0...v5.3.0) (2026-06-25)

### Features

- create ts-data-forge/prefer-num-safe-parse-float rule ([#356](https://github.com/noshiro-pf/eslint-config-typed/issues/356)) ([32bac9f](https://github.com/noshiro-pf/eslint-config-typed/commit/32bac9fc5c8f4360f435057e892c5a5161d529da))

# [5.2.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.1.3...v5.2.0) (2026-06-25)

### Features

- create ts-data-forge/prefer-num-safe-parse-int rule ([#355](https://github.com/noshiro-pf/eslint-config-typed/issues/355)) ([3de79b2](https://github.com/noshiro-pf/eslint-config-typed/commit/3de79b29762e5ed75cc4df3502b9924a0e87a531))

## [5.1.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.1.2...v5.1.3) (2026-06-25)

### Bug Fixes

- disable unicorn/no-top-level-side-effects ([#354](https://github.com/noshiro-pf/eslint-config-typed/issues/354)) ([f00a180](https://github.com/noshiro-pf/eslint-config-typed/commit/f00a1809cdf213ebbdb6354aa2f0d5e9be0ea1c8))

## [5.1.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.1.1...v5.1.2) (2026-06-24)

### Bug Fixes

- disable unicorn/no-unsafe-property-key ([#353](https://github.com/noshiro-pf/eslint-config-typed/issues/353)) ([b635e85](https://github.com/noshiro-pf/eslint-config-typed/commit/b635e85515adb66f08daeddc9720632a73fb7d1f))

## [5.1.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.1.0...v5.1.1) (2026-06-23)

### Bug Fixes

- fix new eslint-unicorn-rules ([#352](https://github.com/noshiro-pf/eslint-config-typed/issues/352)) ([72ed6ca](https://github.com/noshiro-pf/eslint-config-typed/commit/72ed6ca9e4971d40c2d5dbb6c3fee2841a4a33d0))

# [5.1.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v5.0.0...v5.1.0) (2026-06-23)

### Features

- create ts-data-forge/no-unnecessary-type-guard, prefer-comparison-over-nullish-guard rule ([#351](https://github.com/noshiro-pf/eslint-config-typed/issues/351)) ([7f79af8](https://github.com/noshiro-pf/eslint-config-typed/commit/7f79af8704efcd79fdeb2b0f69a67b8175788af9))

# [5.0.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.10.0...v5.0.0) (2026-06-22)

### Features

- **breaking:** update dependencies, enabling many rules ([#350](https://github.com/noshiro-pf/eslint-config-typed/issues/350)) ([4d93f28](https://github.com/noshiro-pf/eslint-config-typed/commit/4d93f28e18ca1e37af695396afa67ac754d47f19))

# [4.10.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.11...v4.10.0) (2026-06-22)

### Features

- add ts-restrictions/no-unnecessary-coalesce-undefined rule ([#349](https://github.com/noshiro-pf/eslint-config-typed/issues/349)) ([3264eb9](https://github.com/noshiro-pf/eslint-config-typed/commit/3264eb98d6d662d842b1654da957aae0e3f1410a))

## [4.9.11](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.10...v4.9.11) (2026-05-26)

### Bug Fixes

- bump eslint-plugin-cypress from 6.3.1 to 6.4.1 ([#332](https://github.com/noshiro-pf/eslint-config-typed/issues/332)) ([334a863](https://github.com/noshiro-pf/eslint-config-typed/commit/334a863f6764d7ada81a81dc5ce9b2cfb96e24c2))

## [4.9.10](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.9...v4.9.10) (2026-05-26)

### Bug Fixes

- bump @typescript-eslint/type-utils from 8.59.0 to 8.59.4 ([#331](https://github.com/noshiro-pf/eslint-config-typed/issues/331)) ([4422a67](https://github.com/noshiro-pf/eslint-config-typed/commit/4422a675d559cf2298f758845aa5f93cf4fd4410))

## [4.9.9](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.8...v4.9.9) (2026-05-17)

### Bug Fixes

- bump eslint-plugin-promise from 7.2.1 to 7.3.0 ([#324](https://github.com/noshiro-pf/eslint-config-typed/issues/324)) ([a266dc2](https://github.com/noshiro-pf/eslint-config-typed/commit/a266dc2218265cba05bb7ba0ccc822462c2b7db6))

## [4.9.8](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.7...v4.9.8) (2026-05-12)

### Bug Fixes

- fix dependencies ([#327](https://github.com/noshiro-pf/eslint-config-typed/issues/327)) ([184d843](https://github.com/noshiro-pf/eslint-config-typed/commit/184d84380059889624f6878952eb6ecd2229c380))

## [4.9.7](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.6...v4.9.7) (2026-05-11)

### Bug Fixes

- update dependencies and import ts-type-forge explicitly ([#325](https://github.com/noshiro-pf/eslint-config-typed/issues/325)) ([7390bbd](https://github.com/noshiro-pf/eslint-config-typed/commit/7390bbd570af3c90a4b7edcc8d2d0c58b9198849))

## [4.9.6](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.5...v4.9.6) (2026-04-30)

### Bug Fixes

- fix dependencies ([#321](https://github.com/noshiro-pf/eslint-config-typed/issues/321)) ([2ef258a](https://github.com/noshiro-pf/eslint-config-typed/commit/2ef258a6d6b3ce1c39bce0b341eeb3d386ccfbde))

## [4.9.5](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.4...v4.9.5) (2026-04-30)

### Bug Fixes

- remove src/globals.d.mts and update dependencies ([#320](https://github.com/noshiro-pf/eslint-config-typed/issues/320)) ([e563695](https://github.com/noshiro-pf/eslint-config-typed/commit/e563695be3273933326d31757894f45ddb94715d))

## [4.9.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.3...v4.9.4) (2026-04-23)

### Bug Fixes

- update deps ([#309](https://github.com/noshiro-pf/eslint-config-typed/issues/309)) ([a378c0e](https://github.com/noshiro-pf/eslint-config-typed/commit/a378c0e94e9f1837a090e9c296441c1c7ccf0d9f))

## [4.9.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.2...v4.9.3) (2026-04-23)

### Bug Fixes

- bump @vitest/eslint-plugin from 1.6.14 to 1.6.15 ([#306](https://github.com/noshiro-pf/eslint-config-typed/issues/306)) ([7cde944](https://github.com/noshiro-pf/eslint-config-typed/commit/7cde9441be9c910402028d06f000c5e832879381))

## [4.9.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.1...v4.9.2) (2026-04-14)

### Bug Fixes

- Modified to also recognize destructuring using string/number literal keys ([#303](https://github.com/noshiro-pf/eslint-config-typed/issues/303)) ([9b26c2f](https://github.com/noshiro-pf/eslint-config-typed/commit/9b26c2fcf62ad2d3b5bff55399797a538d528dfc))

## [4.9.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.9.0...v4.9.1) (2026-04-12)

### Bug Fixes

- Make it irrelevant whether there are blank lines around the default case ([#299](https://github.com/noshiro-pf/eslint-config-typed/issues/299)) ([183c5be](https://github.com/noshiro-pf/eslint-config-typed/commit/183c5bebaf7667fc918900948f12256c07c365de))

# [4.9.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.8.0...v4.9.0) (2026-04-03)

### Features

- turn off strict-void-return ([#291](https://github.com/noshiro-pf/eslint-config-typed/issues/291)) ([0d4216d](https://github.com/noshiro-pf/eslint-config-typed/commit/0d4216d53f0e1f1aaa816861bd8e760fd4ddab4c))

# [4.8.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.7...v4.8.0) (2026-03-27)

### Features

- Update rule configs ([#286](https://github.com/noshiro-pf/eslint-config-typed/issues/286)) ([7ad046a](https://github.com/noshiro-pf/eslint-config-typed/commit/7ad046ad63dcac07b42bd9360ecdf81318daaa11))

## [4.7.7](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.6...v4.7.7) (2026-03-25)

### Bug Fixes

- bump ts-data-forge from 6.5.0 to 6.6.0 ([#282](https://github.com/noshiro-pf/eslint-config-typed/issues/282)) ([8dc2ade](https://github.com/noshiro-pf/eslint-config-typed/commit/8dc2ade1f4fc444a46065b06d3465846976795b4))

## [4.7.6](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.5...v4.7.6) (2026-03-25)

### Bug Fixes

- bump typescript-eslint from 8.56.0 to 8.57.0 ([#281](https://github.com/noshiro-pf/eslint-config-typed/issues/281)) ([78253be](https://github.com/noshiro-pf/eslint-config-typed/commit/78253beb1d0fc8c77e54933d8234a9cfa285705a))

## [4.7.5](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.4...v4.7.5) (2026-03-16)

### Bug Fixes

- bump eslint-plugin-eslint-plugin from 7.3.1 to 7.3.2 ([#272](https://github.com/noshiro-pf/eslint-config-typed/issues/272)) ([90e1336](https://github.com/noshiro-pf/eslint-config-typed/commit/90e133612b2b2401364fb280f8e7fd2cc90620cc))

## [4.7.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.3...v4.7.4) (2026-03-09)

### Bug Fixes

- bump globals from 17.3.0 to 17.4.0 ([#267](https://github.com/noshiro-pf/eslint-config-typed/issues/267)) ([253660f](https://github.com/noshiro-pf/eslint-config-typed/commit/253660f312c78aa2db59cae570d7b9fc43ec038f))

## [4.7.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.2...v4.7.3) (2026-03-09)

### Bug Fixes

- bump eslint-plugin-react-refresh from 0.5.1 to 0.5.2 ([#263](https://github.com/noshiro-pf/eslint-config-typed/issues/263)) ([6ffda54](https://github.com/noshiro-pf/eslint-config-typed/commit/6ffda541ae0ef4edcf44389681d4ef7e56d94780))

## [4.7.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.1...v4.7.2) (2026-03-02)

### Bug Fixes

- bump eslint from 9.39.2 to 9.39.3 ([#262](https://github.com/noshiro-pf/eslint-config-typed/issues/262)) ([2862935](https://github.com/noshiro-pf/eslint-config-typed/commit/28629359c2aea4b73c3b2bb5a837492ddeb9b605))

## [4.7.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.7.0...v4.7.1) (2026-03-02)

### Bug Fixes

- bump @eslint/js from 9.39.2 to 9.39.3 ([#261](https://github.com/noshiro-pf/eslint-config-typed/issues/261)) ([f2e9095](https://github.com/noshiro-pf/eslint-config-typed/commit/f2e9095558835f68cd5d09a3e394668328baa074))

# [4.7.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.6.4...v4.7.0) (2026-03-02)

### Features

- update eslint plugins and repo rulesets ([#259](https://github.com/noshiro-pf/eslint-config-typed/issues/259)) ([6955506](https://github.com/noshiro-pf/eslint-config-typed/commit/6955506b9db06bb5df522918fd191d90eac0c67f))

## [4.6.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.6.3...v4.6.4) (2026-02-23)

### Bug Fixes

- bump typescript-eslint from 8.54.0 to 8.55.0 ([#252](https://github.com/noshiro-pf/eslint-config-typed/issues/252)) ([1571432](https://github.com/noshiro-pf/eslint-config-typed/commit/157143227dbd7887b99567c8c54405f0ee255f82))

## [4.6.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.6.2...v4.6.3) (2026-02-23)

### Bug Fixes

- bump @typescript-eslint/type-utils from 8.54.0 to 8.55.0 ([#253](https://github.com/noshiro-pf/eslint-config-typed/issues/253)) ([532eb1b](https://github.com/noshiro-pf/eslint-config-typed/commit/532eb1b0759444b79464f79ec496f368182ad8c6))

## [4.6.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.6.1...v4.6.2) (2026-02-11)

### Bug Fixes

- fix preferIsRecordAndHasKey fixer ([#245](https://github.com/noshiro-pf/eslint-config-typed/issues/245)) ([8122fc8](https://github.com/noshiro-pf/eslint-config-typed/commit/8122fc8b1077aee8b7cdc81c5501ad0abb879de6))

## [4.6.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.6.0...v4.6.1) (2026-02-02)

### Bug Fixes

- bump globals from 17.0.0 to 17.1.0 ([#239](https://github.com/noshiro-pf/eslint-config-typed/issues/239)) ([665412b](https://github.com/noshiro-pf/eslint-config-typed/commit/665412b101d75ddbaf3c39926b122eb0dfab92ee))

# [4.6.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.5.0...v4.6.0) (2026-01-22)

### Features

- add new Playwright rules and update existing ones ([#224](https://github.com/noshiro-pf/eslint-config-typed/issues/224)) ([5c88361](https://github.com/noshiro-pf/eslint-config-typed/commit/5c88361c046117c9acd304ec4fee525ba16e7653))

# [4.5.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.4.1...v4.5.0) (2026-01-15)

### Features

- update ESLint rules and types ([#218](https://github.com/noshiro-pf/eslint-config-typed/issues/218)) ([7b9000e](https://github.com/noshiro-pf/eslint-config-typed/commit/7b9000ea8622f306c26ed74d60e758b50b2d4112))

## [4.4.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.4.0...v4.4.1) (2026-01-08)

### Bug Fixes

- support rest parameters in check-destructuring-completeness ([#211](https://github.com/noshiro-pf/eslint-config-typed/issues/211)) ([7f2a032](https://github.com/noshiro-pf/eslint-config-typed/commit/7f2a032ca70ed8c6421346342102d7fb49e3a3d3))

# [4.4.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.3.1...v4.4.0) (2026-01-06)

### Features

- improve error handling in lintFix function and update ESLint rules ([#210](https://github.com/noshiro-pf/eslint-config-typed/issues/210)) ([ddf5721](https://github.com/noshiro-pf/eslint-config-typed/commit/ddf57213a42fad1fff56720eab1cf8409b02ca23))

## [4.3.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.3.0...v4.3.1) (2026-01-05)

### Bug Fixes

- bump @sindresorhus/is from 7.1.1 to 7.2.0 ([#206](https://github.com/noshiro-pf/eslint-config-typed/issues/206)) ([1669d03](https://github.com/noshiro-pf/eslint-config-typed/commit/1669d0338d96a6118340c202eac74da2f16927f0))

# [4.3.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.2.1...v4.3.0) (2025-12-30)

### Features

- ts-data-forge rules ([#205](https://github.com/noshiro-pf/eslint-config-typed/issues/205)) ([a519183](https://github.com/noshiro-pf/eslint-config-typed/commit/a519183a179149e605214fcb4800c0e734e5e46d))

## [4.2.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.2.0...v4.2.1) (2025-12-29)

### Bug Fixes

- bump eslint-plugin-testing-library from 7.15.1 to 7.15.2 ([#202](https://github.com/noshiro-pf/eslint-config-typed/issues/202)) ([fcd492d](https://github.com/noshiro-pf/eslint-config-typed/commit/fcd492d8fbd6c89730e2a233c6ebb2fe3ea4a083))

# [4.2.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.1.0...v4.2.0) (2025-12-27)

### Features

- add new ESLint rules for Jest, Testing Library, Vitest, and TypeScript ([#199](https://github.com/noshiro-pf/eslint-config-typed/issues/199)) ([e98eede](https://github.com/noshiro-pf/eslint-config-typed/commit/e98eede7b1ab93439b42b7937780a36ced4f3cee))

# [4.1.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.9...v4.1.0) (2025-12-21)

### Features

- add eslint-plugin-immer-coding-style ([#192](https://github.com/noshiro-pf/eslint-config-typed/issues/192)) ([97ccdbc](https://github.com/noshiro-pf/eslint-config-typed/commit/97ccdbc2a8d1a7340e45aef2e9174491525e39b0))

## [4.0.9](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.8...v4.0.9) (2025-12-15)

### Bug Fixes

- bump @vitest/eslint-plugin from 1.5.1 to 1.5.2 ([#189](https://github.com/noshiro-pf/eslint-config-typed/issues/189)) ([546c63a](https://github.com/noshiro-pf/eslint-config-typed/commit/546c63ac45c1051a18544870930ed8a775e31ab3))

## [4.0.8](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.7...v4.0.8) (2025-12-14)

### Bug Fixes

- fix useMemoHooksStyleRule to handle const assertion correctly ([#188](https://github.com/noshiro-pf/eslint-config-typed/issues/188)) ([8e17804](https://github.com/noshiro-pf/eslint-config-typed/commit/8e178046d469238c0facb6a9724e685683a1f879))

## [4.0.7](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.6...v4.0.7) (2025-12-12)

### Bug Fixes

- fix react-coding-style/display-name behavior ([#185](https://github.com/noshiro-pf/eslint-config-typed/issues/185)) ([f09be91](https://github.com/noshiro-pf/eslint-config-typed/commit/f09be9189a2774c2662e01e28cdb3d1ee03dd9fd))

## [4.0.6](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.5...v4.0.6) (2025-12-11)

### Bug Fixes

- fix releases ([#184](https://github.com/noshiro-pf/eslint-config-typed/issues/184)) ([db8aa6e](https://github.com/noshiro-pf/eslint-config-typed/commit/db8aa6ef21d9ec7a0edcd42f59fa8b6ce95fa85a))
- fix some schemas ([#182](https://github.com/noshiro-pf/eslint-config-typed/issues/182)) ([8d455fe](https://github.com/noshiro-pf/eslint-config-typed/commit/8d455fed997b33af0c20b846645377580df163fd))
- set minimumReleaseAge ([#181](https://github.com/noshiro-pf/eslint-config-typed/issues/181)) ([f0d5737](https://github.com/noshiro-pf/eslint-config-typed/commit/f0d5737dc34e76e5ebf3b8a18cc4b5daa91e6b79))

## [4.0.5](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.4...v4.0.5) (2025-12-01)

### Bug Fixes

- rename vitest-globals to allow writing tsconfig types field without extensions ([#165](https://github.com/noshiro-pf/eslint-config-typed/issues/165)) ([930f22f](https://github.com/noshiro-pf/eslint-config-typed/commit/930f22fbae5dd07f3531888759f98fafad1b192d))

## [4.0.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.3...v4.0.4) (2025-12-01)

### Bug Fixes

- rename vitest-globals to allow writing tsconfig types field without extensions ([#164](https://github.com/noshiro-pf/eslint-config-typed/issues/164)) ([6527665](https://github.com/noshiro-pf/eslint-config-typed/commit/6527665d2a4d5307e01969c2b917825a985952f4))

## [4.0.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.2...v4.0.3) (2025-11-29)

### Bug Fixes

- fix package.json files field ([#163](https://github.com/noshiro-pf/eslint-config-typed/issues/163)) ([5eaac51](https://github.com/noshiro-pf/eslint-config-typed/commit/5eaac519f67f3653d353d58da8f0edccd8feae8a))

## [4.0.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.1...v4.0.2) (2025-11-28)

### Bug Fixes

- fix vitest globals path ([#162](https://github.com/noshiro-pf/eslint-config-typed/issues/162)) ([49baadb](https://github.com/noshiro-pf/eslint-config-typed/commit/49baadb5c460fc53c3c18cb64ee468e314a0645e))

## [4.0.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v4.0.0...v4.0.1) (2025-11-28)

### Bug Fixes

- fix vitest global type export ([#161](https://github.com/noshiro-pf/eslint-config-typed/issues/161)) ([0a3819a](https://github.com/noshiro-pf/eslint-config-typed/commit/0a3819a2da4d5a2d8379462a2b821cc5522595ae))

# [4.0.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.14.1...v4.0.0) (2025-11-27)

### Features

- **breaking:** update vitest-coding-style ([#160](https://github.com/noshiro-pf/eslint-config-typed/issues/160)) ([c18af08](https://github.com/noshiro-pf/eslint-config-typed/commit/c18af089a1866bae8b5798af26079a36adc93431))

## [3.14.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.14.0...v3.14.1) (2025-11-26)

### Bug Fixes

- update dependencies and refactor scripts ([#159](https://github.com/noshiro-pf/eslint-config-typed/issues/159)) ([a9ba53b](https://github.com/noshiro-pf/eslint-config-typed/commit/a9ba53b007ac96fb5998552aaab23651dfc044ba))

# [3.14.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.7...v3.14.0) (2025-11-26)

### Features

- add vitest-coding-style rules ([#158](https://github.com/noshiro-pf/eslint-config-typed/issues/158)) ([864bae3](https://github.com/noshiro-pf/eslint-config-typed/commit/864bae3ecea9a022956315367e997374197954ce))

## [3.13.7](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.6...v3.13.7) (2025-11-24)

### Bug Fixes

- bump eslint-plugin-math from 0.13.0 to 0.13.1 ([#151](https://github.com/noshiro-pf/eslint-config-typed/issues/151)) ([d0e8e52](https://github.com/noshiro-pf/eslint-config-typed/commit/d0e8e52ebd77655aaa94be76ab8a7299e991065e))

## [3.13.6](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.5...v3.13.6) (2025-11-21)

### Bug Fixes

- update rule settings ([#150](https://github.com/noshiro-pf/eslint-config-typed/issues/150)) ([747331c](https://github.com/noshiro-pf/eslint-config-typed/commit/747331c4c24448a03e7687960d4d246c5a58e1d0))

## [3.13.5](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.4...v3.13.5) (2025-11-20)

### Bug Fixes

- update rule options of @typescript-eslint/consistent-type-assertions ([#148](https://github.com/noshiro-pf/eslint-config-typed/issues/148)) ([2dbd3f0](https://github.com/noshiro-pf/eslint-config-typed/commit/2dbd3f05e6994d0b8e50ec8ece8246b039e024d2))

## [3.13.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.3...v3.13.4) (2025-11-19)

### Bug Fixes

- update dependencies to fix vulnerabilities ([#147](https://github.com/noshiro-pf/eslint-config-typed/issues/147)) ([0e14279](https://github.com/noshiro-pf/eslint-config-typed/commit/0e142791d996b250ba72d48d3fe0a3efaeff2162))

## [3.13.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.2...v3.13.3) (2025-11-15)

### Bug Fixes

- fix import-x/newline-after-import rule setting ([#145](https://github.com/noshiro-pf/eslint-config-typed/issues/145)) ([2482012](https://github.com/noshiro-pf/eslint-config-typed/commit/2482012812dfa6f38762ff474a2115fec36118b1))

## [3.13.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.1...v3.13.2) (2025-11-15)

### Bug Fixes

- fix exports ([#143](https://github.com/noshiro-pf/eslint-config-typed/issues/143)) ([cf02ab3](https://github.com/noshiro-pf/eslint-config-typed/commit/cf02ab35a227f396348f735a63ba82650eaf3bbd))

## [3.13.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.13.0...v3.13.1) (2025-11-15)

### Bug Fixes

- fix dependencies ([#142](https://github.com/noshiro-pf/eslint-config-typed/issues/142)) ([145e2cf](https://github.com/noshiro-pf/eslint-config-typed/commit/145e2cf041e7288f87032552311d1839f26d3ef1))

# [3.13.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.12.0...v3.13.0) (2025-11-15)

### Features

- update padding-line-between-statements config ([#141](https://github.com/noshiro-pf/eslint-config-typed/issues/141)) ([217dd57](https://github.com/noshiro-pf/eslint-config-typed/commit/217dd57feb02d556e8b645582d4171d4f0585d9e))

# [3.12.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.11.0...v3.12.0) (2025-11-15)

### Features

- add eslint-plugin-math ([#140](https://github.com/noshiro-pf/eslint-config-typed/issues/140)) ([a3a70de](https://github.com/noshiro-pf/eslint-config-typed/commit/a3a70de8b5fa7a5fa9462ba1988e19e0ffec3eba))

# [3.11.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.10.0...v3.11.0) (2025-11-15)

### Features

- add eslint-plugin-n ([#138](https://github.com/noshiro-pf/eslint-config-typed/issues/138)) ([bcc05b4](https://github.com/noshiro-pf/eslint-config-typed/commit/bcc05b414204d802b7fdb752a1ecf5a44d37b94d))

# [3.10.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.9.0...v3.10.0) (2025-11-15)

### Features

- add react-coding-style/display-name rule ([#137](https://github.com/noshiro-pf/eslint-config-typed/issues/137)) ([754cee8](https://github.com/noshiro-pf/eslint-config-typed/commit/754cee8f32a9a242c099b982dac469a402d3f1ad))

# [3.9.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.8.1...v3.9.0) (2025-11-15)

### Features

- support named imports from react in react-coding-style plugin rules ([#136](https://github.com/noshiro-pf/eslint-config-typed/issues/136)) ([eaed96d](https://github.com/noshiro-pf/eslint-config-typed/commit/eaed96de15f7de18233f0d800dfbc9e8b3ebbd19))

## [3.8.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.8.0...v3.8.1) (2025-11-15)

### Bug Fixes

- fix ts-restrictions/no-restricted-cast-name rule ([#135](https://github.com/noshiro-pf/eslint-config-typed/issues/135)) ([a7d2cf0](https://github.com/noshiro-pf/eslint-config-typed/commit/a7d2cf059bc2c12de7d96c5ab9dfc6d7081f284f))

# [3.8.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.7.1...v3.8.0) (2025-11-14)

### Features

- add ts-restrictions/check-destructuring-completeness rule ([#134](https://github.com/noshiro-pf/eslint-config-typed/issues/134)) ([3ca2e7a](https://github.com/noshiro-pf/eslint-config-typed/commit/3ca2e7a0fddc47bed3e94e78d2eb16305739634b))

## [3.7.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.7.0...v3.7.1) (2025-11-14)

### Bug Fixes

- fix exports ([#133](https://github.com/noshiro-pf/eslint-config-typed/issues/133)) ([ccdcc8c](https://github.com/noshiro-pf/eslint-config-typed/commit/ccdcc8c85cb3c6b19c492cd7d315ddf39c43b5cb))

# [3.7.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.6.0...v3.7.0) (2025-11-14)

### Features

- create eslint-plugin-ts-restrictions ([#132](https://github.com/noshiro-pf/eslint-config-typed/issues/132)) ([62715c8](https://github.com/noshiro-pf/eslint-config-typed/commit/62715c8fc27c58e1a66997c45982c3630f947361))

# [3.6.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.5.2...v3.6.0) (2025-11-14)

### Features

- enable @stylistic/padding-line-between-statements rule ([#130](https://github.com/noshiro-pf/eslint-config-typed/issues/130)) ([0ca76ed](https://github.com/noshiro-pf/eslint-config-typed/commit/0ca76eda8c2e166a1aa88612554d9769638f725d))

## [3.5.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.5.1...v3.5.2) (2025-11-13)

### Bug Fixes

- update dependencies ([#128](https://github.com/noshiro-pf/eslint-config-typed/issues/128)) ([9b70bf9](https://github.com/noshiro-pf/eslint-config-typed/commit/9b70bf99d066e0c217426f473585827fa5ce597a))

## [3.5.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.5.0...v3.5.1) (2025-11-10)

### Bug Fixes

- turn off conflicting rule ([#127](https://github.com/noshiro-pf/eslint-config-typed/issues/127)) ([c8db657](https://github.com/noshiro-pf/eslint-config-typed/commit/c8db657f402a5f7a4bb4a1f1083841e56de00957))

# [3.5.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.4.0...v3.5.0) (2025-11-10)

### Features

- add custom lint rule vitest-coding-style/no-expect-to-strict-equal ([#126](https://github.com/noshiro-pf/eslint-config-typed/issues/126)) ([12bb6e5](https://github.com/noshiro-pf/eslint-config-typed/commit/12bb6e5bcfdfee5ef03093506138facd0d810fea))

# [3.4.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.3.0...v3.4.0) (2025-11-08)

### Features

- add @stylistic/eslint-plugin ([#121](https://github.com/noshiro-pf/eslint-config-typed/issues/121)) ([b28952a](https://github.com/noshiro-pf/eslint-config-typed/commit/b28952a6dd0ad7448f9106897ff16e29aac8e959))

# [3.3.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.2.1...v3.3.0) (2025-11-08)

### Features

- replace eslint-plugin-vitest with @vitest/eslint-plugin ([#120](https://github.com/noshiro-pf/eslint-config-typed/issues/120)) ([be92479](https://github.com/noshiro-pf/eslint-config-typed/commit/be924797e19e94e0ae3c45b286cdb00e183b4745))

## [3.2.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.2.0...v3.2.1) (2025-11-05)

### Bug Fixes

- fix dependencies ([#119](https://github.com/noshiro-pf/eslint-config-typed/issues/119)) ([8ec65c3](https://github.com/noshiro-pf/eslint-config-typed/commit/8ec65c3b09a53fc0c94523b309b4925871f36a8e))

# [3.2.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.1.4...v3.2.0) (2025-11-05)

### Features

- update rules ([#118](https://github.com/noshiro-pf/eslint-config-typed/issues/118)) ([82aa70b](https://github.com/noshiro-pf/eslint-config-typed/commit/82aa70b1350f6cfdeca4e37b09255576ada9939c))

## [3.1.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.1.3...v3.1.4) (2025-11-05)

### Bug Fixes

- bump eslint from 9.38.0 to 9.39.0 ([#116](https://github.com/noshiro-pf/eslint-config-typed/issues/116)) ([d2742f1](https://github.com/noshiro-pf/eslint-config-typed/commit/d2742f129e4de8110a64658848f6ffdd9d8bec85))

## [3.1.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.1.2...v3.1.3) (2025-11-05)

### Bug Fixes

- fix import-x settings ([#117](https://github.com/noshiro-pf/eslint-config-typed/issues/117)) ([342ab1c](https://github.com/noshiro-pf/eslint-config-typed/commit/342ab1c4fa4cb5f4ec0351ab2dd72cfd8e2bbf27))

## [3.1.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.1.1...v3.1.2) (2025-11-03)

### Bug Fixes

- bump @eslint/js from 9.38.0 to 9.39.0 ([#115](https://github.com/noshiro-pf/eslint-config-typed/issues/115)) ([a1a775d](https://github.com/noshiro-pf/eslint-config-typed/commit/a1a775df8c538aecd523042fb9338e0ac4f9d476))

## [3.1.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.1.0...v3.1.1) (2025-11-02)

### Bug Fixes

- update dependencies ([#110](https://github.com/noshiro-pf/eslint-config-typed/issues/110)) ([a68cf95](https://github.com/noshiro-pf/eslint-config-typed/commit/a68cf9537b98dcfffb94112d1f0b7c57903a8a91))

# [3.1.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v3.0.0...v3.1.0) (2025-11-02)

### Features

- eslint-plugin-import-x ([#109](https://github.com/noshiro-pf/eslint-config-typed/issues/109)) ([336ec61](https://github.com/noshiro-pf/eslint-config-typed/commit/336ec616effb52e452598859263bb7a81b22383d))

# [3.0.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v2.3.2...v3.0.0) (2025-10-31)

### Features

- **breaking:** create react-coding-style-rules ([#107](https://github.com/noshiro-pf/eslint-config-typed/issues/107)) ([3c59507](https://github.com/noshiro-pf/eslint-config-typed/commit/3c595079306f02edca5e1c978271669bbdf0b1c9))

### BREAKING CHANGES

- **breaking:** - Removed `restrictedSyntaxForReact` (Replaced by `eslintPluginReactCodingStyle`)

## [2.3.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v2.3.1...v2.3.2) (2025-10-30)

### Bug Fixes

- update ignore list ([#104](https://github.com/noshiro-pf/eslint-config-typed/issues/104)) ([df100dc](https://github.com/noshiro-pf/eslint-config-typed/commit/df100dc398daca9f7036cca2adeb2bb3c29d486e))

## [2.3.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v2.3.0...v2.3.1) (2025-10-30)

### Bug Fixes

- update config list and remove duplicate rules ([#103](https://github.com/noshiro-pf/eslint-config-typed/issues/103)) ([f9a440f](https://github.com/noshiro-pf/eslint-config-typed/commit/f9a440f0320ef45905f2cbaa8fd2af487d62a3ab))

# [2.3.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v2.2.1...v2.3.0) (2025-10-29)

### Features

- fork eslint-plugin-strict-dependencies as a local plugin ([#102](https://github.com/noshiro-pf/eslint-config-typed/issues/102)) ([f093067](https://github.com/noshiro-pf/eslint-config-typed/commit/f093067011bc9d34029b45dc4514e6cb8ccaf93b))

## [2.2.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v2.2.0...v2.2.1) (2025-10-29)

### Bug Fixes

- treat RegExp as readonly in @typescript-eslint/prefer-readonly-parameter-types ([#101](https://github.com/noshiro-pf/eslint-config-typed/issues/101)) ([63b1ebf](https://github.com/noshiro-pf/eslint-config-typed/commit/63b1ebf03ef6964f2b820cc10de5f56d8d82d420))

# [2.2.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v2.1.0...v2.2.0) (2025-10-28)

### Features

- export restrictedSyntax and restrictedSyntaxForReact; update ignore list ([#99](https://github.com/noshiro-pf/eslint-config-typed/issues/99)) ([1ec3225](https://github.com/noshiro-pf/eslint-config-typed/commit/1ec3225865ba4bd07d7d5eba9cc5e75063c7f7d0))

# [2.1.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v2.0.0...v2.1.0) (2025-10-27)

### Features

- update plugins and ignore list ([#97](https://github.com/noshiro-pf/eslint-config-typed/issues/97)) ([2ca61c8](https://github.com/noshiro-pf/eslint-config-typed/commit/2ca61c800379090a6cce21585e5b36d2cdcc9ea4))

# [2.0.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.8.1...v2.0.0) (2025-10-26)

### Features

- **breaking:** update rule settings and configs ([#87](https://github.com/noshiro-pf/eslint-config-typed/issues/87)) ([48ccb65](https://github.com/noshiro-pf/eslint-config-typed/commit/48ccb6503b4976d4f98d2e48960eda490a38b69c))

### BREAKING CHANGES

- **breaking:** - Renamed all `eslintFlatConfigFor<Something>` to `eslintConfigFor<Something>`

* Added `eslintConfigForBrowser` and `eslintConfigForNodeJs`
* Updated rule settings in various configs for stricter linting
* Added `defineConfig` utility
* Removed unintentionally exported `RestrictedImportsOption` type
* Removed unintentionally exported internal implementations of `eslint-plugin-total-functions` and `eslint-plugin-tree-shakable` from exports
* Updated README

## [1.8.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.8.0...v1.8.1) (2025-10-23)

### Bug Fixes

- disable sort-destructure-keys rule ([#86](https://github.com/noshiro-pf/eslint-config-typed/issues/86)) ([ac64198](https://github.com/noshiro-pf/eslint-config-typed/commit/ac64198f33699ec47a7ae174c1f4ec97f8d21a22))

# [1.8.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.7.1...v1.8.0) (2025-10-23)

### Features

- add eslint-plugin-sort-destructure-keys ([#84](https://github.com/noshiro-pf/eslint-config-typed/issues/84)) ([05cc71d](https://github.com/noshiro-pf/eslint-config-typed/commit/05cc71d8c633b76871e097ffc08aee471a6305c0))

## [1.7.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.7.0...v1.7.1) (2025-10-16)

### Bug Fixes

- update packages ([#77](https://github.com/noshiro-pf/eslint-config-typed/issues/77)) ([7c6690c](https://github.com/noshiro-pf/eslint-config-typed/commit/7c6690c101235cf5244ac26d87a79b2b2caac9dd))

# [1.7.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.6.0...v1.7.0) (2025-10-11)

### Features

- update eslint plugins ([#68](https://github.com/noshiro-pf/eslint-config-typed/issues/68)) ([646c7f0](https://github.com/noshiro-pf/eslint-config-typed/commit/646c7f0eeeb91c33d772187b3c1aff9fe91eef18))

# [1.6.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.5.0...v1.6.0) (2025-10-11)

### Features

- update rules ([#66](https://github.com/noshiro-pf/eslint-config-typed/issues/66)) ([9cc8f28](https://github.com/noshiro-pf/eslint-config-typed/commit/9cc8f289f8e570a192a8e0fde17b0ffbb61f5eb6))

# [1.5.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.4.0...v1.5.0) (2025-10-11)

### Features

- add withDefaultOption utility ([#64](https://github.com/noshiro-pf/eslint-config-typed/issues/64)) ([db82ba8](https://github.com/noshiro-pf/eslint-config-typed/commit/db82ba8ab7a250bbcde707a2e5c1e9f141a24a68))

# [1.4.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.3.0...v1.4.0) (2025-10-11)

### Features

- fix gen-rule-type scripts and fix rules ([#65](https://github.com/noshiro-pf/eslint-config-typed/issues/65)) ([5f20ce9](https://github.com/noshiro-pf/eslint-config-typed/commit/5f20ce9703e69e240bed9f03156aeac5b119f51c))

# [1.3.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.12...v1.3.0) (2025-10-11)

### Features

- export defineKnownRules utility ([#63](https://github.com/noshiro-pf/eslint-config-typed/issues/63)) ([b977b05](https://github.com/noshiro-pf/eslint-config-typed/commit/b977b05553624c22d834539bbba205a56036808f))

## [1.2.12](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.11...v1.2.12) (2025-10-04)

### Bug Fixes

- bump eslint-plugin-testing-library from 7.8.0 to 7.11.0 ([#53](https://github.com/noshiro-pf/eslint-config-typed/issues/53)) ([f6426a2](https://github.com/noshiro-pf/eslint-config-typed/commit/f6426a2e2b658bfc84ab52d0cfca6582faea765d))

## [1.2.11](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.10...v1.2.11) (2025-10-04)

### Bug Fixes

- bump eslint-plugin-react-refresh from 0.4.18 to 0.4.23 ([#55](https://github.com/noshiro-pf/eslint-config-typed/issues/55)) ([9dcebb1](https://github.com/noshiro-pf/eslint-config-typed/commit/9dcebb1857593f8a3fbf81c1f624e3671b52568e))

## [1.2.10](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.9...v1.2.10) (2025-10-04)

### Bug Fixes

- bump eslint-plugin-react from 7.37.4 to 7.37.5 ([#54](https://github.com/noshiro-pf/eslint-config-typed/issues/54)) ([e9c5661](https://github.com/noshiro-pf/eslint-config-typed/commit/e9c5661c14213c23dba29e9a9fa542063ce75a73))

## [1.2.9](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.8...v1.2.9) (2025-10-04)

### Bug Fixes

- bump eslint-plugin-prefer-arrow-functions from 3.8.1 to 3.9.1 ([#52](https://github.com/noshiro-pf/eslint-config-typed/issues/52)) ([6472c99](https://github.com/noshiro-pf/eslint-config-typed/commit/6472c99ce0cf770eb53ac5deadd0d337c4c232da))

## [1.2.8](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.7...v1.2.8) (2025-09-27)

### Bug Fixes

- bump eslint-plugin-prefer-arrow-functions from 3.6.2 to 3.8.1 ([#51](https://github.com/noshiro-pf/eslint-config-typed/issues/51)) ([ed68b18](https://github.com/noshiro-pf/eslint-config-typed/commit/ed68b18b6f699ba8c2bd511cd352c36a4ee22be7))

## [1.2.7](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.6...v1.2.7) (2025-09-27)

### Bug Fixes

- bump @typescript-eslint/type-utils from 8.43.0 to 8.44.1 ([#48](https://github.com/noshiro-pf/eslint-config-typed/issues/48)) ([048308f](https://github.com/noshiro-pf/eslint-config-typed/commit/048308fa8cc5febc4adadc2dbd28d3cd8bdac2de))

## [1.2.6](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.5...v1.2.6) (2025-09-21)

### Bug Fixes

- bump eslint-plugin-testing-library from 7.1.1 to 7.8.0 ([#45](https://github.com/noshiro-pf/eslint-config-typed/issues/45)) ([be6ff02](https://github.com/noshiro-pf/eslint-config-typed/commit/be6ff02132e703218aefa75bd583d5e7f78e2d17))

## [1.2.5](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.4...v1.2.5) (2025-09-21)

### Bug Fixes

- bump eslint-plugin-playwright from 2.2.0 to 2.2.2 ([#43](https://github.com/noshiro-pf/eslint-config-typed/issues/43)) ([b278663](https://github.com/noshiro-pf/eslint-config-typed/commit/b27866326915c7c079c4f894d771936de0556613))

## [1.2.4](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.3...v1.2.4) (2025-09-21)

### Bug Fixes

- bump eslint-plugin-eslint-plugin from 6.4.0 to 7.0.0 ([#44](https://github.com/noshiro-pf/eslint-config-typed/issues/44)) ([6cd51bc](https://github.com/noshiro-pf/eslint-config-typed/commit/6cd51bcd69d5f153452f0ad1556cdc91eefb99cf))

## [1.2.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.2...v1.2.3) (2025-09-20)

### Bug Fixes

- bump eslint from 9.35.0 to 9.36.0 ([#42](https://github.com/noshiro-pf/eslint-config-typed/issues/42)) ([1a508d0](https://github.com/noshiro-pf/eslint-config-typed/commit/1a508d038dbd1e5b96b1b57c6330966301a3de27))

## [1.2.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.1...v1.2.2) (2025-09-16)

### Bug Fixes

- bump eslint from 9.33.0 to 9.35.0 ([#35](https://github.com/noshiro-pf/eslint-config-typed/issues/35)) ([19dd857](https://github.com/noshiro-pf/eslint-config-typed/commit/19dd85792823f2f11bfd657b0958a9cc3e7e5e1e))

## [1.2.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.2.0...v1.2.1) (2025-09-16)

### Bug Fixes

- update config ([#37](https://github.com/noshiro-pf/eslint-config-typed/issues/37)) ([90e28ea](https://github.com/noshiro-pf/eslint-config-typed/commit/90e28eaabb60b0768047f03eb45931a1b38dfbf7))

# [1.2.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.1.2...v1.2.0) (2025-09-10)

### Features

- update rule setting of unicorn/no-instanceof-builtins ([#32](https://github.com/noshiro-pf/eslint-config-typed/issues/32)) ([f8df2d0](https://github.com/noshiro-pf/eslint-config-typed/commit/f8df2d092d3eb11a0a64d9e204e4e8d22fa91552))

## [1.1.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.1.1...v1.1.2) (2025-09-10)

### Bug Fixes

- bump eslint-plugin-cypress from 4.1.0 to 5.1.1 ([#24](https://github.com/noshiro-pf/eslint-config-typed/issues/24)) ([ee84e82](https://github.com/noshiro-pf/eslint-config-typed/commit/ee84e82214c24627f8c8880d9dd4df376e257b52))

## [1.1.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.1.0...v1.1.1) (2025-09-10)

### Bug Fixes

- bump eslint-plugin-unicorn from 56.0.1 to 61.0.1 ([#29](https://github.com/noshiro-pf/eslint-config-typed/issues/29)) ([606f9a7](https://github.com/noshiro-pf/eslint-config-typed/commit/606f9a71ed2525a9fe614db932d1a75b099f7770))

# [1.1.0](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.0.3...v1.1.0) (2025-09-10)

### Features

- fix rule settings and enable @typescript-eslint/dot-notation ([#31](https://github.com/noshiro-pf/eslint-config-typed/issues/31)) ([324481a](https://github.com/noshiro-pf/eslint-config-typed/commit/324481a55c9fa6ab4d0f7de6a919b6ec44a98eee))

## [1.0.3](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.0.2...v1.0.3) (2025-08-24)

### Bug Fixes

- bump eslint-plugin-import from 2.31.0 to 2.32.0 ([#23](https://github.com/noshiro-pf/eslint-config-typed/issues/23)) ([cd3c1eb](https://github.com/noshiro-pf/eslint-config-typed/commit/cd3c1eb9e5ab3d33f4d43b263650a5d0ae994e19))

## [1.0.2](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.0.1...v1.0.2) (2025-08-20)

### Bug Fixes

- remove eslintDeprecationRules type ([#17](https://github.com/noshiro-pf/eslint-config-typed/issues/17)) ([7530b22](https://github.com/noshiro-pf/eslint-config-typed/commit/7530b2213beba7cfa63b3e308e3cdef4833a8d7d))

## [1.0.1](https://github.com/noshiro-pf/eslint-config-typed/compare/v1.0.0...v1.0.1) (2025-08-19)

### Bug Fixes

- fix custom plugin name ([#15](https://github.com/noshiro-pf/eslint-config-typed/issues/15)) ([8210900](https://github.com/noshiro-pf/eslint-config-typed/commit/82109009c03191e96901a901fd06d3414b747f65))

# 1.0.0 (2025-08-19)

### Features

- initialize eslint-config-typed ([#2](https://github.com/noshiro-pf/eslint-config-typed/issues/2)) ([c703354](https://github.com/noshiro-pf/eslint-config-typed/commit/c703354e93a1c2579d55ec4ab30ab844f9c6485e))
