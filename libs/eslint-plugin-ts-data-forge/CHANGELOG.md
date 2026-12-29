# eslint-plugin-ts-data-forge

## 0.13.6

### Patch Changes

- Updated dependencies [709cf89]
    - ts-data-forge@15.1.2

## 0.13.5

### Patch Changes

- Updated dependencies [076cc43]
- Updated dependencies [7fccf39]
    - eslint-rule-forge@0.14.0
    - ts-type-forge@9.2.8
    - ts-data-forge@15.1.1

## 0.13.4

### Patch Changes

- 754fd0d: `prefer-canonical-array-slicing` no longer fixes a rewrite that would not
  compile or would drop a comment. A literal count above 39 (`xs.slice(0, 100)` →
  `Arr.take(xs, 100)`), which `Arr.skip`, `Arr.take`, `Arr.skipLast` and
  `Arr.takeLast` do not take without `asUint32`, is reported without a fix; a call
  holding a comment the rewrite has no place for (`xs.slice(/* header */ 2)`) is
  reported with a suggestion instead. An array literal under a const assertion
  (`[...xs, 1] as const`) is left alone: `as const` on the call does not compile.
- Updated dependencies [8c46d7d]
- Updated dependencies [eb9be0c]
    - eslint-rule-forge@0.13.0
    - ts-data-forge@15.1.1

## 0.13.3

### Patch Changes

- Updated dependencies [f785bd5]
    - eslint-rule-forge@0.12.0
    - ts-data-forge@15.1.0

## 0.13.2

### Patch Changes

- Updated dependencies [0f38111]
    - ts-data-forge@15.1.0

## 0.13.1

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

## 0.13.0

### Minor Changes

- 82d252e: `prefer-is-record-and-has-key` (built by `createPreferIsRecordAndHasKey`) reports `Reflect.has(obj, key)` where `obj` is typed as a plain record (`Record<string, …>`), and fixes it to `hasKey(obj, key)`; a literal key naming a member of `Object.prototype` (`'toString'`) gets a suggestion instead, since `Reflect.has` finds it there and `hasKey` does not. On any other object — a class instance, an interface, a built-in, a function, `object` — `Reflect.has` is left alone. `Object.hasOwn` is no longer reported where `Object` is a value the file binds itself (a parameter, a variable, an import), nor as a computed member (`Object[name](…)`).

### Patch Changes

- 010d042: `prefer-as-int` reports a branded-number cast only when the type it names is ts-data-forge's: the name has no binding in the file (the global type from `ts-type-forge/global`) or is imported under that name from `ts-data-forge` or `ts-type-forge`. A local `type Int`, a type parameter, a project's own global `Int` that is not a ts-type-forge brand (with type information), or an `Int` imported from another module is no longer rewritten to `asInt()`, whose result is not that type; a value or a namespace of the same name (`const Int = 5`) does not hide the type. The fix is now written only when the operand is typed as a number at every layer of its type wrappers, since `asInt` takes a `number`: `u as Int` with `u` typed `unknown`, `any`, `string` or `number | undefined`, and `x as unknown as Int`, are reported without a fix and with a message that says the operand must be a number first, and without type information every cast but one of a number literal (`1 as Int`, `-1 as Int`) to a name imported from `ts-data-forge` or `ts-type-forge` is reported without a fix. An operand whose type is assignable to `number`, such as a type parameter constrained to it, is still fixed.
- aa9c9a3: `prefer-range-for-loop` fixes a loop only when the rewritten call type-checks. `range` takes a `SafeInt` or an integer literal from -512 to 511, so the fix for a `number` bound (a parameter, `const len = xs.length`, a literal of 512 or more) wrote code that did not compile; the rule now asks the type checker about the begin, the end and a variable step, which has to be positive (with a negative step, `range` runs while the value is above the end, where the loop runs while it is below), and offers the rewrite as a suggestion when one of them does not fit but a cast could make it. Without type information only integer-literal bounds fit. A loop gets neither when its head holds a comment, since the rewrite would delete it, or when the type of a bound or the step says it may be a bigint, a string or a number that is not a safe integer (`const half = 2.5`), which no cast makes a `SafeInt`, or the step one that is never positive (`const back = -1`, a `NegativeSafeInt`), with which `range` would not stop where the loop does; such a loop is reported with a message that says why. A loop is no longer reported when its begin or end is a literal no cast makes a `SafeInt` (a bigint, or a number that is not a safe integer: `2.5`, `1e20`), or when its step is a template literal, which concatenates like the string-literal steps it already left alone. It also fixes a loop whose end is a negative integer literal (`i < -5`), and reads the update through type wrappers (`i! += 2`, `(i as number)++`), as it already read the test.
- Updated dependencies [3b80d7c]
- Updated dependencies [82d252e]
- Updated dependencies [eb39008]
    - eslint-rule-forge@0.11.0
    - ts-type-forge@9.2.7
    - ts-data-forge@15.0.0

## 0.12.0

### Minor Changes

- 47af2c3: Every rule treats what `ts-data-forge` re-exports from `ts-std-forge` the same whichever package it is imported from. `no-unnecessary-type-guard` now checks `isRecord` imported from `ts-std-forge`, and the fixes of `prefer-is-non-null-object`, `prefer-is-record-and-has-key`, `prefer-num-safe-parse-int`, `prefer-num-safe-parse-float`, `prefer-obj-over-entries-round-trip` and the other rules that write such a name reuse an import of it from `ts-std-forge` instead of offering no fix.
- d3a20c8: `prefer-canonical-length-guard` builds its emptiness checks with `eslint-rule-forge`'s `createPreferEmptinessGuard`, the factory `eslint-plugin-ts-std-forge` uses too. `xs.length !== 0` now becomes `Arr.isNonEmpty(xs)` rather than `!Arr.isEmpty(xs)`, `xs.length < 1` is reported as `Arr.isEmpty(xs)`, and `xs.length === 0`, `<= 0` and `>= 1` reach `Arr.isEmpty` / `Arr.isNonEmpty` in one fix instead of two.
- 989e95c: `no-unnecessary-type-guard` now checks the variant guards of `Optional`, `Result`, `TernaryResult` and `AsyncData` imported from `ts-std-forge` (by name, under an alias or through a namespace), where those types are defined, as it already did for the same guards imported from `ts-data-forge`.

### Patch Changes

- e9340d0: `no-unnecessary-type-guard` recognizes the variants of the unwrapped `Optional` by the `unique symbol` keys of their type-only properties, declared in `ts-std-forge-keys`, including through a mapped type that remaps keys.
- a6d03ea: `no-unnecessary-type-guard` recognizes the variants of the unwrapped `Optional` (whose `Some` / `None` carry a type-only discriminant instead of `$$tag`), as well as those of earlier versions. On an argument that may be an unwrapped `Optional`, which at runtime is the value it holds, it no longer judges a guard that asks what kind of value it is (`isString`, `isRecord`, `isNonEmptyString`, ...), where it used to judge the object an `Optional` was. Nor does it judge one that asks about `undefined` / `null` (`isNonNullish`, `isNull`, ...), since a `Some` of `undefined` or `null` is that value; `Optional.isSome` / `isNone` are judged as before. Another type's variant guard (`Result.isOk`, ...) on an `Optional` is judged by what the `Optional` is at runtime: a `Some<Ok<T>>` is the `Ok` itself, so `Result.isOk` on it is always true, while `None` or a `Some` of a primitive is never an `Ok`; the rule does not judge a `Some` that holds another `Some`.
- 26cdc39: `prefer-arr-scan` now reports a `reduce` that copies its accumulator in the shapes it missed: a spread of the accumulator at a later position (`[x, ...acc]`, `[...head, ...acc, x]`), a body wrapped in `as` or `satisfies`, and a block body or function expression whose single statement returns the copy. Those are reported without a fix; the fix stays with the `[...acc, x]` and `Arr.toPushed(acc, x)` expression bodies `scan` can express.
- 92bba92: `prefer-canonical-array-slicing` no longer autofixes a rewrite to `Arr.tail` or `Arr.butLast` (`xs.slice(1)`, `xs.slice(0, -1)`, `Arr.skip(xs, 1)`, `Arr.skipLast(xs, 1)`, and the `toSpliced` and index `filter` forms of the same two). The rewritten call can fail to compile with TS2590, "Expression produces a union type that is too complex to represent", where it has a contextual type, such as an annotation or an argument, so `--fix` turned code that compiled into code that did not. The pattern is still reported, with a message that names the form that compiles (bind the result to an unannotated `const` first), and the rewrite is offered as a suggestion. Rewrites to the other six functions are fixed as before.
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

## 0.11.2

### Patch Changes

- 43a6f97: The exported rule types say in each rule's JSDoc table whether it offers suggestions (`hasSuggestions`), so a suggestion-only rule no longer reads as having no rewrite at all. A rule entry with options is typed `readonly [severity, options]`, with the first option kept whole rather than spread into the entry when it is an array.
- Updated dependencies [b0c7efb]
- Updated dependencies [00010f5]
- Updated dependencies [72f799b]
- Updated dependencies [931ba22]
    - eslint-rule-forge@0.9.0
    - ts-data-forge@14.13.0

## 0.11.1

### Patch Changes

- Updated dependencies [6d6c016]
- Updated dependencies [7b52a2d]
- Updated dependencies [1394a6b]
    - ts-type-forge@9.2.4
    - ts-data-forge@14.12.1

## 0.11.0

### Minor Changes

- e0cc4a7: `no-unnecessary-type-guard` reports the variant guards of the algebraic data types when the argument's type already decides them: `Optional.isSome` / `isNone`, `Result.isOk` / `isErr`, `TernaryResult.isOk` / `isWarn` / `isErr` and `AsyncData.isIdle` / `isPending` / `isOk` / `isErr` / `isSettled`, called through a named, aliased or namespace import of `ts-data-forge`. `Optional.isNone(x)` on an `x` typed `Some<…>` is always `false`, and `Optional.isSome(x)` on it always `true`. The `ignore` option names them as `Optional.isNone`. A guard whose result is constant is no longer reported when it is the argument an assertion function asserts, such as `assert.isTrue(Optional.isSome(x))`, which checks at run time what the type claims. Nor is any guard reported whose argument reads a binding that another function assigns, directly or through a property: TypeScript keeps a `let`'s narrowing across the call that runs that function, so after `let x: Optional<T> = Optional.none; xs.forEach(() => { x = Optional.some(…); });` it still types `x` as `None`, and folding `Optional.isSome(x)` to `false` would change what runs.

### Patch Changes

- 9c5c814: `prefer-is-non-null-object` (eslint-plugin-ts-data-forge and eslint-plugin-ts-std-forge) and the `createPreferIsNonNullObject` factory it is built from (eslint-rule-forge) no longer report, or rewrite, `typeof u === 'object' && u !== null` when `u` is a global or a `declare`d name. `typeof window === 'object' && window !== null` returns `false` where `window` does not exist, while `isNonNullObject(window)` throws a `ReferenceError`. The other order, `u !== null && typeof u === 'object'`, already reads `u` and is fixed as before, as is either order on a name the file creates at runtime — a variable, a parameter, a value import.

    eslint-rule-forge also exports `isRuntimeBound(sourceCode, node, name)`, which tells whether a name read at a node is a value the file creates at runtime rather than a global, a `declare`d name, a type-only import or a `const enum`.

- 95c464f: `prefer-is-record-and-has-key` no longer auto-fixes `key in obj` unless `obj` is typed as a plain record: `Record<string, …>`, or an object type literal or object literal with a string index signature, none of whose properties a class or an interface declares. On a class, an interface, a type parameter, a mapped type over a class (`Readonly<Bag>`) or anything else, always without type information, and for a literal key naming a member of `Object.prototype` (`'constructor' in rec`), it reports `inReadsPrototypeChain` and offers the rewrite as a suggestion. `hasKey` checks own properties where `in` walks the prototype chain, and `isRecord` rejects functions, so the fix turned `'then' in promise`, `'size' in map`, a class method check and `'name' in fn` from `true` to `false`. The fix on a plain record still turns a key read at run time that names an `Object.prototype` member from `true` to `false`.
- b2ce1b1: `prefer-is-record-and-has-key` fixes `Object.hasOwn(obj, key)` into `isRecord(obj) && hasKey(obj, key)` only when type information shows that `obj` cannot be a function at any layer of type wrappers: no call or construct signature, and not `object`, `unknown`, `any`, `Function` or a type parameter constrained by one of them. `isRecord` rejects every function, which `Object.hasOwn` accepts (`Object.hasOwn(fn, 'name')`, a class's static members), so the fix turned those from `true` to `false`. Elsewhere, and without type information, the rewrite is a suggestion that says so.
- Updated dependencies [9c5c814]
- Updated dependencies [95c464f]
- Updated dependencies [b2ce1b1]
- Updated dependencies [39ac703]
    - eslint-rule-forge@0.8.0
    - ts-data-forge@14.12.0

## 0.10.11

### Patch Changes

- Updated dependencies [23fad6b]
- Updated dependencies [36ffebb]
- Updated dependencies [23bfcbe]
    - eslint-rule-forge@0.7.0
    - ts-data-forge@14.11.1
    - ts-type-forge@9.2.3

## 0.10.10

### Patch Changes

- 0776aaa: `prefer-canonical-array-slicing` now fixes a call where a local binding shadows the `ts-data-forge` namespace import by importing `Arr` by name. It sees `Arr.skip(xs, 1)` and `ns.Arr.skip(xs, 1)` through type wrappers. It no longer reports them when a local binding shadows the imported `Arr` or namespace there, or when the namespace comes from `import type`.
- 292016d: `bindValueImportsAt` binds exports for the code at a node. It writes an export through a namespace import of the module (`ns.SafeArray` after `import * as ns`) instead of importing it by name beside the namespace. It prefers a value named import, passes over `import type * as`, and falls back to `bindValueImports` where a local binding shadows the namespace. The `create*` rule factories, ts-std-forge's `prefer-safe-array-length-guard` and ts-data-forge's rules that bind through `tsDataForgeValueAt` or `tsDataForgeValuesAt` now use it. `prefer-obj-over-entries-round-trip` no longer offers a fix when a parameter the rebuilt callback keeps takes the name its `Optional` starts with, which captured it. The factories' messages now name what their fix writes (an alias, or `ns.isNonNullObject`), and, given a file with nothing to report, they no longer work out a binding.
- Updated dependencies [292016d]
    - eslint-rule-forge@0.6.0
    - ts-data-forge@14.11.0

## 0.10.9

### Patch Changes

- 01dc5be: `hasForeignBinding` now passes over a binding with no value meaning inside the file — a type parameter, a local type alias or interface — and keeps looking outwards, because a type does not shadow the value, or the head of the qualified name, that a fix writes. Before, the rules that guard their fix with it reported code such as `function f<Arr>() { return xs.length > 0; }` but offered no fix; they now fix it. A rule that uses it to decide whether a call is the module's at all, such as `prefer-pipe-map-nullable` for `pipe`, now also reports a call made inside such a scope. A type-only binding at the top of the file still counts, because the import a fix adds there would conflict with it when the export also has a type meaning. `prefer-namespace-import` still gives up its fix where a type parameter or local type of the namespace name would capture a reference in a type position.
- 8b1794f: `prefer-arr-uniq` now reports `Array.from(new Set(xs))` and `[...new Set(xs)]` over arrays of branded primitives, such as `readonly Int[]` or `readonly (string & Readonly<{ brand: 'Id' }>)[]`. It accepted an element type only when its own flags were primitive, and a branded primitive is an intersection, so these were skipped although `Arr.uniq` accepts them.
- Updated dependencies [e9420e9]
- Updated dependencies [01dc5be]
- Updated dependencies [a48864f]
- Updated dependencies [1f78470]
- Updated dependencies [d567a6a]
    - ts-data-forge@14.11.0
    - eslint-rule-forge@0.5.1

## 0.10.8

### Patch Changes

- 6fe63a4: `prefer-arr-scan` no longer reports a `reduce` whose array-literal body holds the bare accumulator, such as `xs.reduce((acc, x) => [acc, x], seed)`. That body nests the accumulator rather than copying it, so the rule's message was wrong and it offered no fix; only `[...acc, …]` counts as rebuilding the accumulator.
- Updated dependencies [eb65772]
- Updated dependencies [5618786]
- Updated dependencies [c53c17d]
- Updated dependencies [86c41cb]
- Updated dependencies [b7a2d57]
- Updated dependencies [a5235cf]
    - ts-data-forge@14.10.2

## 0.10.7

### Patch Changes

- f7638a9: `prefer-arr-generate` no longer applies its fix automatically when the rewrite would drop a comment that sits outside the callback (between the receiver and `.flatMap`, after `flatMap(`, or after the callback) or inside a test it negates (the negation can drop it, so any comment there now keeps the fix a suggestion). Such a rewrite is now offered as a suggestion, as one with any other dropped comment already was. A comment inside a destructured parameter is carried over, and no longer turns the fix into a suggestion.
- ae82fef: An autofix that imports a name adds it inside the empty braces of `import {} from '<module>'` or `import D, {} from '<module>'`, where it wrote a duplicate declaration or `import D, { x }, {} from '<module>'`, a syntax error (through `eslint-rule-forge`'s `bindValueImports`).
- 5a9d62a: `prefer-num-safe-parse-int` and `prefer-num-safe-parse-float` (eslint-plugin-ts-data-forge), `prefer-safe-number-parse-integer` and `prefer-safe-number-parse` (eslint-plugin-ts-std-forge), and the `createPreferSafeParseInt` / `createPreferSafeParseFloat` factories they are built from (eslint-rule-forge) now offer their rewrite as a suggestion instead of applying it with `--fix`. The replacement parses some strings differently from the original: `parseInt('1e3')` is 1 and the rewrite 1000, `parseFloat('12px')` is 12 and the rewrite NaN, and `Number('')` is 0 and the rewrite NaN. The report is unchanged, and its message now says so. A lint run that relied on `--fix` to clear these reports now leaves them: apply the suggestion where the input allows it, or keep the original call with a disable comment that says why.
- Updated dependencies [ad2df6c]
- Updated dependencies [ae82fef]
- Updated dependencies [7001f62]
- Updated dependencies [5a9d62a]
    - ts-data-forge@14.10.1
    - eslint-rule-forge@0.5.0

## 0.10.6

### Patch Changes

- a9e0562: The rules that add a ts-data-forge import with their fix now bring the name into scope through `eslint-rule-forge`'s `bindValueImports`. They are `no-unnecessary-type-guard`, `prefer-arr-generate`, `prefer-arr-is-bounded-length-array`, `prefer-arr-is-fixed-length-array`, `prefer-arr-is-max-length-array`, `prefer-arr-is-min-length-array`, `prefer-arr-is-non-empty`, `prefer-arr-scan`, `prefer-arr-sum`, `prefer-arr-uniq`, `prefer-as-int`, `prefer-canonical-array-slicing`, `prefer-obj-over-entries-round-trip` and `prefer-range-for-loop`.

    - The name is added to the file's existing named import instead of a new declaration, so the fixed file passes `import-x/no-duplicates`, and a leading directive stays first. `Obj` and `Optional` go into one declaration together.
    - A name imported only as a type (`import { type Arr }`) has its `type` dropped. One imported by `import type { Arr }` gets the report with no fix, instead of a call nothing imports as a value.
    - An aliased import is written by its local name, which `prefer-as-int` and `no-unnecessary-type-guard` also name in their message, and no fix is offered where something other than the import is bound to the name.
    - Every fix adds the name itself, so a fix applied alone (an editor quick fix, or a suggestion of `prefer-arr-generate` and `prefer-arr-uniq`) no longer writes a call nothing imports. `eslint --fix` takes one more pass when several reports in a file need it.

    `prefer-pipe-map-nullable` uses the shared `hasCommentWithin` instead of its own copy.

- ts-data-forge@14.10.0

## 0.10.5

### Patch Changes

- 2d09754: `eslint-rule-forge` gains `bindValueImports`, which gives the local names to write for a module's exports and the edits that bind them as values, and exports `hasCommentWithin` and `importedNameOf`. `bindValueImports` adds a name to an existing named import from the module, drops `type` from an inline type specifier, refuses when an import already binds the name to something else, and treats a missing `importKind` (ESLint's default parser) as a value import. A lone default import takes the name in braces (`import D, { x }`). `buildNamedImportFix` now inserts after the directive prologue and any comment on its last line, so `'use client';` stays a directive and an `eslint-disable-line` there keeps its line.

    The rules built by `createPreferArrayIsArray`, `createPreferIsNonNullObject`, `createPreferIsRecordAndHasKey`, `createPreferSafeParseInt` and `createPreferSafeParseFloat` (in `eslint-plugin-ts-data-forge` and `eslint-plugin-ts-std-forge`: `prefer-arr-is-array`, `prefer-safe-array-is-array`, `prefer-is-non-null-object`, `prefer-is-record-and-has-key`, `prefer-num-safe-parse-int`, `prefer-num-safe-parse-float`, `prefer-safe-number-parse`, `prefer-safe-number-parse-integer`) use it:

    - The name is added to the file's existing named import instead of a new declaration at the top, so the fixed file passes `import-x/no-duplicates` and a leading directive stays first.
    - A name imported only as a type (`import { type Arr }`) has its `type` dropped instead of being written as a value nothing imports; one imported by `import type { Arr }` gets no fix.
    - An aliased import is written by its local name.
    - No fix is offered where something other than the import is bound to the name.
    - Every fix adds the name itself, so a fix applied alone (an editor quick fix) no longer writes a call nothing imports. `eslint --fix` takes one more pass when several reports in a file need it.

- Updated dependencies [2d09754]
    - eslint-rule-forge@0.4.0
    - ts-data-forge@14.10.0

## 0.10.4

### Patch Changes

- df02523: Update dependencies
- df02523: Declare each rule's default options as `meta.defaultOptions` instead of the top-level `defaultOptions` that `@typescript-eslint/utils` 8.72 deprecates. ESLint 9.15 and later now merge them into `context.options` too, so a rule that is not configured sees its defaults there instead of an empty list; the defaults themselves are unchanged.
- Updated dependencies [df02523]
- Updated dependencies [df02523]
    - eslint-rule-forge@0.3.2
    - ts-data-forge@14.10.0

## 0.10.3

### Patch Changes

- ca74a91: Update dependencies
- Updated dependencies [ca74a91]
    - eslint-rule-forge@0.3.1
    - ts-data-forge@14.10.0

## 0.10.2

### Patch Changes

- Updated dependencies [7f3e173]
    - ts-data-forge@14.10.0

## 0.10.1

### Patch Changes

- 384b952: `prefer-is-non-null-object`, `prefer-is-record-and-has-key`,
  `prefer-arr-is-array`, `prefer-num-safe-parse-int`,
  `prefer-num-safe-parse-float` and `no-side-effect-import` are now built from the
  rule factories in eslint-rule-forge, which eslint-plugin-ts-std-forge shares.
  `prefer-arr-is-array`, `prefer-num-safe-parse-int` and
  `prefer-num-safe-parse-float` now also read the callee through type wrappers
  (`(Number as NumberConstructor)(s)`, `(Array.isArray satisfies unknown)(xs)`),
  and `prefer-arr-is-array` replaces the parentheses around a callee along with
  it and no longer reports `Array[isArray](xs)`.
- Updated dependencies [384b952]
    - eslint-rule-forge@0.3.0
    - ts-data-forge@14.9.0

## 0.10.0

### Minor Changes

- f571088: Add `prefer-pipe-map-nullable`, which rewrites `pipe(x).map(mapNullable(fn))` to `pipe(x).mapNullable(fn)`. The fix is applied automatically unless an inline function's inferred result type has a literal or tuple part, which `mapNullable` keeps and `Pipe.mapNullable` widens; it is then offered as a suggestion. The rule is enabled in the `recommended` config.

### Patch Changes

- Updated dependencies [079cb28]
    - ts-data-forge@14.9.0

## 0.9.0

### Minor Changes

- fba7527: Add `prefer-arr-generate`, enabled by the `recommended` config, which rewrites the filter-and-map idiom `xs.flatMap((x) => (cond ? [f(x)] : []))` into a `for…of` loop in `Arr.generate` that yields `f(x)` when `cond` holds. A block-bodied callback whose only `return` is its last statement is rewritten too, with the statements before it moved into the loop. When the empty array is the consequent (`cond ? [] : [f(x)]`), the condition is negated the short way, with `negationOf` from `eslint-rule-forge`: `x !== undefined && x !== ''` rather than `!(x === undefined || x === '')`.

    The rule is type-aware and only reports an array or tuple receiver. It offers a suggestion instead of a fix when:

    - the result is used as a mutable array;
    - a parameter type annotation, a return type on the callback or a type wrapper on the conditional would be dropped;
    - the receiver relies on a narrowing that does not reach into the generator function;
    - the receiver is a `filter()` call;
    - a comment would be lost.

### Patch Changes

- a094d4c: `prefer-is-non-null-object` now reports the other ways of writing `typeof u === 'object' && u !== null`: the two halves in reverse order, either comparison with its operands swapped (`'object' === typeof u`, `null !== u`), `u != null` (which `typeof u === 'object'` has already made the same check), and the pair anywhere in a longer `&&` chain (`typeof u === 'object' && u !== null && 'k' in u` becomes `isNonNullObject(u) && 'k' in u`). The two halves have to be next to each other in the chain. The `eslint-plugin-ts-data-forge` version now also reads the two halves through type wrappers around each of them, as the `eslint-plugin-ts-std-forge` version already did.
- 9d79d74: `prefer-is-record-and-has-key` no longer offers rewrites that change what the code does. An object whose type may be an array (an array, a tuple, a union with one, or a record widened by `as` to one that may be an array) is not reported, because `isRecord` rejects an array and `'0' in xs` would turn from `true` to `false`; `object` and `unknown` say nothing either way and are reported as before. An object with side effects, such as a call or a comma expression, is reported without a fix when the rewrite needs `isRecord`, because `isRecord(obj) && hasKey(obj, key)` would evaluate it twice; when the object is known to be a record, `hasKey(obj, key)` reads it once and the fix stays. The `eslint-plugin-ts-data-forge` version now also keeps the parentheses of a comma expression in the fix and reads `Object` in `Object.hasOwn` through type wrappers, as the `eslint-plugin-ts-std-forge` version already did.
- a686ef8: `prefer-range-for-loop` no longer rewrites a loop into one that `range()` runs differently without the type checker noticing. A loop that assigns its variable anywhere but in the update, whose begin or step is a number literal that is not a safe integer (`i += 0.5`), or whose step is a negative literal (`i += -1`, which never reaches the end), is not reported. A loop whose end or step is not a literal or a never-reassigned variable (`i < xs.length`, `i < getN()`, a `step` the body doubles) is reported without a fix: the loop reads them on every iteration, while `range` reads them once. Whether a variable begin, end or step is a safe integer is left to the type checker: when it is not, the fixed call fails to type-check.
- 0cf1272: `prefer-canonical-array-slicing` now reads through type wrappers (`as`, `satisfies`, `!`, `<T>`) in the places it still did not: a `filter` callback whose body is wrapped (`(_, i) => (i >= 1) satisfies boolean`), a wrapped `xs.length - N` or a wrapped `.length` inside it (`(xs as readonly T[]).length - 1`), and a wrapped receiver compared with its own `.length`. These were not reported before. `prefer-arr-is-bounded-length-array` now also takes a `min && max` pair whose comparisons are wrapped as a whole (`(xs.length >= 1 satisfies boolean) && xs.length <= 3`), and `prefer-arr-is-min-length-array` / `prefer-arr-is-max-length-array` leave such a pair to it instead of rewriting each half.
- Updated dependencies [fba7527]
- Updated dependencies [f89dc57]
    - eslint-rule-forge@0.2.0
    - ts-data-forge@14.8.0

## 0.8.6

### Patch Changes

- 01d19b3: Read every `import … from 'ts-data-forge'` declaration rather than only the first. A name imported by a second declaration, such as `Arr` after an `import type` from the same module, is no longer imported again by a fix, and a guard imported there is recognized. The rule helpers now come from the new `eslint-rule-forge` package instead of a copy in this one.
- ts-data-forge@14.7.1

## 0.8.5

### Patch Changes

- d299586: Update dependencies
- ts-data-forge@14.7.1

## 0.8.4

### Patch Changes

- 2a22af0: Update dependencies
- ts-data-forge@14.7.1

## 0.8.3

### Patch Changes

- 9f1155c: Read through type wrappers, and keep the parentheses a fix needs. A
  `satisfies`, `as`, `!` or `<T>` no longer hides a pattern or vouches for a
  type the value does not have, and a fix no longer drops parentheses the
  source wrote around an operand (a node's text never includes them).

    Syntax is read through a wrapper, since a wrapper changes no value:
    `xs.length > (0 as number)` compares with `0`. A conclusion drawn from a type
    has to hold at every layer of wrappers, so an assertion only ever makes a
    rule more cautious. A widening `as` is the author's word and is respected
    (`isNull(x as string | null)` on a `string` is not folded to `false`); a
    narrowing one (`x!`, `v as string` on an `unknown`) cannot vouch for the
    value, whose own type still decides.

    - `prefer-arr-scan`: a `?? fallback` is removed only when the seed and the
      appended value cannot be nullish under their wrappers either, so
      `[init!]` keeps it. An object literal or sequence element is written as
      `=> ({ … })` rather than a block body. A wrapped accumulator in
      `[...(acc as T[]), x]` or `Arr.toPushed(acc!, x)`, and a wrapped sliced
      array, are recognized.
    - `prefer-canonical-array-slicing`: a receiver, spread or `concat` argument
      must be an array (or not one) at every layer of wrappers, so
      `xs.concat(v as number)` with `v: number | readonly number[]` and
      `[...(set as unknown as T[]), x]` are left alone. Counts and the filter
      index may be wrapped (`xs.slice(1 as number)`).
    - `prefer-canonical-length-cast`: removing a length argument takes its
      parentheses with it and leaves those around the next one, instead of
      producing unbalanced output from `Arr.asMinLengthArray(1, (xs))`. A bound
      may be wrapped (`1 as const`).
    - `no-unnecessary-type-guard`: a verdict (always true, always false, or a
      narrower guard) is reported only when it holds for the argument's type at
      every layer. `isNullish(x as string | undefined)` on a value that may be
      `null` is no longer rewritten to `isUndefined`, and `isNull(x as string | null)`
      on a `string` is left alone.
    - `prefer-comparison-over-nullish-guard`: a call under `as`, `satisfies` or
      `<T>` is written `(x === null) satisfies boolean`, and a `|`, `^`, `&`,
      equality, `as` or `satisfies` argument is parenthesized on the left of the
      comparison. A guard reached through a wrapper (`(isNull as F)(x)`,
      `(tf as typeof tf).isNull(x)`) is recognized, here and in
      `no-unnecessary-type-guard`.
    - `prefer-num-safe-parse-float`, `prefer-num-safe-parse-int`: the argument
      must be a string under its wrapper too, so `Number(v as string)` with an
      `unknown` `v` is left alone. A sequence argument keeps its parentheses. A
      wrapped radix `10 as const` is recognized.
    - `prefer-arr-is-array`: `(Array.isArray)(u)` is rewritten to
      `(Arr.isArray)(u)` instead of unbalanced output, and
      `(Array as ArrayConstructor).isArray(u)` is recognized.
    - `prefer-canonical-length-guard` and the length-comparison rules it folds
      in: the length, the bound and a guard's bound are read through wrappers
      (`(xs.length satisfies number) > 0`, a bound `0 as const`), the two halves
      of a bounded pair are compared through wrappers, and a sequence array
      keeps its parentheses. `xs[length] > 0`, which reads an
      index, is no longer rewritten to `Arr.isNonEmpty(xs)`.
    - `prefer-as-int`: `<Int>n` is reported like `n as Int`, and a sequence
      operand keeps its parentheses.
    - `prefer-is-non-null-object`: either check may wrap the value
      (`u! !== null`, `typeof (u satisfies unknown) === 'object'`).
    - `prefer-range-for-loop`: the tested variable and a literal step may be
      wrapped, so `i += 0 as number` is no longer rewritten to a zero-step
      `range`. Sequence bounds and steps keep their parentheses.
    - `prefer-arr-sum`: the initial value and the operands may be wrapped, the
      element type must be numeric under a cast of the array too, a computed
      `xs[reduce](…)` is left alone, and a sequence array keeps its parentheses.
    - `prefer-arr-uniq`: `new Set(xs)` may be wrapped, and a result mutated
      through `!` or `satisfies` is only suggested, not fixed.
    - `prefer-is-record-and-has-key`: `isRecord` is dropped only when the object
      is a record at every layer of wrappers, so an array cast to
      `Record<string, unknown>` keeps it.

- ts-data-forge@14.7.1

## 0.8.2

### Patch Changes

- 6e76d33: Update dependencies
- ts-data-forge@14.7.1

## 0.8.1

### Patch Changes

- fe4a4d2: Update dependencies
- ts-data-forge@14.7.1

## 0.8.0

### Minor Changes

- 9bb469a: Add the `prefer-arr-uniq` rule, which replaces `Array.from(new Set(xs))` and
  `[...new Set(xs)]` with `Arr.uniq(xs)`. `Arr.uniq` is implemented as exactly that
  expression, so the behavior is unchanged, and its return type is stronger: a
  non-empty tuple yields a non-empty array.

    The rule is type-aware. It reports only when `xs` is an array or tuple of
    primitives, since `Arr.uniq` does not accept anything else, and it leaves alone a
    `Set` bound to a variable, `Array.from(set, fn)`, `new Set<T>(xs)`, and a shadowed
    `Array` or `Set`. Because `Arr.uniq` returns a readonly array, the rewrite is
    applied automatically only when nothing nearby needs a mutable one; when the
    result is sorted or pushed to in place, has an element assigned, or is passed
    where a mutable array is expected, it is offered as a suggestion instead.

    The rule is part of the `recommended` config.

## 0.7.4

### Patch Changes

- Updated dependencies [6e23aed]
    - ts-data-forge@14.7.1

## 0.7.3

### Patch Changes

- Updated dependencies [9c21467]
    - ts-data-forge@14.7.0

## 0.7.2

### Patch Changes

- 89e14c8: Update dependencies
- ts-data-forge@14.6.4

## 0.7.1

### Patch Changes

- Updated dependencies [e2aafcf]
    - ts-data-forge@14.6.4

## 0.7.0

### Minor Changes

- d45cc64: Add `prefer-arr-scan`, in `recommended` at `error`: report an accumulated value that is rebuilt from scratch for every element, and point at `Arr.scan`.

    Two shapes are reported.

    ```ts
    // (1) the prefix rebuilt per element: `slice` allocates, and the combining
    //     function runs over the whole prefix again
    segments.map((_, index) => resolve(...segments.slice(0, index + 1)));

    // (2) the accumulator rebuilt on every step
    xs.reduce<readonly number[]>(
        (acc, x) => [...acc, (acc.at(-1) ?? 0) + x],
        [0],
    );
    ```

    Both are what `Arr.scan` does in one pass, and `scan` puts the initial value at the head of its result — which for the first example is exactly "the root, then each ancestor below it". The complexity is the smaller half of it: what the rebuilt form loses is the name of what is being accumulated.

    **(2) is fixed**; (1) is reported only. Turning `f(seed, ...xs.slice(0, i + 1))` into a `scan` is valid only if `f(seed, a, b, c) === f(f(f(seed, a), b), c)` — that the variadic callee is a left fold. That is a property of the callee, invisible in the AST and in the type: `path.resolve` and `Math.max` have it, `Array.of` and `console.log` do not, and nothing static tells them apart.

    The fix recognizes both spellings of the append — `[...acc, x]` and `Arr.toPushed(acc, x)`, which `prefer-canonical-array-slicing` rewrites the first into — and is withheld unless the two forms are provably equal: a one-element initial array, exactly one value appended per step, every other mention of the accumulator being `acc.at(-1)`, and plain unannotated parameters. `Arr.last` is not among the recognized spellings, since it returns an `Optional` rather than the element.

    Where type information is available and shows the accumulated value cannot be nullish, a `?? fallback` guarding `acc.at(-1)` is removed along with the read — it is dead once the previous value is passed directly, and leaving it would hand the author an unnecessary condition that no rule can fix for them.

    ```ts
    // before
    xs.reduce<readonly number[]>(
        (acc, x) => [...acc, (acc.at(-1) ?? 0) + x],
        [0],
    );
    // after
    Arr.scan(xs, (acc, x) => acc + x, 0);
    ```

### Patch Changes

- 30de8fa: Build with the native TypeScript compiler and drop Rollup. Each module in `dist/` is emitted by `tsc` as written, then the type tests, the in-source tests, the identity casts and the comments are removed from it. The declarations are unchanged, every module exports the same names as before, and the JavaScript is smaller: 1437 KB across these packages before, 1041 KB after.

    Two things change in the published JavaScript. `export` declarations appear inline rather than in a trailing `export { ... }` list, and the line structure is the source's rather than a bundler's, so a stack trace or a source map lands where the code was written.

    `github-settings-as-code` was already compiled by `tsc`; what it gains here is the removal pass, so its `dist/` no longer carries `expectType(...)` calls.

- Updated dependencies [30de8fa]
    - ts-data-forge@14.6.3

## 0.6.1

### Patch Changes

- Updated dependencies [ce87449]
    - ts-data-forge@14.6.2

## 0.6.0

### Minor Changes

- 71a69a3: Add `no-side-effect-import`, which reports and deletes a side-effect-only
  `import 'ts-data-forge';`. It binds no name, and the package declares
  `sideEffects: false`, so loading it does nothing — but a side-effect import is
  the one kind TypeScript never elides, so the module is pulled in for no reason.
  Only the bare specifier matches; other modules are none of the rule's business.

    The rule is part of the `recommended` preset.

### Patch Changes

- ts-data-forge@14.6.1

## 0.5.4

### Patch Changes

- e69fe64: Update dependencies
- ts-data-forge@14.6.1

## 0.5.3

### Patch Changes

- Updated dependencies [7fa2b22]
    - ts-data-forge@14.6.1

## 0.5.2

### Patch Changes

- Updated dependencies [d6124a5]
    - ts-data-forge@14.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [4a69cc8]
    - ts-data-forge@14.5.0

## 0.5.0

### Minor Changes

- 7468f04: Add the `prefer-obj-over-entries-round-trip` rule, which replaces an
  `Object.fromEntries(Object.entries(record)…)` round trip with the `Obj` function
  that expresses it directly: `.map(([k, v]) => [k, value])` becomes `Obj.map`,
  `.filter(([k, v]) => …)` becomes `Obj.filter`, and a
  `.flatMap(([k, v]) => cond ? [[k, value]] : [])` keep/drop pass becomes
  `Obj.filterMap` with `Optional.some` / `Optional.none`. Going through an entries
  array loses the evidence that the result still covers the keys of the record it
  came from; the `Obj` functions state that invariant in their return type.

    The autofix rewrites the callback to the `(value, key)` order `Obj` uses and
    drops whichever parameter the new body no longer needs. A round trip that
    rebuilds an entry under a _different_ key has no `Obj` counterpart and is left
    alone, as are callbacks the rewrite cannot carry over — a block body, an
    explicit return type, or one taking the entry index.

    The rule is part of the `recommended` config.

### Patch Changes

- Updated dependencies [698b13e]
    - ts-type-forge@9.2.2
    - ts-data-forge@14.4.0

## 0.4.8

### Patch Changes

- 332fd6b: Update dependencies
- Updated dependencies [1fe0b59]
    - ts-data-forge@14.4.0

## 0.4.7

### Patch Changes

- Updated dependencies [9810036]
    - ts-data-forge@14.3.0

## 0.4.6

### Patch Changes

- 4f8d4e3: Update dependencies
    - ts-data-forge@14.2.1

## 0.4.5

### Patch Changes

- 141ff02: Stop claiming to work with TypeScript 7. Both packages import the TypeScript
  compiler API, which version 7 no longer provides, so a consumer installing the
  declared peer range `>=5.0.0` and getting 7 hit

    ```text
    SyntaxError: The requested module 'typescript' does not provide an export named 'SyntaxKind'
    TypeError: Cannot read properties of undefined (reading 'Any')
    ```

    at load time, before any rule ran. The range is now `>=5.0.0 <7.0.0`.
    - ts-data-forge@14.2.1

## 0.4.4

### Patch Changes

- 3d6bca7: Fix the links in the README. They were relative, and npm rewrites a relative
  link against the repository root without regard for `repository.directory`, so
  publishing from the monorepo would have pointed them at paths that do not
  exist — `synstate`'s logo among them. They are absolute now. The links that
  still named one of the repositories this package was merged from now name
  `mono`, and a handful that had gone stale independently (a file that moved, one
  that was renamed, three documents that became pages on the docs site) point
  where those things actually are.
- Updated dependencies [3d6bca7]
    - ts-data-forge@14.2.1
    - ts-type-forge@9.2.1

## 0.4.3

### Patch Changes

- Updated dependencies [695411a]
    - ts-data-forge@14.2.0

## 0.4.2

### Patch Changes

- Updated dependencies [f9f6b08]
- Updated dependencies [20c6d36]
    - ts-data-forge@14.1.0

## 0.4.1

### Patch Changes

- Updated dependencies [c3cbdbd]
    - ts-data-forge@14.0.1

## 0.4.0

### Minor Changes

- 0dcdcbc: `prefer-is-record-and-has-key` now drops the `isRecord(...)` conjunct when the
  object already satisfies `hasKey`'s `R extends UnknownRecord` constraint, so
  `Object.hasOwn(record, key)` on a record-typed value rewrites to
  `hasKey(record, key)` instead of `isRecord(record) && hasKey(record, key)`.

    The check needs type information; without it the guard is kept, as before. It
    is deliberately conservative — a type TypeScript would accept through an
    _implicit_ index signature keeps the guard — and callables and arrays keep it
    too, because `isRecord` rejects those at runtime.

    `no-unnecessary-type-guard` recognizes `isRecord` for the same reason: it now
    reports `isRecord(x)` as always `true` when every union member already
    satisfies `UnknownRecord`, and as always `false` when none of them can (every
    primitive, array, tuple and callable).

### Patch Changes

- 938bc58: Widen the `@typescript-eslint/utils` dependency to `^8.65.0` and pin
  `ts-type-forge` to `~9.1.1`.

## 0.3.0

### Minor Changes

- 4dfe5d9: **The `Arr` and `Str` length-constrained guards and casts now take their length
  arguments first**, matching the type-parameter order of the ts-type-forge types
  they narrow to, and each `Arr` one gained a curried form.

    | before                               | after                                |
    | :----------------------------------- | :----------------------------------- |
    | `Arr.isMinLengthArray(xs, 3)`        | `Arr.isMinLengthArray(3, xs)`        |
    | `Arr.isMaxLengthArray(xs, 8)`        | `Arr.isMaxLengthArray(8, xs)`        |
    | `Arr.isFixedLengthArray(xs, 3)`      | `Arr.isFixedLengthArray(3, xs)`      |
    | `Arr.isBoundedLengthArray(xs, 1, 5)` | `Arr.isBoundedLengthArray(1, 5, xs)` |
    | `Arr.isFixedLengthTuple(xs, 2)`      | `Arr.isFixedLengthTuple(2, xs)`      |
    | `Arr.isMinLengthTuple(xs, 1)`        | `Arr.isMinLengthTuple(1, xs)`        |
    | `Arr.isMaxLengthTuple(xs, 2)`        | `Arr.isMaxLengthTuple(2, xs)`        |
    | `Arr.isBoundedLengthTuple(xs, 1, 3)` | `Arr.isBoundedLengthTuple(1, 3, xs)` |
    | `Arr.asMinLengthArray(xs, 3)`        | `Arr.asMinLengthArray(3, xs)`        |
    | `Arr.asMaxLengthArray(xs, 8)`        | `Arr.asMaxLengthArray(8, xs)`        |
    | `Arr.asFixedLengthArray(xs, 3)`      | `Arr.asFixedLengthArray(3, xs)`      |
    | `Arr.asBoundedLengthArray(xs, 1, 5)` | `Arr.asBoundedLengthArray(1, 5, xs)` |

    `Str` gets the same treatment, so the two namespaces read alike:

    | before                                | after                                 |
    | :------------------------------------ | :------------------------------------ |
    | `Str.isMinLengthString(s, 12)`        | `Str.isMinLengthString(12, s)`        |
    | `Str.isMaxLengthString(s, 32)`        | `Str.isMaxLengthString(32, s)`        |
    | `Str.isFixedLengthString(s, 2)`       | `Str.isFixedLengthString(2, s)`       |
    | `Str.isBoundedLengthString(s, 8, 16)` | `Str.isBoundedLengthString(8, 16, s)` |
    | `Str.asMinLengthString(s, 12)`        | `Str.asMinLengthString(12, s)`        |
    | `Str.asMaxLengthString(s, 32)`        | `Str.asMaxLengthString(32, s)`        |
    | `Str.asFixedLengthString(s, 2)`       | `Str.asFixedLengthString(2, s)`       |
    | `Str.asBoundedLengthString(s, 8, 16)` | `Str.asBoundedLengthString(8, 16, s)` |

    The **type** parameters follow the same order — the container (`Xs` / `S` / `E`)
    now comes after the lengths, e.g. `Arr.asMinLengthArray<Xs, MinLength>` is now
    `Arr.asMinLengthArray<MinLength, Xs>` — so an explicit type argument list reads
    in the same order as the call.

    Omitting the array or string now returns a reusable guard/cast, so the curried
    form is plain partial application of the same signature:

    ```ts
    const hasThree = Arr.isMinLengthArray(3);
    const isSmallSelection = Arr.isBoundedLengthArray(1, 5);
    const asRgb = Arr.asFixedLengthArray(3);
    ```

    The eight `Arr.is*` guards gained curried overloads; the `as*` casts in both
    namespaces already had one, and its argument order is unchanged.

    BREAKING CHANGE: every call to the twenty functions above must swap its
    arguments so the length comes first, and an explicit type argument list must
    move the container type last. The curried `as*` overloads are unaffected.

    **Length-preserving array utilities now keep the branded length constraint of
    their input.** `Arr.map` was outright broken for a length-branded input:
    `MinLengthArray<3, E>` is an intersection of a tuple and the brand object, which
    TypeScript does not treat as an array type, so the homomorphic
    `Readonly<{ [K in keyof Ar]: B }>` mapped `length`, the array methods and the
    brand keys to `B` as well and produced a non-array object. It now goes through
    ts-type-forge's `ChangeArrayElement`, which rebuilds the structural part from the
    bounds recovered from the brand and re-applies the brand:

    ```ts
    declare const history: MinLengthArray<3, number>;

    const labels = Arr.map(history, (n) => `#${n}`); // MinLengthArray<3, string>
    const first: string = labels[0]; // no `undefined`, as before the map
    ```

    `Arr.toSorted`, `Arr.toSortedBy`, `Arr.toReversed`, `Arr.set`, `Arr.toUpdated`,
    `Arr.toFilled` and `Arr.toRangeFilled` previously degraded a branded input to
    `NonEmptyArray` (or a plain array) and now keep the full constraint too.
    (`Arr.copy` already returned its input type, so it was never affected.)

    **`Arr.partition` / `Arr.chunk` now report the bounds of each chunk**, and
    `Arr.create` / `Arr.newArray` report an exact length past the tuple range:

    | call                   | before               | after                                    |
    | :--------------------- | :------------------- | :--------------------------------------- |
    | `Arr.partition(xs, 2)` | `readonly E[][]`     | `readonly BoundedLengthArray<1, 2, E>[]` |
    | `Arr.create(12, 'x')`  | `NonEmptyArray<'x'>` | `FixedLengthArray<12, 'x'>`              |

    The chunk's _lower_ bound is the point: `partition` never emits an empty chunk,
    so indexed access into one is no longer `undefined` at position `0`.

    ```ts
    const [firstChunk] = Arr.partition(values, 2);

    if (firstChunk !== undefined) {
        const first = firstChunk[0]; // not `| undefined`
    }
    ```

    BREAKING CHANGE: a chunk is now branded, so an expected value compared against
    one needs the unbranded type spelled out — `assert.deepStrictEqual<readonly (readonly number[])[]>(chunks, […])`.
    `Arr.zeros` and `Arr.seq` are deliberately unchanged: their argument type only
    carries literals up to `SmallUint`, which they already expand into an exact
    tuple, so there is no case left for a brand to describe.

    **The array operations now report the right length constraint for a
    length-constrained input**, via ts-type-forge's `ConstrainedList`.

    `Arr.set`, `Arr.toUpdated`, `Arr.tail`, `Arr.butLast`, `Arr.toReversed` and
    `Arr.zip` were annotated with `List.*`, which decides what it can say from
    whether the input is a fixed-length tuple. A length-constrained array is not one
    — its `length` is `number` — so `List` handed the input type straight back. For
    the operations that shorten an array that is not merely imprecise, it is
    **wrong**:

    ```ts
    declare const xs: MinLengthArray<5, string>;

    Arr.tail(xs);
    // before: MinLengthArray<5, string> — a 4-element result claiming at least five
    // after:  MinLengthArray<4, string>
    ```

    `Arr.set` and `Arr.toUpdated` gain positional precision from the same change:

    ```ts
    Arr.set([1, 2, 3] as const, 1, 'x');
    // before: readonly [1 | 'x', 2 | 'x', 3 | 'x']
    // after:  readonly [1, 'x', 3]
    ```

    `Arr.toReversed` also drops a hand-rolled workaround
    (`HasLengthConstraint<Ar> extends true ? ChangeArrayElement<Ar, Ar[number]> : List.Reverse<Ar>`)
    which kept the length but collapsed the element positions to their union. One
    annotation now covers plain tuples and branded arrays alike.

    A brand intersected with an exact tuple — the shape `Arr.isMinLengthArray(3, xs)`
    produces — keeps all three of the brand, the exact length and the positions.

    **A union index is handled soundly, upstream.** `ArgArrayIndex<Ar>` for a tuple
    is the union of its indices, so this is reachable from ordinary code:

    ```ts
    declare const i: 0 | 2;
    Arr.set([1, 2, 3] as const, i, 'x');
    ```

    The call replaces one position or the other and never both, so a positional
    answer of `readonly ['x', 2, 'x']` is a type that no possible result satisfies.
    The cause was upstream: `List.SetAt` walked the tuple asking `Position extends I`,
    which every member of a union answers at once, so all of them were replaced.
    ts-type-forge 9.1.1 fixes that at the source, so `Arr.set` and `Arr.toUpdated`
    pass the index straight through. Upstream widens only the positions the index can
    actually name:

    ```ts
    Arr.set([1, 2, 3] as const, i, 'x'); // i: 0 | 2
    // readonly [1 | 'x', 2, 3 | 'x'] — index 1 is not among `0 | 2`, so it stays `2`
    ```

    A single literal index keeps the exact positional answer, as before.

    **`Arr.take`, `Arr.takeLast`, `Arr.skip` and `Arr.skipLast` are sound now, but
    not more precise.** They used to hand a branded input straight back —
    `Arr.take(xs, 2)` on an "at least 5" array claimed the two-element result still
    held at least five. They now return the unconstrained `readonly E[]` for a
    branded input, and keep the exact `List.*` tuple result for a plain array or
    tuple.

    They do not yet use `ConstrainedList.Take` and friends. Against ts-type-forge
    9.1.0 they could not: those rebuilt the bounds from `N` and could not be
    instantiated against a still-generic `Ar` at all. 9.1.1 lifts that — it no
    longer distributes over `N`, so the instantiation stays bounded — which makes
    propagating the bound through these four possible as a follow-up. It is left out
    of this release because it changes their result type for branded inputs and
    deserves its own measurement.

    **`Arr.toSorted` and `Arr.toSortedBy` deliberately keep their existing
    annotation.** An arbitrary permutation may move any element anywhere, so "same
    length, element type widened to the union" stays the honest answer for them.

    **Type-parameter order now follows value-parameter order everywhere.** An audit
    comparing each type parameter's declaration position against the first value
    parameter that mentions it turned up two more signatures out of step, both
    reordered:

    | function                                    | before   | after    |
    | :------------------------------------------ | :------- | :------- |
    | `Arr.sumBy(array, mapFn)`                   | `<N, E>` | `<E, N>` |
    | `Arr.partition(array, chunkSize)` / `chunk` | `<N, E>` | `<E, N>` |

    `Arr.toUpdated`'s curried overload reorders its type parameters to `<I, E, V>`
    for the same reason.

    Deliberately left alone: `Result.fold` and `TernaryResult.fold` declare
    `<S, E, S2, E2>` / `<S, W, E, S2, W2, E2>`, grouping input types before output
    types rather than following first use — that mirrors
    `Result<S, E>` → `Result<S2, E2>` and reads better than the alternative.
    `TernaryResult<S, E, W = E>` keeps `W` last so its default can refer to `E`.

    BREAKING CHANGE: `Arr.sumBy` and `Arr.partition` (and its `Arr.chunk` alias)
    swap their two type parameters, and the curried `Arr.toUpdated` reorders its to
    `<I, E, V>`. Only call sites passing explicit type arguments are affected;
    inference is unchanged.

    **`Arr.isArray` detects `unknown` and `any` with `IsUnknown` / `IsAny`** instead
    of re-spelling them as `TypeEq<T, unknown>` / `TypeEq<T, any>`, which also drops
    the `no-explicit-any` suppression the old form needed. Behavior is unchanged.

    **The length guards and casts are regrouped, and the structural tuple family is
    completed.** `isEmpty` / `isNonEmpty` narrow to the branded types, so they now
    live with the rest of the branded guards rather than in general validation, and
    the structural `*Tuple` guards move to a file of their own:

    | module                                   | holds                                                                                         |
    | :--------------------------------------- | :-------------------------------------------------------------------------------------------- |
    | `array-utils-length-bounded-array-guard` | `isMin/Max/Bounded/FixedLengthArray`, **`isEmpty`**, **`isNonEmpty`**                         |
    | `array-utils-length-bounded-array-cast`  | `asMin/Max/Bounded/FixedLengthArray`, `asNonEmptyArray`, **`asEmptyArray`** (new)             |
    | `array-utils-length-bounded-tuple-guard` | `isMin/Max/Bounded/FixedLengthTuple`, **`isEmptyTuple`** (new), **`isNonEmptyTuple`** (new)   |
    | `array-utils-length-bounded-tuple-cast`  | **`asMin/Max/Bounded/FixedLengthTuple`**, **`asEmptyTuple`**, **`asNonEmptyTuple`** — all new |
    | `array-utils-validation`                 | `isArray`, `every`, `some`, `indexIsInRange`                                                  |

    New API:

    - `Arr.asEmptyArray(xs)` — the cast counterpart of `Arr.isEmpty`, and the
      length-0 specialization of `Arr.asFixedLengthArray`.
    - `Arr.isEmptyTuple(xs)` / `Arr.isNonEmptyTuple(xs)` — the structural
      counterparts of `isEmpty` / `isNonEmpty`, narrowing to `readonly []` and
      `MinLengthTuple<1, E>`.
    - `Arr.asFixedLengthTuple` / `asMinLengthTuple` / `asMaxLengthTuple` /
      `asBoundedLengthTuple` / `asEmptyTuple` / `asNonEmptyTuple` — the cast
      counterparts of the structural tuple guards, with the same length-first
      argument order and curried overloads as the branded family.

        These take `Xs extends readonly unknown[]` and answer
        `MinLengthTuple<N, Xs[number]> & Xs`, exactly as the branded casts answer
        `MinLengthArray<N, Xs[number]> & Xs`. Typing the parameter as `readonly E[]`
        instead would _widen_ the caller's type — an exact five-tuple would come back
        as "at least three" — which is the one thing a cast should never do, and
        which neither `Arr.as*Array` nor `Str.as*` does.

    Prefer the branded `*Array` family; the structural `*Tuple` one is there for
    when a tuple type is specifically what you need. Only the module layout moved —
    every symbol is still re-exported through `Arr`, so no import path changes for
    consumers.

    **`ts-type-forge` moves to the 9.x line.** The range goes from `~7.2.1` to
    `^9.1.1` — a caret rather than a tilde, so the consumer's tree can dedupe it
    against their own copy instead of being held to one patch line.

    It stays in `dependencies`, where it already was, and not in `peerDependencies`:
    ts-type-forge is types-only — its `exports` map has no runtime entry at all — so
    it adds nothing to a bundle, and nothing breaks if two copies end up in the tree.
    Its brands are keyed by a string literal rather than a `unique symbol`, so
    separate copies stay structurally compatible. A peer range would push a package
    the consumer never named into their install, for no benefit; `typescript` stays a
    peer dependency because that one genuinely must be shared.

    BREAKING CHANGE: the `ts-type-forge` dependency moves from `~7.2.1` to `^9.1.1`,
    for `ChangeArrayElement`, the bound accessors it is built on, and the
    `ConstrainedList` namespace. ts-type-forge types appear in ts-data-forge's own
    public signatures, so a project that also depends on `ts-type-forge` directly
    needs to be on the 9.x line. Three of its breaks are worth naming: 8.0.0
    constrains the bounds of `UintRange` / `UintRangeInclusive` to `Uint11` (ranges
    that already fit are unaffected), and 9.0.0 moves the length / index parameter
    first on `MakeTuple` and on `List.SetAt` / `Tuple.SetAt`, matching the rest of
    that library.

    **New rule `prefer-canonical-length-cast`** in `eslint-plugin-ts-data-forge`,
    the `Arr.as*` counterpart of `prefer-canonical-length-guard`:

    | ❌ written as                        | ✅ canonical form               | relation       |
    | :----------------------------------- | :------------------------------ | :------------- |
    | `Arr.asMinLengthArray(1, xs)`        | `Arr.asNonEmptyArray(xs)`       | type-identical |
    | `Arr.asBoundedLengthArray(n, n, xs)` | `Arr.asFixedLengthArray(n, xs)` | strengthens    |
    | `Arr.asMaxLengthArray(0, xs)`        | `Arr.asEmptyArray(xs)`          | strengthens    |

    A cast only ever returns the narrowed value, so strengthening the result type is
    safe — it stays assignable everywhere the old one was.
    `Arr.asBoundedLengthArray(0, n, xs)` → `Arr.asMaxLengthArray(n, xs)` is
    deliberately not reported: it would drop the `MinLengthArray<0, E>` brand, a
    widening rather than a rename.

    Both `prefer-canonical-length-*` rules now rewrite **within a family**: a branded
    `*Array` guard or cast normalizes to `isEmpty` / `isNonEmpty` / `asEmptyArray` /
    `asNonEmptyArray`, and a structural `*Tuple` one to the new `isEmptyTuple` /
    `isNonEmptyTuple` / `asEmptyTuple` / `asNonEmptyTuple`:

    | ❌ written as                        | ✅ canonical form               |
    | :----------------------------------- | :------------------------------ |
    | `Arr.isFixedLengthArray(0, xs)`      | `Arr.isEmpty(xs)`               |
    | `Arr.isFixedLengthTuple(0, xs)`      | `Arr.isEmptyTuple(xs)`          |
    | `Arr.isMinLengthTuple(1, xs)`        | `Arr.isNonEmptyTuple(xs)`       |
    | `Arr.asFixedLengthArray(0, xs)`      | `Arr.asEmptyArray(xs)`          |
    | `Arr.asFixedLengthTuple(0, xs)`      | `Arr.asEmptyTuple(xs)`          |
    | `Arr.asBoundedLengthTuple(n, n, xs)` | `Arr.asFixedLengthTuple(n, xs)` |

    Before the `*Tuple` degenerate guards existed, the only named target was the
    branded `isEmpty` / `isNonEmpty`, so rewriting a `*Tuple` guard _strengthened_
    the narrowed type by adding the brand. Sound, but it silently moved the value
    into the other family. No rewrite crosses the branded/structural divide any more;
    the few that still strengthen do so within one family, adding the structural part
    its named target already carries (e.g. `Arr.isMaxLengthArray(0, xs)` →
    `Arr.isEmpty(xs)` gains the `readonly []` that `FixedLengthArray<0, E>` includes
    and `MaxLengthArray<0, E>` does not).

    BREAKING CHANGE: `prefer-canonical-length-guard` previously rewrote
    `Arr.isFixedLengthTuple(0, xs)`, `Arr.isMaxLengthTuple(0, xs)`,
    `Arr.isBoundedLengthTuple(0, 0, xs)` and `Arr.isMinLengthTuple(1, xs)` to
    `Arr.isEmpty` / `Arr.isNonEmpty`; it now rewrites them to `Arr.isEmptyTuple` /
    `Arr.isNonEmptyTuple`. Code already autofixed by the old rule keeps compiling —
    the branded type it produced is narrower — but re-running the fixer no longer
    adds the brand, so a value that relied on it needs the branded guard spelled out.
    The new `prefer-canonical-length-cast` follows the same lanes from the start, so
    `Arr.asMaxLengthArray(0, xs)` goes to `Arr.asEmptyArray(xs)` rather than to
    `Arr.asFixedLengthArray(0, xs)`.

    The new rule is part of the `recommended` config preset, so it is enabled for
    anyone extending `eslintPluginTsDataForge.configs.recommended`.
    `prefer-canonical-length-guard` and the `xs.length <op> n` fixers it absorbed now
    emit the new length-first argument order.

    **The plugin's own `ts-type-forge` range moves with `ts-data-forge`'s.** It asked
    for `~7.2.1`, the same range `ts-data-forge` had; both go to `^9.1.1` together,
    so installing the plugin alongside the library still resolves a single copy.
    Nothing about the plugin's behavior changes: it uses ts-type-forge only for
    `DeepReadonly`, applied to `@typescript-eslint` AST nodes, and v9's change to
    that type affects arrays carrying extra keys — the length-constraint brands —
    which AST nodes do not have. Its 275 rule tests and the build pass unchanged. The
    placement was already right (`dependencies`, since `dist/types.d.mts` and
    `dist/rules/ast-utils.d.mts` import from it).

    Cost across this package's own suite: **+20.1k instantiations, about 1.0%**
    (1,946,577 against a 1,926,509 baseline).

### Patch Changes

- Updated dependencies [4dfe5d9]
    - ts-data-forge@14.0.0

## 0.2.0

### Minor Changes

- 534ac4d: **`Arr.isEmpty` and `Arr.isNonEmpty` now narrow to the branded length-constrained
  array types**, matching the rest of the `Arr` length-guard family.

    | guard                | before             | after                         |
    | :------------------- | :----------------- | :---------------------------- |
    | `Arr.isEmpty(xs)`    | `readonly []`      | `FixedLengthArray<0, E> & Xs` |
    | `Arr.isNonEmpty(xs)` | `NonEmptyArray<E>` | `MinLengthArray<1, E> & Xs`   |

    `isEmpty` was missing the brand entirely, so it was not equivalent to
    `Arr.isFixedLengthArray(xs, 0)`; `isNonEmpty` had the brand but dropped the input
    type instead of intersecting with it the way `Arr.isMinLengthArray` does. Both
    now behave exactly like their `is*LengthArray` counterparts.

    BREAKING CHANGE: the narrowed types are strictly narrower than before. Code that
    reads the narrowed value keeps compiling, but an explicit annotation such as
    `const empty: readonly [] = xs` after the guard, or passing the narrowed value
    where an unbranded array literal is expected, may now need the unbranded type
    spelled out.

    `prefer-canonical-length-guard` follows the new semantics: `isFixedLengthArray(xs, 0)`
    and `isMinLengthArray(xs, 1)` are now the _type-identical_ rewrites, and the
    structural `*Tuple` guards (`isFixedLengthTuple(xs, 0)`, `isMaxLengthTuple(xs, 0)`,
    `isBoundedLengthTuple(xs, 0, 0)`, `isMinLengthTuple(xs, 1)`) are rewritten too —
    those strengthen the narrowed type by adding the brand.

    `prefer-canonical-length-guard` additionally absorbs the five `xs.length <op> n`
    comparison rules — `prefer-arr-is-non-empty`, `prefer-arr-is-min-length-array`,
    `prefer-arr-is-max-length-array`, `prefer-arr-is-bounded-length-array` and
    `prefer-arr-is-fixed-length-array` — so one rule now covers both
    comparison → guard and guard → guard normalization.

    BREAKING CHANGE: those five rule names are removed from the plugin; enable
    `ts-data-forge/prefer-canonical-length-guard` instead. Their behavior is
    unchanged — the rule reuses their implementations rather than reimplementing
    them.

- 9dd4194: Ship a `recommended` config preset. `eslintPluginTsDataForge.configs.recommended`
  is a flat-config object that registers the plugin and enables every rule at
  `error`, so consuming projects can start from:

    ```ts
    export default [eslintPluginTsDataForge.configs.recommended];
    ```

    The preset registers the exported plugin object itself, so listing the plugin in
    your own `plugins` record alongside the preset does not trigger ESLint's
    `Cannot redefine plugin` error.

    Also exports the `ESLintFlatConfig` type alongside the existing `ESLintPlugin`.

- 534ac4d: Add the `prefer-canonical-length-guard` rule, which normalizes degenerate `Arr`
  length guards to their canonical spelling:

    - `Arr.isFixedLengthTuple(xs, 0)`, `Arr.isMaxLengthTuple(xs, 0)` and
      `Arr.isBoundedLengthTuple(xs, 0, 0)` → `Arr.isEmpty(xs)`
    - `Arr.isMinLengthArray(xs, 1)` → `Arr.isNonEmpty(xs)`

    Every rewrite narrows to exactly the same type, so the autofix is
    type-preserving.

### Patch Changes

- Updated dependencies [534ac4d]
    - ts-data-forge@13.0.0

## 0.1.7

### Patch Changes

- 8ef64f1: chore(deps): bump actions/checkout from 7.0.0 to 7.0.1
- 37cedcb: chore(deps): bump actions/setup-node from 6.4.0 to 7.0.0
- 6cb1c29: chore(deps): bump anthropics/claude-code-action from 1.0.177 to 1.0.178
- Updated dependencies [8ef64f1]
- Updated dependencies [37cedcb]
- Updated dependencies [6cb1c29]
    - ts-data-forge@12.2.2

## 0.1.6

### Patch Changes

- 59bfcbe: Fix how dependencies are specified.
- Updated dependencies [59bfcbe]
    - ts-data-forge@12.2.1

## 0.1.5

### Patch Changes

- Updated dependencies [36b9be2]
    - ts-data-forge@12.2.0

## 0.1.4

### Patch Changes

- Updated dependencies [1bf4200]
    - ts-data-forge@12.1.0

## 0.1.3

### Patch Changes

- Updated dependencies [db6c5f5]
    - ts-data-forge@12.0.0

## 0.1.2

### Patch Changes

- Updated dependencies [aec5752]
- Updated dependencies [bf3466d]
    - ts-data-forge@11.0.1

## 0.1.0

### Minor Changes

- f947b42: Initial release of `eslint-plugin-ts-data-forge`: 16 auto-fixable ESLint rules that steer TypeScript code toward `ts-data-forge` idioms (array length guards, `Arr` array helpers, branded-number casts, safe parsing, non-null-object checks, canonical array slicing, and removal of unnecessary type guards). The rules target the `ts-data-forge` v11 API and are versioned together with `ts-data-forge`.

    The package also exports typed rule-entry definitions — `EslintTsDataForgeRules` and `EslintTsDataForgeRulesOption` — mirroring `eslint-config-typed`, so consumers can type-check their rule configuration. These are auto-generated from the rule implementations (option types are derived at the type level from each rule's `TSESLint.RuleModule` signature), so they always stay in sync with the actual rules.
