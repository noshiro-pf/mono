# ts-data-forge

## 15.1.2

### Patch Changes

- 709cf89: Ship the license notices of code taken from elsewhere, under `third-party/`:
  `eslint-config-typed` those of `eslint-plugin-total-functions`,
  `eslint-plugin-tree-shakable` and `eslint-plugin-strict-dependencies`, which its
  plugins were forked from; `eslint-plugin-ts-restrictions` ESLint's, whose
  `no-restricted-syntax` schema its rule copies; and `ts-data-forge` that of
  `fast-deep-equal`, which `fastDeepEqual` was forked from. Each is the upstream
  license text, copied verbatim.

## 15.1.1

### Patch Changes

- eb9be0c: A `DOMException`, or a subclass of it, now counts as an error. `Result.fromThrowable` and `TernaryResult.fromThrowable` keep a thrown one as the `Err` value instead of wrapping it in `Error: {}`, `unknownToString` gives its message instead of `{}`, `isPanicError` is true for one marked with `markAsPanic`, and such a marked one is rethrown by `Result.fromThrowable`, `Result.fromPromise` and `AsyncResult` instead of becoming an `Err`. `TernaryResult.fromThrowable` and `TernaryResult.fromPromise` now rethrow a panic too, as their `Result` counterparts do. ts-data-forge re-exports these, so the same holds there, and its `Arr.join` now goes through `Result.fromThrowable`: it keeps a `DOMException` an element throws as its `Err` value, and rethrows a panic.
- Updated dependencies [eb9be0c]
    - ts-std-forge@0.6.1

## 15.1.0

### Minor Changes

- 0f38111: `Str`, `Json`, `Obj`, `IMap`, `ISet`, `IMapMapped`, `ISetMapped` and
  `TsDataForgeInternals.RefinedNumberUtils` are now frozen module namespace
  objects rather than plain objects, so a consumer that adds to or stubs one of
  their members can no longer do so. Every public name, member and qualified type
  path (`Json.Reviver`, `IMap<K, V>`,
  `TsDataForgeInternals.RefinedNumberUtils.NumberClass`) stays as it was; the
  internal `TsDataForgeInternals.RefinedNumberUtils` also names the helper types
  its factories return (`UnknownNumberBrand`, `OperatorsForInteger`, …), which
  were unexported before.

    They were TypeScript value namespaces, which compile to an immediately invoked
    function that a bundler keeps whole and that Node.js's type stripping refuses.
    Written as `export * as` modules, as `Arr` and `Num` already are, a bundle can
    drop the members it does not use, and the sources contain only erasable syntax.

## 15.0.1

### Patch Changes

- e68e601: `IMap`, `ISet`, `IMapMapped` and `ISetMapped` write with the key `-0` as they read with it. `has(-0)` and `get(-0)` already found the entry under `0`, but `delete(-0)`, `set(-0, v)` and `update(-0, f)` returned the collection unchanged. They now go through `withMutations`, which compares keys as the native `Map` and `Set` do.
- 6f38584: The direct form of `Arr.countBy` types each count of a tuple as `0 … N` rather than as an index (`0 … N - 1`), so a count equal to the tuple's length is in its type: `Arr.countBy(['a', 'a', 'a'] as const, (x) => x)` is `IMap<'a', 0 | 1 | 2 | 3>` (was `IMap<'a', 0 | 1 | 2>`). A plain array's count is still `SizeType.Arr`.
- 38a2075: `fastDeepEqual` compares an `ArrayBuffer`, a `SharedArrayBuffer` and a `DataView` by their bytes. Having no enumerable keys, any two of them were equal, whatever their length or contents, and `replaceEqualDeep` kept an old buffer when one with other bytes arrived.
- d92c572: The curried form of `Arr.flat` is typed by its depth, as the direct form is: `Arr.flat(2)(nested)` has the type of `Arr.flat(nested, 2)` (it was typed as if flattened once, and `Arr.flat(0)(xs)` as flattened once too). The curried form now takes the depth as a `SafeUint` or a small literal, as the direct form does; a plain `number` is converted with `asSafeUint`.
- 6790e63: The integer branded types' `pow` floors a fractional result, as its documentation says and as `div` does: `SafeInt.pow(2, -1)` is `0` (was `1`, rounded from `0.5`) and `Int16.pow(-2, -1)` is `-1` (was `-0`). `Int8` and `Uint8` do the same.
- e6a4dac: `FiniteNumber.random()`, `NonZeroFiniteNumber.random()`, `Int.random()` and `NonZeroInt.random()` return values spread over their range. Their default bounds are `±Number.MAX_VALUE`, whose span overflows to `Infinity`, so every call returned the same bound; so did any call whose range is wider than `Number.MAX_VALUE`.
- 745a60e: `Num.roundToInt` rounds as `Math.round` does, so a negative number rounds to the nearest integer: `Num.roundToInt(-2.3)` is `-2` (was `-1`) and `Num.roundToInt(-2.6)` is `-3` (was `-2`). `Num.round(digit)`, built on it, now agrees with `Num.roundAt` for a negative number, and `Num.roundToInt(0.49999999999999994)` is `0` (was `1`).
- 8f59370: A branded number type with two bounds saturates `+Infinity` to its `MAX_VALUE`, as its `fromNumber` documents, rather than to its `MIN_VALUE`. `FiniteNumber.mul(1e200, 1e200)` is `Number.MAX_VALUE` (was `-Number.MAX_VALUE`), `SafeInt.pow(10, 400)` is `Number.MAX_SAFE_INTEGER`, `Uint32.pow(2, 2000)` is `4294967295` and `Int16.fromNumber(Infinity)` is `32767`. `NaN` still becomes `MIN_VALUE`, which the `fromNumber` documentation now says.
- e45e274: `Obj.shallowEq` no longer reports two records with different keys as equal when the differing key of the first holds `undefined` (`Obj.shallowEq({ a: undefined }, { b: 1 })` was `true`), nor counts an inherited property of the second as one of its keys. Each key of the first must be an own key of the second.
- 7f9658b: `Arr.toFilled` returns `[]` for an empty array, in both forms, instead of throwing `TypeError: Expected a positive integer in [1, 2^32), got: 0`.

## 15.0.0

### Major Changes

- e9340d0: The type-only properties that tell `Some` from `None` are keyed by `unique symbol`s from the new types-only package `ts-std-forge-keys`, which are declared and never defined, and exported as types only: no code names them by accident: an object literal that writes them out does not type-check as an `Optional`, and a property access does not read a `Some`'s value. (Spreading an existing Optional copies its type, not its runtime value; the type of the spread is not an Optional to trust.) Two copies of ts-std-forge that depend on the same version of `ts-std-forge-keys` declare the same `Optional`; that version moves only when the runtime encoding of an Optional does, so copies that would read each other's Optionals wrongly also declare types that are not assignable to each other.

    A package that compiles declarations names an Optional by its type (`Some<1>`, `Optional<number>`). Where its declaration emit would have to spell an Optional's properties out (the spread of an Optional, or a mapped type over one that TypeScript expands), it fails with TS4023, since the keys cannot be named from that package; annotate the declaration's type.

- a6d03ea: `Optional` no longer wraps its value in an object. A `Some` is the value itself at runtime and `None` is one reserved string, so an `Optional` held in an array, a map or state costs no allocation: against the previous release, storing a million `Optional.some` values took 1/7 to 1/3 of the memory and reading them back ran about 5 times faster in a benchmark, and short `map` / `unwrapOr` pipelines ran 20–30% faster.

    Breaking changes:

    - `Some` and `None` no longer have `$$tag` or `value` properties. Read the value with `Optional.unwrap` (or `unwrapOr`, `unwrapThrow`, `expectToBe`, `match`) instead of `.value`: `Optional.isSome(o) ? o.value : d` becomes `Optional.isSome(o) ? Optional.unwrap(o) : d`. The `Some` / `None` types still tell the two apart at compile time, through type-only properties that do not exist at runtime.
    - `Optional.isOptional` is removed. A `Some` is its value, so any value other than the `None` string is a valid `Some` at runtime and no check can tell an `Optional` from a value that is not one. Likewise `Optional.isSome` tells a `Some` from `None` in a value typed as an `Optional`; it does not validate untrusted input.
    - `pipe(x).mapOptional` exists at runtime for every value; the type still offers it only when `x` is an `Optional`.
    - `AsyncData.isAsyncData` checks that a pending or failed value has a `previous` key, without checking what it holds (a `Some` of `undefined` is `undefined`).
    - `AsyncData.pending` and `AsyncData.err` tell an omitted `previous` from one passed by the number of arguments rather than by a default parameter, so `AsyncData.pending(Optional.some(undefined))` keeps its `Some`. Passing `undefined` for `previous` no longer type-checks: omit it, or pass `Optional.none`.
    - `Optional.unwrapOr` returns the value of a `Some` holding `null` or `undefined`; it used to return the default.
    - An `Optional` made by an earlier version (`{ $$tag, value }`) is not one to this version: values do not mix across the change, and a type error says so where TypeScript sees both.

    Nested `Optional`s keep working: `Optional.some(Optional.none)` is a `Some` holding `None`, and `Optional.unwrap(Optional.some(x))` is `x` whatever `x` is. A `Some` of a value that is not a reserved string is that value, so `Optional.some(Optional.some(5))` and `Optional.some(5)` are the same runtime value, while reserved strings (those that start with `"ts-std-forge::Optional/"`) are rewritten and keep each level of nesting apart; a string equal to an `Optional`'s runtime value is held as that `Optional` (`Optional.some("ts-std-forge::Optional/n0")` is `Optional.some(Optional.none)`). Falsy and nullish values are held as themselves: `Optional.some(0)` is `0` and `Optional.some(undefined)` is `undefined` at runtime, unlike before, when an `Optional` was always a truthy object. So do not test an `Optional` with truthiness, `??`, `?.` or a default parameter, which take such a `Some` for a missing value; test it with `Optional.isSome` / `isNone`, never with `typeof` either: a `Some` of a string is a string. For the same reason an API that branches on the kind of value it is given acts on the value a `Some` holds (`await` resolves a `Some` of a thenable, React's `useState` calls a `Some` of a function, `concat` spreads a `Some` of an array), and as a `WeakMap` key a `Some` is its value: `None` and a `Some` of a primitive throw (a non-registered symbol aside), and a `Some` of an object is the same key as that object. An `Optional` still survives `structuredClone`, `postMessage` and a JSON round trip, the last as far as JSON keeps the value it holds (a `Some` of `Infinity` comes back as `null`, as `Infinity` alone does, and a `Some` of `undefined` is dropped from an object, as `undefined` is). Two copies of the package agree on the representation, so values pass between them.

    In synstate, `getSnapshot()` and `initialValue` are `Optional`s, so the same change applies to them. Anything that compares values with `Object.is` now sees `Optional.some(x)` twice for the same `x` as the same value, where it used to get a new object each time: an operator's result (`map(() => Optional.some(id))`, `mapOptional`, `derive`), `skipIfNoChange` and a `createState` setter no longer emit or notify when the `Some` holds the very same `x` as before, and React's state bails out as it does for any unchanged value.

### Patch Changes

- e7b459f: `SafeNumber.parseInteger` (and `Num.safeParseInt`, which delegates to it) now accepts exactly what `Number` reads as a finite number, truncated toward zero, and its documentation says so. A leading-dot decimal such as `'.5'` or `'-.9'`, rejected before while `'0.5'` was accepted, now parses (to `0` / `-0`). The hexadecimal, binary and octal literals stay accepted, now documented rather than contradicting the "base-10" wording; `Num.safeParseInt`'s error message no longer says "base-10".
- d5640ce: The `abs` documentation of `Int8` and of `NegativeInt`, `NegativeSafeInt` and `NegativeFiniteNumber` now names the type it returns (`AbsoluteValue<N>` for `Int8`, whose `abs(-128)` is `128`; the positive type for the negative ones) instead of saying the result keeps the module's brand.
- Updated dependencies [2f758a4]
- Updated dependencies [ae57625]
- Updated dependencies [e9340d0]
- Updated dependencies [a6d03ea]
- Updated dependencies [a6d03ea]
- Updated dependencies [e7b459f]
- Updated dependencies [7d6f898]
- Updated dependencies [40645fa]
    - ts-type-forge@9.2.6
    - ts-std-forge@0.6.0

## 14.13.0

### Minor Changes

- 931ba22: New `Num.rem(a, b)`: `a % b`, with the divisor typed as `NonZeroNumber` (as `Num.isNonZero` narrows it) or a non-zero numeric literal, as `Num.div` takes it, since `a % 0` is `NaN`.

## 14.12.1

### Patch Changes

- 7b52a2d: `Int16.abs` and `NonZeroInt16.abs` now return `Uint16` and `PositiveUint16`, and `Int32.abs` and `NonZeroInt32.abs` return `Uint32` and `PositiveUint32`. They returned the input's own signed type, which `abs(MIN_VALUE)` (`2^15` / `2^31`) does not satisfy. Code that passes the result back where an `Int16` / `Int32` is expected no longer type-checks; convert it with `fromNumber` of the type it came from (`Int16.fromNumber`, `NonZeroInt16.fromNumber`, ..., which saturates `abs(MIN_VALUE)` to `MAX_VALUE`), or widen to `Int32` / `SafeInt`.
- Updated dependencies [6d6c016]
- Updated dependencies [1394a6b]
    - ts-type-forge@9.2.4

## 14.12.0

### Minor Changes

- 39ac703: Adds `Json.parseWithReviver(text, reviver)`, which returns `Result<unknown, string>` and passes the reviver each value as `unknown`: with a reviver, `JSON.parse` returns whatever the reviver returned for the root (a `Date`, `undefined`, ...), and a parent's value holds what it already returned for the children. The form of `Json.parse` that takes a reviver, which types all of that `JsonValue`, is deprecated; the next major removes it.

## 14.11.1

### Patch Changes

- 36ffebb: `Json.parse`'s documentation now says that with a reviver the result is whatever the reviver returned for the root, such as a `Date` or `undefined`, and is not checked to be JSON although it is typed `JsonValue`, so it is to be widened to `unknown` before it is narrowed. It also says that the reviver's `value` for an outer object holds what it already returned for the children, and that returning `undefined` for a child deletes that property from an object and leaves a hole in an array. The example widens and narrows the revived value instead of only checking `Result.isOk`. The types are unchanged.
- 23bfcbe: `List.Zip` no longer claims pairs that the shorter input cannot supply. When
  only one side's length is known, it used to keep that side's whole length:
  `List.Zip<[1, 2], readonly string[]>` was `readonly [[1, string], [2, string]]`,
  although zipping stops at the shorter input and the array may be empty. A pair
  is now required only while both inputs have a leading required element, and
  optional where only one does:

    ```ts
    type A = List.Zip<[1, 2], readonly string[]>;
    // before: readonly [readonly [1, string], readonly [2, string]]
    // after:  readonly [(readonly [1, string])?, (readonly [2, string])?]

    type B = List.Zip<[1, 2], readonly [string, ...string[]]>;
    // before: readonly [readonly [1, string], readonly [2, string]]
    // after:  readonly [readonly [1, string], (readonly [2, string])?]
    ```

    The same applies past the fixed prefix of a minimum-length tuple:
    `List.Zip<readonly [string, ...string[]], readonly [number, number, number]>`
    now makes its second and third pairs optional.

    `Arr.zip` in ts-data-forge returns `ConstrainedList.Zip`, which uses `List.Zip`
    for inputs without a length-constraint brand, so it is typed this way too:

    ```ts
    const ys: readonly number[] = [];
    const z = Arr.zip([1] as const, ys);
    // before: readonly [readonly [1, number]], so z[0][1] type-checked and threw
    // after:  readonly [(readonly [1, number])?], so z[0] needs a check first
    ```

    Code that indexed such a result without a check now gets a compile error where
    it used to fail at run time. Zipping two tuples of fixed length, two plain
    arrays, or arrays with a length-constraint brand is unchanged.

    Only leading required elements are counted. A tuple with optional elements, or
    with elements after a rest, is treated as possibly empty from that point on, so
    `List.Zip<[1, 2], readonly [string, ...string[], number]>` now makes its second
    pair optional, although that input always has at least two elements, and
    `List.Zip<[1, 2?], readonly string[]>` ends in an unsized rest, although its
    first input has at most two elements. The result is less precise than it could
    be, but it never claims a pair that may be missing.

- Updated dependencies [23bfcbe]
    - ts-type-forge@9.2.3

## 14.11.0

### Minor Changes

- 1f78470: Add the `ts-data-forge/array` subpath, which exports the functions of `Arr` one by one: `import * as Arr from 'ts-data-forge/array'` keeps the call sites as they are, and esbuild then keeps only the functions a bundle calls, with what they use. Imported from the package root, `Arr` is kept whole by esbuild once any member is used (`Arr.isNonEmpty` alone is about 26 kB minified, 7.5 kB gzipped; through the subpath it is under 0.1 kB). Some `Arr` functions still use `Num` or the branded-number helpers, which esbuild keeps whole together with the ts-std-forge `Optional` and `Result` they use (about 3.6 kB gzipped for `Arr.filter`). `Obj` no longer goes through `Arr`, so a bundle that uses `Obj` in esbuild drops from 8.0 to 1.4 kB gzipped. `import { Arr } from 'ts-data-forge'` is unchanged.
- d567a6a: Add the `ts-data-forge/number` subpath, which exports the functions of `Num` one by one, as `ts-data-forge/array` does for `Arr`: `import * as Num from 'ts-data-forge/number'` keeps the call sites as they are, and a bundle keeps only the functions it calls. The `is*` and `as*` function of every branded number type (`isUint32`, `asSafeUint`, …) is now defined on its own instead of being taken from the shared operator factory, so a bundle that calls one no longer keeps the factory, `Num` and the ts-std-forge `Optional` and `Result` (esbuild, gzipped: `asUint32` 3.5 → 0.2 kB; Vite: 1.5 → 0.2 kB). The `Arr` functions that used them follow: through `ts-data-forge/array`, `Arr.filter` drops from 3.6 to 0.2 kB in esbuild and from 1.6 to 0.2 kB in Vite. The branded-number objects (`Uint32`, `SafeUint`, …) and `import { Num } from 'ts-data-forge'` are unchanged.

### Patch Changes

- e9420e9: Drop the runtime dependency on `@sindresorhus/is`. The six guards these packages used from it (`isError`, `isDate`, `isRegExp`, `isMap`, `isSet`, `isTypedArray`) are now a few lines of their own that read the same `Object.prototype.toString` tag, so they answer as before, across realms included. `@sindresorhus/is` stayed mostly whole in a bundle that used any one of them: a bundle that reaches `fastDeepEqual`, `replaceEqualDeep`, `unknownToString`, `Result.fromThrowable` or the panic helpers is about 12 kB smaller minified (about 3 kB gzipped).
- a48864f: `eslint-config-typed`: add `ts-restrictions/no-detached-jsdoc` (`error` in the TypeScript config), which reports a `/** … */` block that TypeScript attaches to no node — one left above another block, at the end of a file or a block, inside an expression, on a JSX attribute or a call argument — so that an editor shows it nowhere. A top-level block with only imports before it and a blank line after it, or with `@module` / `@packageDocumentation` / `@file` / `@fileoverview`, is left alone as the module's documentation. The generated rule option types no longer leave their `### schema` block detached above the `Options` description: the two are one block.

    `ts-data-forge`: the documentation of `NumberClass` in the refined number utilities is attached to it again.

- Updated dependencies [e9420e9]
    - ts-std-forge@0.5.3

## 14.10.2

### Patch Changes

- eb65772: The `'update'` action of `IMap.withMutations` and `IMapMapped.withMutations` now calls its updater for a key whose value is `undefined`, as `update` does. It treated such a key as missing, so the batched form left the value unchanged (and warned "key not found" when that message is on) where `update` replaced it.
- 5618786: `Json.stringifySortedKey` no longer drops properties it failed to collect. It sorted by passing every key it found as `JSON.stringify`'s allowlist, but its search skipped objects nested in an array of arrays and the objects `toJSON` returns, so `{ a: [[{ b: 1 }]] }` came out as `{"a":[[{}]]}` and `{ x: { toJSON: () => ({ y: 1 }) } }` as `{"x":{}}`, still as `Result.ok`. The keys are now collected while `JSON.stringify` walks the value, so every level is seen. A circular value now gives `Result.err` instead of throwing a `RangeError` from the search.
- c53c17d: `Num.divInt` no longer floors its divisor. A divisor in `(-1, 1)` floored to `0` or `-1`, so `Num.divInt(5, asNonZeroFiniteNumber(0.5))` returned `Infinity` and `Num.divInt(0.3, asNonZeroFiniteNumber(0.5))` returned `NaN`, both typed as integers; they now return `10` and `0`. The result is `⌊⌊a⌋ / b⌋`, unchanged for an integer divisor. The JSDoc no longer says that division by zero returns `NaN`, since the divisor's type excludes zero.
- 86c41cb: `Obj.pick` and `Obj.omit`, direct and curried, now match numeric and symbol keys as their types say. They compared the requested keys with what `Object.entries` yields, which is always a string and never a symbol, so `Obj.pick({ 1: 'a', b: 2 }, [1])` returned `{}` and `Obj.omit({ 1: 'a', b: 2 }, [1])` kept `1`. A numeric key now matches its string form, `pick` copies a requested symbol-keyed property, and `omit` keeps the symbol-keyed properties it is not asked to omit instead of dropping all of them.
- b7a2d57: `replaceEqualDeep` now copies an own `__proto__` key, such as one `JSON.parse` produces, as a property. The copy it builds when a plain object changed was filled by assignment, so `__proto__` went through the setter and became the copy's prototype: the key was missing from `Object.keys` and `JSON.stringify`, its properties were inherited instead, and the result was not deeply equal to `next`.
- a5235cf: Return singleton chunks when `Arr.partition` or `Arr.chunk` is given a chunk
  size of `1`, including their curried forms, instead of dropping every element.

## 14.10.1

### Patch Changes

- ad2df6c: `fastDeepEqual` no longer throws a `TypeError` on objects with a `null` prototype, such as `Object.create(null)` dictionaries and `Object.groupBy` results; it compares their keys like any other object. Two React elements that differ only in `_owner` now compare equal: the React rule meant to skip `_owner` made every element pair unequal instead, so a `shouldComponentUpdate`, memo or `equals` comparer built on it reported a change whenever a value held an element. An element is recognized by a `$$typeof` that is a symbol, as React sets it; an object with any other `$$typeof` has its `_owner` compared like any other key.

## 14.10.0

### Minor Changes

- 7f3e173: Add `replaceEqualDeep(current, next, options?)`. It returns `next` with every part deeply equal to the same part of `current` replaced by that part (structural sharing), and `current` itself when the whole of `next` is deeply equal to it, so a reader that compares by reference sees a new object only where the value changed. Plain objects and arrays are walked into; a `Map`, a `Set`, a `Date` or a class instance is compared with `fastDeepEqual` and kept or replaced whole. Array items are matched by index, or by `options.key` for the items it returns a key for.

## 14.9.0

### Minor Changes

- 079cb28: Add `AsyncData<S, E>`, the state of data fetched asynchronously: `idle`, `pending`, or settled as the `Ok` / `Err` of `Result`. A pending or failed request keeps the latest success value as `previous`; `AsyncData.toPending` and `AsyncData.settle` move between the states and fill it in, and `AsyncData.isSettled` narrows a value to a `Result`. ts-data-forge re-exports it.

### Patch Changes

- Updated dependencies [079cb28]
    - ts-std-forge@0.5.2

## 14.8.0

### Minor Changes

- f89dc57: `range` and `Arr.range` now accept any non-zero step for non-negative bounds and still type the result as `SafeUint`. A negative step only counts down from `start` towards `end`, so every value stays non-negative; the overload used to ask for a positive step, so `range(asSafeUint(n), 0, -1)` fell through to the general overload and gave `SafeInt`. A call with non-negative bounds and a negative step, such as `range(5, 0, -1)`, is now typed `SafeUint` instead of `SafeInt`.

## 14.7.1

### Patch Changes

- 6e23aed: Back every JSDoc `@example` with a type-checked sample file

    The `@example` blocks under `src/` are filled from real `.mts` files under
    `samples/`, which the package type-checks and — where the package runs its
    samples — executes as Vitest cases. Forty-four source files still carried
    `@example` blocks written by hand, so what they showed was compiled by
    nothing: the snippets are now sample files, and the ones that cannot be
    reached from `samples/` — a module-local helper, or a block that is not
    TypeScript at all — say what they do in prose instead.

    Documentation only; no runtime or type change. A few examples read slightly
    differently for it, because an illustration with nothing to assert became one
    with an assertion.

- Updated dependencies [6e23aed]
    - ts-std-forge@0.5.1

## 14.7.0

### Minor Changes

- 9c21467: Move the algebraic data type core from ts-data-forge to ts-std-forge and reverse the dependency between the two packages (Sumi D-49).

    `Result`, `Optional`, `TernaryResult`, `AsyncResult`, `pipe` and `match` are now implemented in ts-std-forge, together with the helpers they need: the four variant types (`Ok`, `Err`, `Some`, `None`), `PanicError` and its constructor and guard, `unknownToString`, `hasKey` / `isRecord` / `keyIsIn` / `isNonNullObject`, and `expectType`. ts-data-forge re-exports every one of them and now depends on ts-std-forge, which no longer depends on ts-data-forge at all.

    **Nothing is removed from either package, and the move itself changes no behavior.** The re-exports denote the same declarations, so `import { Result } from 'ts-data-forge'` and `import { Result } from 'ts-std-forge'` are interchangeable, values built through either are the same type, and the runtime tags are unchanged. New code should prefer `ts-std-forge`. Two behavior changes do arrive with the port, both described below: the boundary functions now rethrow a `PanicError`, and `Num.safeParseInt` rejects a value that overflows to `Infinity`.

    The panic path arrives with it. `panic`, `unreachable` and `todo` live in ts-std-forge; `PanicError`, `isPanicError` and `createPanicError` are exported from both. `Result.fromThrowable`, `Result.fromPromise`, `AsyncResult.fromThrowable` and `AsyncResult.fromPromise` now rethrow a `PanicError` instead of converting it to `Err`, and the `unwrapThrow` / `unwrapErrThrow` / `expectToBe` / `safeUnwrap` families throw one (still an `Error` with the same message), so a programming error cannot masquerade as a recoverable failure.

    `Num.safeParseFloat` and `Num.safeParseInt` are now implemented by delegating to `SafeNumber.parse` and `SafeNumber.parseInteger`, keeping their own contract on top: the `FiniteNumber` / `Int` brand on the success side and an `Error` on the failure side. **`Num.safeParseInt` rejects a value that overflows to `Infinity`, where it used to accept one.** `Number('1e400')` is `Infinity` while `parseInt('1e400', 10)` is `1`, so the old agreement check let it through and returned `Ok(Infinity)` branded as `Int` — a value the brand promised could not exist. `SafeNumber.parseInteger` already checked finiteness, and delegating closes the hole.

    The samples and JSDoc examples that document the ADT core moved with the implementation.

### Patch Changes

- Updated dependencies [9c21467]
- Updated dependencies [9c21467]
- Updated dependencies [9c21467]
- Updated dependencies [9c21467]
    - ts-std-forge@0.5.0

## 14.6.4

### Patch Changes

- e2aafcf: Keep the imports that an unwrapped identity cast's argument uses.

    `stripDevOnlyCode` rewrites `castMutable(f(x))` to `f(x)` by erasing the text of
    the callee and the closing parenthesis. The first of those ranges starts at the
    call expression's own start, and the pass then decided whether a node still
    counted as a reference by asking whether its **start position** fell inside an
    erased range. The whole call therefore looked erased — argument included — so
    every name the argument used was read as unreferenced and its import was
    deleted, while the code that used it stayed. The result type-checked, because
    the check runs on the source, and threw `ReferenceError` at runtime.

    Two modules of `ts-data-forge@14.6.3` shipped that way: `Arr.scan` called
    `newArray` and `asPositiveUint32` without importing them, and `Arr.fill` called
    `copy` without importing it. Both threw on first use. `ts-data-forge` is
    released again here so that the corrected build goes out; nothing in its source
    changed.

    The pass now skips a node only when the node is contained in an erased range,
    so the callee disappears and the argument does not.

## 14.6.3

### Patch Changes

- 30de8fa: Build with the native TypeScript compiler and drop Rollup. Each module in `dist/` is emitted by `tsc` as written, then the type tests, the in-source tests, the identity casts and the comments are removed from it. The declarations are unchanged, every module exports the same names as before, and the JavaScript is smaller: 1437 KB across these packages before, 1041 KB after.

    Two things change in the published JavaScript. `export` declarations appear inline rather than in a trailing `export { ... }` list, and the line structure is the source's rather than a bundler's, so a stack trace or a source map lands where the code was written.

    `github-settings-as-code` was already compiled by `tsc`; what it gains here is the removal pass, so its `dist/` no longer carries `expectType(...)` calls.

## 14.6.2

### Patch Changes

- ce87449: Build with the native TypeScript compiler instead of Rollup. Each module in `dist/` is now emitted by `tsc` as written, with the type tests, in-source tests and identity casts removed afterwards, so `export` declarations appear inline rather than in a trailing `export { ... }` list. The declarations are unchanged and every module exports the same names as before.

## 14.6.1

### Patch Changes

- 7fa2b22: `IMapMapped` and `ISetMapped` now build their "key not found" warning with `unknownToString`, as `IMap` and `ISet` already did.

    The mapped variants were the only four of the eight call sites still using `String(...)`, which cannot accept the `null` and `undefined` that `MapSetKeyType` admits. The message is a `console.warn` diagnostic emitted only when the collection was created with the not-found warning enabled; the one visible difference is that a `bigint` key now prints as `1n` rather than `1`.

## 14.6.0

### Minor Changes

- d6124a5: Add `AsyncResult` — combinators for `Promise<Result>` values.

    - `AsyncResult<S, E>` type alias for `Promise<Result<S, E>>`.
    - `AsyncResult.fromPromise(promise, mapError?)` — converts a `Promise<S>` into an `AsyncResult<S, E>`; passing `mapError` gives the error channel a concrete type, and omitting it carries the rejection reason through as `unknown`, the same contract as `Result.fromPromise`.
    - `AsyncResult.fromThrowable(fn, mapError?)` — catches both a synchronous `throw` and an asynchronous rejection of `fn`; `mapError` is optional here in the same way.
    - `AsyncResult.map(asyncResult, mapFn)` / `AsyncResult.mapErr(asyncResult, mapFn)` — accept synchronous or `Promise`-returning mapping functions; a rejection thrown by the mapping function propagates as-is (no implicit error conversion).
    - `AsyncResult.flatMap(asyncResult, flatMapFn)` — chains functions returning an `AsyncResult` or a plain `Result`, short-circuiting on `Err`.
    - `AsyncResult.unwrapOr(asyncResult, defaultValue)`.
    - `map` / `mapErr` / `flatMap` also come in the same curried form as their `Result` counterparts.

## 14.5.0

### Minor Changes

- 4a69cc8: Add `Optional.match`, `Result.match`, `Result.fromOptional`, and `Result.safeTry` / `Result.safeUnwrap`

    - `Optional.match(optional, { some, none })` / `Result.match(result, { ok, err })` — fold into a plain value by case handlers (the function form of pattern matching; unlike `Result.fold`, the result is not wrapped in another container). Both support the curried form.
    - `Result.fromOptional(optional, error)` — the inverse of `Result.toOptional`, equivalent to Rust's `Option::ok_or`. Supports the curried form `Result.fromOptional(error)`.
    - `Result.safeTry(function* () { ... })` with `yield* Result.safeUnwrap(result)` — early-return error propagation emulating Rust's `?` operator. Passing an `async function*` returns a `Promise` of the `Result`, so `await` can be used inside the body.

## 14.4.0

### Minor Changes

- 1fe0b59: Add `Obj.filter` and `Obj.filterMap` for record transforms that drop entries.

    `Object.fromEntries(Object.entries(record).filter(...))` loses the evidence that
    the entries still describe the record they came from, so the result type can
    only be rebuilt from the element type. Both new functions state the invariant
    with a mapped type over `keyof R` instead:

    - the surviving keys are the keys of the source record, made optional, because
      a predicate may reject any of them;
    - a record keyed by an index signature stays **total** rather than becoming
      `Partial`. It names no specific key that could go missing, and
      `noUncheckedIndexedAccess` already adds `| undefined` on access, so `Partial`
      would only stop the result from being assignable back to the record type it
      came from;
    - symbol keys are dropped, matching what `Object.entries` enumerates.

    `Obj.filter` additionally narrows the value type when passed a type guard, so
    `Obj.filter(record, isString)` yields a record of strings. `Obj.filterMap`
    transforms and drops in one pass, using `Optional.some` / `Optional.none` rather
    than `undefined` so that records whose values are legitimately `undefined` stay
    expressible.

## 14.3.0

### Minor Changes

- 9810036: Add `Obj.map`, which transforms every value of a record while keeping its key
  set. Unlike `Object.fromEntries(Object.entries(record).map(...))`, the result is
  a mapped type over `keyof R`, so keys, their optional modifiers and index
  signatures survive instead of collapsing into `Partial<...>`.

## 14.2.1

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
    - ts-type-forge@9.2.1

## 14.2.0

### Minor Changes

- 695411a: Make the curried `Optional.map`, `Result.map` and `Result.mapErr` usable from
  a caller that is itself generic over the container.

    Each curried overload used to fix its parameter to the container spelled in
    terms of the mapper's input — `(optional: Optional<S>) => …`,
    `<E>(result: Result<S, E>) => …`, `<S>(result: Result<S, E>) => …`. Because
    `S` (resp. `E`) is bound when the mapper is passed, a caller generic over the
    container ends up needing `O` to be assignable to `Optional<Unwrap<O>>`, which
    TypeScript cannot show for a bare `O extends UnknownOptional` — even though
    every concrete instantiation satisfies it. The curried form was therefore
    unreachable from such a caller, which had to fall back to the direct, two-argument
    `Optional.map(a, mapFn)`.

    The returned function is now generic over the whole container, mirroring the
    direct overload:

    ```ts
    export function map<S, S2>(
        mapFn: (value: S) => S2,
    ): <O extends UnknownOptional>(
        optional: Unwrap<O> extends S ? O : never,
    ) => Optional<S2>;
    ```

    The conditional preserves the check — mapping a `(s: string) => …` over an
    `Optional<number>` is still an error — at the cost of a worse message for that
    case (`not assignable to 'never'` rather than naming the two optionals).
    Ordinary curried usage is unaffected and still infers the result precisely.

## 14.1.0

### Minor Changes

- f9f6b08: `Arr.every` used as a type guard now narrows to the element-substituted array
  rather than to a bare `readonly S[]`, so a tuple stays a tuple of `S` and a
  length-constrained array keeps its brand:

    ```ts
    declare const xs: MinLengthArray<3, string | number>;

    if (Arr.every(xs, isString)) {
        // now assignable to MinLengthArray<3, string>; previously it was not
        takesNonEmptyStrings(xs);
    }

    declare const pair: FixedLengthTuple<2, string | number>;

    if (Arr.every(pair, isString)) {
        // now assignable to readonly [string, string]; previously it was not
        takesStringPair(pair);
    }
    ```

    The old predicate said `array is readonly S[]`. TypeScript intersected that
    with the declared type, so indexed access happened to come out right, but the
    narrowed type was not assignable to the same container with `S` elements —
    callers had to reach for a type assertion to pass it on.

    Brand-carrying arrays select a separate overload returning
    `ChangeArrayElement<Ar, S> & Ar`; everything else states the homomorphic
    mapping directly, for the same reason as in `Arr.map` — a _generic_ `Ar`
    cannot decide `HasLengthConstraint`. Both are intersected with the input, so a
    brand intersected with an exact tuple — the shape `Arr.isMinLengthArray` and
    `Arr.asMinLengthArray` produce — keeps the brand, the length and the positions
    all at once.

    The curried form gets the same treatment. Its two cases are overloads of the
    _returned_ guard rather than of `Arr.every` itself, so a single
    `Arr.every(predicate)` value still accepts branded and unbranded arrays alike.

    `Arr.every` with a plain `boolean` predicate, and `Arr.some`, are unchanged.

### Patch Changes

- 20c6d36: `Arr.toSorted` is usable from a function that is itself generic over the array.
  Its parameter list was a conditional type — a tuple with an optional comparator
  for `readonly number[]` and a required one otherwise — and a generic `Ar` cannot
  decide it, so the whole argument list was rejected:

    ```ts
    const sortAscending = <const T extends readonly number[]>(
        xs: T,
    ): readonly T[number][] => Arr.toSorted(xs, (a, b) => a - b);
    // Argument of type '[T, (a: number, b: number) => number]' is not assignable
    // to parameter of type 'T extends readonly number[] ? ... : ...'
    ```

    The two cases are now two overloads, so resolution picks one per call. Concrete
    callers are unaffected — the optional comparator for numbers, the required one
    for everything else, and every reported result type are unchanged.

    This is the same class of problem 14.0.1 fixed for `Arr.map`, `Arr.toFilled`
    and `Arr.toRangeFilled`, except on the parameter side rather than the return
    side.

    `Arr.tail`, `Arr.butLast`, `Arr.zip`, `Arr.set` and `Arr.toUpdated` still do not
    resolve under a generic array parameter. They report `ConstrainedList.Tail` /
    `Zip` / `SetAt`, whose brand branch computes on the input's own bounds, and that
    computation expands the whole `SupportedLength` union when the input is a type
    parameter. Fixing those needs a change in ts-type-forge, not here; the reason is
    recorded in `array-utils-shape-invariants.test.mts` alongside the coverage.

## 14.0.1

### Patch Changes

- c3cbdbd: `Arr.map`, `Arr.toFilled` and `Arr.toRangeFilled` again report the plain
  homomorphic mapping (`{ [K in keyof Ar]: B }`) for an array or tuple that
  carries no length brand, so transforming a tuple into a same-length tuple
  works inside a function that is itself generic over the tuple:

    ```ts
    const mapValues = <const T extends readonly Readonly<{ v: unknown }>[]>(
        boxes: T,
    ): Readonly<{ [K in keyof T]: unknown }> => Arr.map(boxes, (b) => b.v);
    ```

    Since v14 the return type was a conditional branching on
    `HasLengthConstraint<Ar>`, which a _generic_ `Ar` cannot decide. The
    conditional stayed deferred and its branded branch made the result
    unassignable to the caller's own mapping, so callers had to reach for a type
    assertion. Concrete tuples were unaffected and keep the same result as before.

    Brand-carrying arrays are unaffected too: they select a separate overload that
    still returns `ChangeArrayElement<Ar, …>`, so `Arr.map` on a
    `MinLengthArray<2, number>` still yields a `MinLengthArray<2, …>`.

    `Arr.toSorted`, `Arr.toSortedBy`, `Arr.toReversed`, `Arr.toUpdated`,
    `Arr.tail`, `Arr.butLast` and `Arr.zip` still do not resolve under a generic
    array parameter and are unchanged here.

## 14.0.0

### Major Changes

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

## 13.0.0

### Major Changes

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

## 12.2.2

### Patch Changes

- 8ef64f1: chore(deps): bump actions/checkout from 7.0.0 to 7.0.1
- 37cedcb: chore(deps): bump actions/setup-node from 6.4.0 to 7.0.0
- 6cb1c29: chore(deps): bump anthropics/claude-code-action from 1.0.177 to 1.0.178

## 12.2.1

### Patch Changes

- 59bfcbe: Fix how dependencies are specified.

## 12.2.0

### Minor Changes

- 36b9be2: Make toPushed/toUnshifted return types assignable to NonEmptyArray

## 12.1.0

### Minor Changes

- 1bf4200: Add curried overloads and NonEmpty specializations to length validators

## 12.0.0

### Major Changes

- db6c5f5: Rename the branded-number namespaces' `clamp` operator to `fromNumber`.

    Every branded number type (`Int16`, `Uint8`, `PositiveFiniteNumber`, …) exposed a
    one-argument `clamp(x: number)` that coerces an arbitrary `number` into the type's
    domain by saturating it into `[MIN_VALUE, MAX_VALUE]` (and rounding to the nearest
    integer, for integer types). This is a total domain projection — the counterpart of
    the `is*` guard and the throwing `as*` cast — not the usual three-argument
    `clamp(value, lo, hi)`, and the name collided with `Num.clamp` (the curried range
    clamp) and the array slice-clamp helpers. It is now named `fromNumber`, which
    matches what it does and reads correctly even for open-domain types such as
    `PositiveFiniteNumber`, where there is no natural `[lo, hi]` range.

    `Num.clamp` and the array slice-clamped utilities are unchanged.

    The `MIN_VALUE` / `MAX_VALUE` constants are unchanged; their JSDoc now clarifies that
    for open-domain types they are the nearest _representable_ in-domain value (the
    saturation target of `fromNumber`), not the mathematical bound.

    BREAKING CHANGE: replace `<Type>.clamp(x)` with `<Type>.fromNumber(x)` for every
    branded number type — e.g. `Int16.clamp(100_000)` becomes
    `Int16.fromNumber(100_000)`. `Num.clamp` is not affected.

## 11.0.1

### Patch Changes

- aec5752: Generate the remaining branded-number modules — the 6 `operatorsForFloat`
  families (`FiniteNumber`, `NonNegative`/`NonPositive`/`NonZero`/`Positive`/
  `Negative` finite numbers) and the 2 `enum` modules (`Int8`, `Uint8`) — from the
  same declarative generator that already produces the integer modules, so all 34
  branded-number modules are now generated. The generated code is structurally
  identical to the previous hand-written modules (verified by a comment-stripped
  diff), so the runtime and type surface are unchanged; only the JSDoc prose is
  templated (with per-member overrides preserving design-intent notes such as why
  `add`/`sub` are absent from `NonZeroFiniteNumber`). Worked `@example` blocks are
  still embedded from `samples/`.

    With every branded-number type now generated, the `check:branded-number-casts`
    guard is removed — consistency is enforced by generation.

- bf3466d: Generate the branded-number **integer** modules (`Int`, `Uint`, `SafeInt`, the
  `Int16/32`, `Uint16/32`, `NonNegative*`, `Positive*`, `NonZero*`, `NonPositive*`
  and `Negative*` families — 26 modules) from a declarative config
  (`scripts/gen-branded-number`) instead of maintaining them by hand. The
  generated code is structurally identical to the previous hand-written modules
  (same factory calls, `is`/`as`, namespace objects and `expectType` assertions),
  so the runtime and type surface are unchanged; only the JSDoc prose is now
  produced from flag-driven templates for consistency, with worked `@example`
  blocks still embedded from `samples/`. Generation runs as part of the build.

    The `operatorsForFloat` families and the two `enum` modules remain hand-written
    for now and continue to be covered by `check:branded-number-casts`.

## 11.0.0

### Major Changes

- 22e5322: Adopt ts-type-forge v7's brand-based `NonEmptyArray` and reorganize the length-constrained helpers so each type's helpers live in that type's namespace.

    **Breaking changes:**

    - The branded array length **guards and casts** move from top-level into the **`Arr`** namespace: `isFixedLengthArray` / `isMinLengthArray` / `isMaxLengthArray` / `isBoundedLengthArray` (and the matching `as*` casts) are now `Arr.isFixedLengthArray` / `Arr.asFixedLengthArray` / … . The structural short-`N` guards (`Arr.is*LengthTuple`) are unchanged.
    - The length-constrained **string guards** move into a new **`Str`** namespace (mirroring `Num`): `isFixedLengthString` / … are now `Str.isFixedLengthString` / … , and new `Str.as*LengthString` casts are added.
    - Array producers now return the brand-based `NonEmptyArray` (an alias of `MinLengthArray<1>`) instead of the structural non-empty tuple. Input dispatch stays structural (`NonEmptyTuple`), so plain non-empty tuples are still accepted.

    Requires `ts-type-forge@^7.0.0`.

## [10.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v9.0.1...v10.0.0) (2026-07-17)

### Features

- Add brand-based length-constrained array guards and runtime-checked casts: `Arr.is{Fixed,Min,Max,Bounded}LengthArray` and the matching `Arr.as{Fixed,Min,Max,Bounded}LengthArray` ([#421](https://github.com/noshiro-pf/ts-data-forge/issues/421)).
- Constrain the length arguments of the branded array/string guards to the shared `SupportedLength` cap (integer literals in `0..2048`); non-literal numbers and out-of-range literals are rejected at the type level.

### BREAKING CHANGES

- Rename the structural tuple guards to match the types they narrow to: `isArrayOfLength` → `isFixedLengthTuple`, `isArrayAtLeastLength` → `isMinLengthTuple`, `isArrayAtMostLength` → `isMaxLengthTuple`, `isArrayBoundedLength` → `isBoundedLengthTuple`.
- Public signatures now reference the renamed ts-type-forge tuple types (`FixedLengthTuple` etc.); requires `ts-type-forge@^6.0.0`.

## [9.0.1](https://github.com/noshiro-pf/ts-data-forge/compare/v9.0.0...v9.0.1) (2026-07-12)

### Bug Fixes

- quote absolute paths in build.mts shell command strings ([#414](https://github.com/noshiro-pf/ts-data-forge/issues/414)) ([7cabddb](https://github.com/noshiro-pf/ts-data-forge/commit/7cabddbf52674d5c4bc289fd01cd70a4bea48468))

## [9.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v8.0.0...v9.0.0) (2026-07-10)

## [8.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v7.1.1...v8.0.0) (2026-07-09)

- fix!: changed isRecord to reject arrays ([#409](https://github.com/noshiro-pf/ts-data-forge/issues/409)) ([ff73b7d](https://github.com/noshiro-pf/ts-data-forge/commit/ff73b7d2c9b5077a7a3b1e44e36430d5d5131b22))

### BREAKING CHANGES

-   - isRecord([]) now returns false (it used to return true)

isRecord was changed to allow arrays in <https://github.com/noshiro-pf/ts-data-forge/pull/222>, but the change is reverted in this commit.

## [7.1.1](https://github.com/noshiro-pf/ts-data-forge/compare/v7.1.0...v7.1.1) (2026-07-06)

### Bug Fixes

- correct type annotations for generics in some curried functions ([#404](https://github.com/noshiro-pf/ts-data-forge/issues/404)) ([cb8a79f](https://github.com/noshiro-pf/ts-data-forge/commit/cb8a79fd0b29580a25fd058ed8b9d514634d4b4f))

## [7.1.0](https://github.com/noshiro-pf/ts-data-forge/compare/v7.0.1...v7.1.0) (2026-07-04)

### Features

- add Arr.isArrayAtMostLength and Arr.isArrayBoundedLength ([#403](https://github.com/noshiro-pf/ts-data-forge/issues/403)) ([e237320](https://github.com/noshiro-pf/ts-data-forge/commit/e2373205017da129a8d718dde931c66ade9f57a5))

## [7.0.1](https://github.com/noshiro-pf/ts-data-forge/compare/v7.0.0...v7.0.1) (2026-06-29)

### Bug Fixes

- fix ISet/IMap(Mapped) type definitions to be consistent ([#402](https://github.com/noshiro-pf/ts-data-forge/issues/402)) ([095526a](https://github.com/noshiro-pf/ts-data-forge/commit/095526a32b6e29bf65f097364d53fd3db79ad992))

## [7.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.13.1...v7.0.0) (2026-06-29)

### Features

- **breaking:** Re-organize arithmetic operations to Num namespace, update ts-type-forge to v4.0.0 ([#399](https://github.com/noshiro-pf/ts-data-forge/issues/399)) ([f68a729](https://github.com/noshiro-pf/ts-data-forge/commit/f68a729211d81e23f61539008a42127fc30f5e48))

## [6.13.1](https://github.com/noshiro-pf/ts-data-forge/compare/v6.13.0...v6.13.1) (2026-06-26)

### Bug Fixes

- fix the typing of pipe function ([#398](https://github.com/noshiro-pf/ts-data-forge/issues/398)) ([657271a](https://github.com/noshiro-pf/ts-data-forge/commit/657271a8a6b4771505342c0678a799d2a904216c))

## [6.13.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.12.0...v6.13.0) (2026-06-25)

### Features

- add Num.safeParseFloat for strict number parsing ([#397](https://github.com/noshiro-pf/ts-data-forge/issues/397)) ([71cd2e4](https://github.com/noshiro-pf/ts-data-forge/commit/71cd2e41c65f419e732c1341b7fe2e71f3099c61))

## [6.12.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.11.0...v6.12.0) (2026-06-25)

### Features

- add Num.safeParseInt for strict base-10 integer parsing ([#396](https://github.com/noshiro-pf/ts-data-forge/issues/396)) ([af543ec](https://github.com/noshiro-pf/ts-data-forge/commit/af543eca5c2b23a15267aa68e82686d49584bf6f))

## [6.11.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.10.0...v6.11.0) (2026-06-22)

### Features

- Use the NonEmptyString type as the return type of isNonEmptyString ([#395](https://github.com/noshiro-pf/ts-data-forge/issues/395)) ([d2788ea](https://github.com/noshiro-pf/ts-data-forge/commit/d2788ea0bc0bbb37f0b58fa9979e624c7544629a))

## [6.10.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.9.6...v6.10.0) (2026-06-18)

### Features

- add `implies` as an alias for `ifThen` ([#392](https://github.com/noshiro-pf/ts-data-forge/issues/392)) ([09a908c](https://github.com/noshiro-pf/ts-data-forge/commit/09a908c38ea6dd22e33860c86e1355cdace707b8))

## [6.9.6](https://github.com/noshiro-pf/ts-data-forge/compare/v6.9.5...v6.9.6) (2026-05-12)

### Bug Fixes

- fix dependencies ([#375](https://github.com/noshiro-pf/ts-data-forge/issues/375)) ([f380bdd](https://github.com/noshiro-pf/ts-data-forge/commit/f380bdd117976550b56b54a9a3c537c138fc72a4))

## [6.9.5](https://github.com/noshiro-pf/ts-data-forge/compare/v6.9.4...v6.9.5) (2026-05-10)

### Bug Fixes

- fix dependencies ([#370](https://github.com/noshiro-pf/ts-data-forge/issues/370)) ([bfd1a2e](https://github.com/noshiro-pf/ts-data-forge/commit/bfd1a2eefd4d9c7ab62af6e412758212dcd889e1))

## [6.9.4](https://github.com/noshiro-pf/ts-data-forge/compare/v6.9.3...v6.9.4) (2026-05-08)

### Bug Fixes

- fix entry point ([#369](https://github.com/noshiro-pf/ts-data-forge/issues/369)) ([49e60b7](https://github.com/noshiro-pf/ts-data-forge/commit/49e60b71f00b80585f6c528005d11f92de04d13b))

## [6.9.3](https://github.com/noshiro-pf/ts-data-forge/compare/v6.9.2...v6.9.3) (2026-05-07)

### Bug Fixes

- remove src/globals.d.mts and update dependencies ([#364](https://github.com/noshiro-pf/ts-data-forge/issues/364)) ([04784f0](https://github.com/noshiro-pf/ts-data-forge/commit/04784f0ee0ff49a1d4b8ef8b142b7c2a042fdb43))

## [6.9.2](https://github.com/noshiro-pf/ts-data-forge/compare/v6.9.1...v6.9.2) (2026-04-23)

### Bug Fixes

- update deps ([#353](https://github.com/noshiro-pf/ts-data-forge/issues/353)) ([2dae401](https://github.com/noshiro-pf/ts-data-forge/commit/2dae401da3266956a7f19fc9f3191636b791915d))

## [6.9.1](https://github.com/noshiro-pf/ts-data-forge/compare/v6.9.0...v6.9.1) (2026-04-23)

### Bug Fixes

- bump @sindresorhus/is from 7.2.0 to 8.0.0 ([#348](https://github.com/noshiro-pf/ts-data-forge/issues/348)) ([4bc770c](https://github.com/noshiro-pf/ts-data-forge/commit/4bc770cbc7b56fa1e01996ebe6caf7b3f5caeed7))

## [6.9.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.8.0...v6.9.0) (2026-04-03)

### Features

- add Obj.deepPick/deepOmit ([#333](https://github.com/noshiro-pf/ts-data-forge/issues/333)) ([bdca824](https://github.com/noshiro-pf/ts-data-forge/commit/bdca824e69308a0c0d1860052412ccc0236a75d0))

## [6.8.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.7.0...v6.8.0) (2026-03-18)

### Features

- add Arr.cartesianProduct ([#325](https://github.com/noshiro-pf/ts-data-forge/issues/325)) ([7c915ea](https://github.com/noshiro-pf/ts-data-forge/commit/7c915ea08df5ce31e2d60223df2fc39500a46b16))

## [6.7.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.6.0...v6.7.0) (2026-03-17)

### Features

- improve Obj.merge typing ([#324](https://github.com/noshiro-pf/ts-data-forge/issues/324)) ([fdbbc55](https://github.com/noshiro-pf/ts-data-forge/commit/fdbbc5554cdf58b2c1c22fe6bc185322d8e22dcb))

## [6.6.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.5.0...v6.6.0) (2026-03-14)

### Features

- add Obj.merge ([#320](https://github.com/noshiro-pf/ts-data-forge/issues/320)) ([3105dc1](https://github.com/noshiro-pf/ts-data-forge/commit/3105dc166b10b143637755b607115876426864ba))

## [6.5.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.4.0...v6.5.0) (2026-02-13)

### Features

- add fastDeepEqual ([#297](https://github.com/noshiro-pf/ts-data-forge/issues/297)) ([3c1a83a](https://github.com/noshiro-pf/ts-data-forge/commit/3c1a83a139e36c79d048f3ec85f86fe45ff7c8b5))

## [6.4.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.3.1...v6.4.0) (2026-02-05)

### Features

- add better support of zero-argument functions to memoizeFunction ([#289](https://github.com/noshiro-pf/ts-data-forge/issues/289)) ([7a8c48b](https://github.com/noshiro-pf/ts-data-forge/commit/7a8c48b8b4648c2b0f7994946ca0bc1a7f3d49e3))

## [6.3.1](https://github.com/noshiro-pf/ts-data-forge/compare/v6.3.0...v6.3.1) (2026-02-03)

### Bug Fixes

- bump ts-type-forge from 2.3.0 to 2.3.1 ([#286](https://github.com/noshiro-pf/ts-data-forge/issues/286)) ([ab35432](https://github.com/noshiro-pf/ts-data-forge/commit/ab35432c67d315e29b164c27710c288ad8686606))

## [6.3.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.2.2...v6.3.0) (2026-01-23)

### Features

- add debounce function ([#273](https://github.com/noshiro-pf/ts-data-forge/issues/273)) ([f07c7e6](https://github.com/noshiro-pf/ts-data-forge/commit/f07c7e64e2fcbea537392895d4adddb7218d38d8))

## [6.2.2](https://github.com/noshiro-pf/ts-data-forge/compare/v6.2.1...v6.2.2) (2026-01-23)

### Bug Fixes

- Change node version requirements ([#271](https://github.com/noshiro-pf/ts-data-forge/issues/271)) ([7ff7993](https://github.com/noshiro-pf/ts-data-forge/commit/7ff7993870993361d2638c99306517012942c3bc))

## [6.2.1](https://github.com/noshiro-pf/ts-data-forge/compare/v6.2.0...v6.2.1) (2026-01-05)

### Bug Fixes

- bump @sindresorhus/is from 7.1.1 to 7.2.0 ([#256](https://github.com/noshiro-pf/ts-data-forge/issues/256)) ([9c5b905](https://github.com/noshiro-pf/ts-data-forge/commit/9c5b9057be9b0b3b0e474fa0219899a98a7b96c1))

## [6.2.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.1.1...v6.2.0) (2026-01-02)

### Features

- Improved handling of objects in unknownToString ([#255](https://github.com/noshiro-pf/ts-data-forge/issues/255)) ([121814b](https://github.com/noshiro-pf/ts-data-forge/commit/121814bdff20fa227aa8e82ebe4b98bd11969e1e))

## [6.1.1](https://github.com/noshiro-pf/ts-data-forge/compare/v6.1.0...v6.1.1) (2025-12-27)

### Bug Fixes

- fix Arr.sumBy document ([#251](https://github.com/noshiro-pf/ts-data-forge/issues/251)) ([47dc15f](https://github.com/noshiro-pf/ts-data-forge/commit/47dc15f2cdea301ffab52e05a921ce7e9f1f800b))

## [6.1.0](https://github.com/noshiro-pf/ts-data-forge/compare/v6.0.0...v6.1.0) (2025-12-27)

### Features

- add Arr.sumBy ([#250](https://github.com/noshiro-pf/ts-data-forge/issues/250)) ([b7b6af9](https://github.com/noshiro-pf/ts-data-forge/commit/b7b6af9aafb508bc546a5f09a31f1f80251b77e5))

## [6.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v5.1.1...v6.0.0) (2025-11-28)

### Features

- **breaking:** fix isRecord implementation ([#222](https://github.com/noshiro-pf/ts-data-forge/issues/222)) ([cb146db](https://github.com/noshiro-pf/ts-data-forge/commit/cb146db2db5daf2952c34fdda5dd6b9a8cc903bd))

### BREAKING CHANGES

- **breaking:** Changed the implementation of `isRecord` function.
  The `isRecord` function previously returned `false` for arrays, but now it returns `true` because `string[]` etc. can be assigned to `Record<string, unknown>`.

## [5.1.1](https://github.com/noshiro-pf/ts-data-forge/compare/v5.1.0...v5.1.1) (2025-11-28)

### Bug Fixes

- fix runtime dependency ([#221](https://github.com/noshiro-pf/ts-data-forge/issues/221)) ([12eda3b](https://github.com/noshiro-pf/ts-data-forge/commit/12eda3bdcba2d3605b98ab0d89b2db4713c23ffa))

## [5.1.0](https://github.com/noshiro-pf/ts-data-forge/compare/v5.0.1...v5.1.0) (2025-11-21)

### Features

- improve type implementation of Result utilities and add isMutableRecord ([#208](https://github.com/noshiro-pf/ts-data-forge/issues/208)) ([14f25ed](https://github.com/noshiro-pf/ts-data-forge/commit/14f25edb633810a9ffcffb638a05516455da13be))

## [5.0.1](https://github.com/noshiro-pf/ts-data-forge/compare/v5.0.0...v5.0.1) (2025-11-14)

### Bug Fixes

- avoid using Error.isError ([#202](https://github.com/noshiro-pf/ts-data-forge/issues/202)) ([023e222](https://github.com/noshiro-pf/ts-data-forge/commit/023e2222f42fda7d2e3f398e24ef172bd07bc8ef))

## [5.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v4.1.0...v5.0.0) (2025-11-10)

### Features

- **breaking:** fix return type of Json.stringify ([#201](https://github.com/noshiro-pf/ts-data-forge/issues/201)) ([4a92303](https://github.com/noshiro-pf/ts-data-forge/commit/4a92303ac697c9d7cf2005e80b2a57c6161f0480))

## [4.1.0](https://github.com/noshiro-pf/ts-data-forge/compare/v4.0.0...v4.1.0) (2025-11-10)

### Features

- add TernaryResult ([#200](https://github.com/noshiro-pf/ts-data-forge/issues/200)) ([eeac8fd](https://github.com/noshiro-pf/ts-data-forge/commit/eeac8fdf84082b299d29ae20e052229f6be2e36e))

## [4.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v3.3.1...v4.0.0) (2025-11-10)

### Features

- **breaking:** Defined `Optional` and `Result` types globally and re… ([#194](https://github.com/noshiro-pf/ts-data-forge/issues/194)) ([54e0ddb](https://github.com/noshiro-pf/ts-data-forge/commit/54e0ddba8ab5bb3e79f2b5c574029c1e2711a644))

## [3.3.1](https://github.com/noshiro-pf/ts-data-forge/compare/v3.3.0...v3.3.1) (2025-10-18)

### Bug Fixes

- add type checking and testing to JSDoc sample code ([#176](https://github.com/noshiro-pf/ts-data-forge/issues/176)) ([a41f6e0](https://github.com/noshiro-pf/ts-data-forge/commit/a41f6e0f344cae6c8ddefae3bab0683c6a2359ca))

## [3.3.0](https://github.com/noshiro-pf/ts-data-forge/compare/v3.2.0...v3.3.0) (2025-09-16)

### Features

- unknownToString now outputs BigInt values ​​as "123n" instead of "123" ([#149](https://github.com/noshiro-pf/ts-data-forge/issues/149)) ([1da1397](https://github.com/noshiro-pf/ts-data-forge/commit/1da139769e75fc68544531af3befa5b509688d2b))

## [3.2.0](https://github.com/noshiro-pf/ts-data-forge/compare/v3.1.0...v3.2.0) (2025-08-28)

### Features

- add Arr.generateAsync ([#128](https://github.com/noshiro-pf/ts-data-forge/issues/128)) ([cb6b2d1](https://github.com/noshiro-pf/ts-data-forge/commit/cb6b2d1babf1958456bc1a3f9cf7a8ddae1b0e27))

## [3.1.0](https://github.com/noshiro-pf/ts-data-forge/compare/v3.0.5...v3.1.0) (2025-08-12)

### Features

- update ts-type-forge ([#114](https://github.com/noshiro-pf/ts-data-forge/issues/114)) ([f208202](https://github.com/noshiro-pf/ts-data-forge/commit/f20820233b12ef2a02762b56e457694664ec7ec1))

## [3.0.5](https://github.com/noshiro-pf/ts-data-forge/compare/v3.0.4...v3.0.5) (2025-07-30)

### Bug Fixes

- fix entry point of package ([#102](https://github.com/noshiro-pf/ts-data-forge/issues/102)) ([d57908e](https://github.com/noshiro-pf/ts-data-forge/commit/d57908e4be893a0c7ccdfab842239fcabb622408))

## [3.0.4](https://github.com/noshiro-pf/ts-data-forge/compare/v3.0.3...v3.0.4) (2025-07-22)

### Bug Fixes

- fix build output ([#86](https://github.com/noshiro-pf/ts-data-forge/issues/86)) ([778efd8](https://github.com/noshiro-pf/ts-data-forge/commit/778efd8315a84fc36ac8358a9ad0f69c605c1997))

## [3.0.3](https://github.com/noshiro-pf/ts-data-forge/compare/v3.0.2...v3.0.3) (2025-07-19)

### Bug Fixes

- bump ts-type-forge from 2.1.0 to 2.1.1 ([#79](https://github.com/noshiro-pf/ts-data-forge/issues/79)) ([2c949fc](https://github.com/noshiro-pf/ts-data-forge/commit/2c949fc788524700bd50fd842c9709f7bce910c9))

## [3.0.2](https://github.com/noshiro-pf/ts-data-forge/compare/v3.0.1...v3.0.2) (2025-07-15)

### Bug Fixes

- fix genIndex settings ([#78](https://github.com/noshiro-pf/ts-data-forge/issues/78)) ([c58d370](https://github.com/noshiro-pf/ts-data-forge/commit/c58d3709d5ab36da6cfbf6ff6dfd5bb2d75cb7a1))

## [3.0.1](https://github.com/noshiro-pf/ts-data-forge/compare/v3.0.0...v3.0.1) (2025-07-15)

### Bug Fixes

- fix entry point ([#77](https://github.com/noshiro-pf/ts-data-forge/issues/77)) ([9cf49b9](https://github.com/noshiro-pf/ts-data-forge/commit/9cf49b9cf86c537d7abd107cf179d8d0f96929e9))

## [3.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v2.1.3...v3.0.0) (2025-07-15)

### Bug Fixes

- **breaking:** change unknownToString to return string instead of Result<string, Error> ([#76](https://github.com/noshiro-pf/ts-data-forge/issues/76)) ([466497f](https://github.com/noshiro-pf/ts-data-forge/commit/466497f9edf4f38d7267ea4a462467d90fedb8d7))

## [2.1.3](https://github.com/noshiro-pf/ts-data-forge/compare/v2.1.2...v2.1.3) (2025-07-15)

### Bug Fixes

- fix circular imports ([#75](https://github.com/noshiro-pf/ts-data-forge/issues/75)) ([d179eca](https://github.com/noshiro-pf/ts-data-forge/commit/d179eca10d6903f292c857f0671ff66a657d8a0d))

## [2.1.2](https://github.com/noshiro-pf/ts-data-forge/compare/v2.1.1...v2.1.2) (2025-07-15)

### Bug Fixes

- add eslint rules and fix errors ([#73](https://github.com/noshiro-pf/ts-data-forge/issues/73)) ([4c87ae0](https://github.com/noshiro-pf/ts-data-forge/commit/4c87ae0e1f67416da7eefb7019724fc145471ea2))

## [2.1.1](https://github.com/noshiro-pf/ts-data-forge/compare/v2.1.0...v2.1.1) (2025-07-15)

### Bug Fixes

- fix package.json ([#74](https://github.com/noshiro-pf/ts-data-forge/issues/74)) ([dfb261d](https://github.com/noshiro-pf/ts-data-forge/commit/dfb261dafa35449000b5af2192dbed1231044e55))

## [2.1.0](https://github.com/noshiro-pf/ts-data-forge/compare/v2.0.3...v2.1.0) (2025-07-15)

### Features

- add overload to range iterator utility ([#72](https://github.com/noshiro-pf/ts-data-forge/issues/72)) ([ebd25cf](https://github.com/noshiro-pf/ts-data-forge/commit/ebd25cf4ad097c93b90de2b9e35af35a32b1b3de))

## [2.0.3](https://github.com/noshiro-pf/ts-data-forge/compare/v2.0.2...v2.0.3) (2025-07-15)

### Bug Fixes

- add entry-point.mts ([#71](https://github.com/noshiro-pf/ts-data-forge/issues/71)) ([1ec8e53](https://github.com/noshiro-pf/ts-data-forge/commit/1ec8e53ffa1a42fe84f550628a5ac157fc2b50b6))

## [2.0.2](https://github.com/noshiro-pf/ts-data-forge/compare/v2.0.1...v2.0.2) (2025-07-09)

### Bug Fixes

- use ReadonlyRecord in the return type of Obj.fromEntries ([#64](https://github.com/noshiro-pf/ts-data-forge/issues/64)) ([2760559](https://github.com/noshiro-pf/ts-data-forge/commit/276055949ca19f554265b452c6c5057dd16897d4))

## [2.0.1](https://github.com/noshiro-pf/ts-data-forge/compare/v2.0.0...v2.0.1) (2025-07-09)

### Bug Fixes

- fix type annotation of pipe ([#63](https://github.com/noshiro-pf/ts-data-forge/issues/63)) ([1babcff](https://github.com/noshiro-pf/ts-data-forge/commit/1babcffc5820aab5df8523fb29306b9702038978))

## [2.0.0](https://github.com/noshiro-pf/ts-data-forge/compare/v1.5.2...v2.0.0) (2025-07-07)

### Features

- improve typing of Arr functions ([#61](https://github.com/noshiro-pf/ts-data-forge/issues/61)) ([3828c77](https://github.com/noshiro-pf/ts-data-forge/commit/3828c77e169a89e3908ffcbacfc01ce85f6f63d3))

### BREAKING CHANGES

- Tpl is removed and merged into Arr.

- The following functions have been added to `Arr`:
    - `set`
    - `findLast`
    - `findLastIndex`
    - `every`
    - `some`
    - `map`
    - `filter`
    - `flat`
    - `flatMap`
    - `toReversed`
    - `toSorted`
    - Iterators
        - `entries`
        - `values`
        - `indices`
        - `keys` (an alias for `indices`)

## [1.5.2](https://github.com/noshiro-pf/ts-data-forge/compare/v1.5.1...v1.5.2) (2025-07-05)

### Bug Fixes

- use named function style to implement function overloading ([#59](https://github.com/noshiro-pf/ts-data-forge/issues/59)) ([5df1a35](https://github.com/noshiro-pf/ts-data-forge/commit/5df1a35ecf3caf452eb9ee14cbd6ae4d843127a1))

## [1.5.1](https://github.com/noshiro-pf/ts-data-forge/compare/v1.5.0...v1.5.1) (2025-07-04)

### Bug Fixes

- reduce JSDoc examples ([#48](https://github.com/noshiro-pf/ts-data-forge/issues/48)) ([9a8b301](https://github.com/noshiro-pf/ts-data-forge/commit/9a8b3017525ee75760eb9f0e86b488688451eb57))

## [1.5.0](https://github.com/noshiro-pf/ts-data-forge/compare/v1.4.0...v1.5.0) (2025-07-04)

### Features

- use NonZeroNumber in divInt divisor ([#47](https://github.com/noshiro-pf/ts-data-forge/issues/47)) ([b1fc2db](https://github.com/noshiro-pf/ts-data-forge/commit/b1fc2db061b911d6ec94565c2af59a66a327a9ef))

## [1.4.0](https://github.com/noshiro-pf/ts-data-forge/compare/v1.3.0...v1.4.0) (2025-07-04)

### Features

- add Arr.generate ([#46](https://github.com/noshiro-pf/ts-data-forge/issues/46)) ([49b5db0](https://github.com/noshiro-pf/ts-data-forge/commit/49b5db0d22d5b295293021a3373f98fd4b4cee6f))

## [1.3.0](https://github.com/noshiro-pf/ts-data-forge/compare/v1.2.0...v1.3.0) (2025-07-04)

### Features

- add createPromise function ([#44](https://github.com/noshiro-pf/ts-data-forge/issues/44)) ([ff5bf16](https://github.com/noshiro-pf/ts-data-forge/commit/ff5bf167dbf2eba36c7bd6261b039bca5a5f4ce3))

## [1.2.0](https://github.com/noshiro-pf/ts-data-forge/compare/v1.1.0...v1.2.0) (2025-06-25)

### Features

- make range argument optional for branded numeric random function ([#33](https://github.com/noshiro-pf/ts-data-forge/issues/33)) ([7d6ce59](https://github.com/noshiro-pf/ts-data-forge/commit/7d6ce596a062916ba4ddd65d299ea2299b264dda))

## [1.1.0](https://github.com/noshiro-pf/ts-data-forge/compare/v1.0.2...v1.1.0) (2025-06-23)

### Features

- use string literal for object tag ([#27](https://github.com/noshiro-pf/ts-data-forge/issues/27)) ([8c6f0a6](https://github.com/noshiro-pf/ts-data-forge/commit/8c6f0a6772b5cf185f8d09633039683f2789bf06))

## [1.0.2](https://github.com/noshiro-pf/ts-data-forge/compare/v1.0.1...v1.0.2) (2025-06-22)

### Bug Fixes

- bump ts-type-forge from 2.0.2 to 2.0.3 ([#18](https://github.com/noshiro-pf/ts-data-forge/issues/18)) ([e494268](https://github.com/noshiro-pf/ts-data-forge/commit/e494268cf6bb4b1c82595afbb61bcd33bb5f132b))

### Reverts

- Revert "chore: bump @rollup/plugin-typescript from 12.1.2 to 12.1.3 ([#16](https://github.com/noshiro-pf/ts-data-forge/issues/16))" ([#23](https://github.com/noshiro-pf/ts-data-forge/issues/23)) ([ca05578](https://github.com/noshiro-pf/ts-data-forge/commit/ca055785cd9be069b6e03135dd689caae621f63a))

## [1.0.1](https://github.com/noshiro-pf/ts-data-forge/compare/v1.0.0...v1.0.1) (2025-06-22)

### Bug Fixes

- fix devDependencies ([#12](https://github.com/noshiro-pf/ts-data-forge/issues/12)) ([cc14518](https://github.com/noshiro-pf/ts-data-forge/commit/cc1451840317becbdfd11bb14c457383a1bbe3f9))
- fix release workflow ([#11](https://github.com/noshiro-pf/ts-data-forge/issues/11)) ([33fc277](https://github.com/noshiro-pf/ts-data-forge/commit/33fc277707b35cdf488386448c3060f68f8a2726))

## 1.0.0 (2025-06-15)

### Features

- initialize ts-data-forge source ([#1](https://github.com/noshiro-pf/ts-data-forge/issues/1)) ([4764a8d](https://github.com/noshiro-pf/ts-data-forge/commit/4764a8d52cd8b3cff68d4e95a493ce04fcf3ac26))
