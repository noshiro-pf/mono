/* cSpell:disable */
import type { Linter } from 'eslint';

/**
 * @description Unify non-mutating array element addition/removal patterns (`slice` / `toSpliced` / `filter` / `concat` / spread) into the corresponding ts-data-forge functions: `Arr.tail`, `Arr.skip`, `Arr.take`, `Arr.butLast`, `Arr.skipLast`, `Arr.takeLast`, `Arr.toUnshifted`, `Arr.toPushed`. A rewrite to `Arr.tail` or `Arr.butLast` is a suggestion, not a fix: the call can fail to compile with TS2590 (https://github.com/noshiro-pf/mono/issues/2994). So is one that would drop a comment. One with a literal count above 39, which does not type-check, is reported with neither a fix nor a suggestion, and an array literal under `as const` is left alone.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | fixable        | code       |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferCanonicalArraySlicing {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Normalize array-length checks to their canonical `Arr` guard: `xs.length <op> n` becomes the matching `Arr.is*` guard, and a degenerate guard becomes the named one for its family (`Arr.isFixedLengthArray(0, xs)` → `Arr.isEmpty`, `Arr.isFixedLengthTuple(0, xs)` → `Arr.isEmptyTuple`).
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferCanonicalLengthGuard {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Normalize an `Arr` length cast whose bounds are degenerate (e.g. `Arr.asMinLengthArray(1, xs)`, `Arr.asFixedLengthTuple(0, xs)`) to the cast that names that constraint directly, staying within the branded `*Array` or structural `*Tuple` family.
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferCanonicalLengthCast {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace the filter-and-map idiom `xs.flatMap((x) => (cond ? [f(x)] : []))` with a loop in `Arr.generate` from ts-data-forge.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | fixable        | code       |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferArrGenerate {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `Array.isArray` with `Arr.isArray` from ts-data-forge.
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferArrIsArray {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Report an accumulated value rebuilt from scratch for every element — `xs.map((_, i) => f(...xs.slice(0, i + 1)))`, or a `reduce` that spreads its accumulator into a new array — and point at `Arr.scan` from ts-data-forge, which does the same in one pass
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferArrScan {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `xs.reduce((a, b) => a + b, 0)` with `Arr.sum(xs)`, and `xs.reduce((acc, x) => acc + x.v, 0)` with `Arr.sumBy(xs, x => x.v)`, from ts-data-forge.
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferArrSum {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `Array.from(new Set(xs))` / `[...new Set(xs)]` with `Arr.uniq(xs)` from ts-data-forge.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | fixable        | code       |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferArrUniq {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace branded number type assertions (e.g., `as Int`) with corresponding functions (e.g., `asInt()`) from ts-data-forge.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | fixable        | code       |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferAsInt {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `typeof u === "object" && u !== null`, in either order and anywhere in an `&&` chain, with `isNonNullObject(u)` from ts-data-forge.
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferIsNonNullObject {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `for (let i = begin; i < end; ++i)` with `for (const i of range(begin, end))` from ts-data-forge.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | fixable        | code       |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferRangeForLoop {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `Object.hasOwn(obj, key)` or `key in obj` with `isRecord(obj) && hasKey(obj, key)`, and `Reflect.has(obj, key)` on a plain record with `hasKey(obj, key)`, from ts-data-forge
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | fixable        | code       |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferIsRecordAndHasKey {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `parseInt(x)` or `Number.parseInt(x, 10)` with `Result.unwrapOkOr(Num.safeParseInt(x), Number.NaN)` from ts-data-forge.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferNumSafeParseInt {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `parseFloat(x)`, `Number.parseFloat(x)`, or `Number(x)` (when x is a string) with `Result.unwrapOkOr(Num.safeParseFloat(x), Number.NaN)` from ts-data-forge.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferNumSafeParseFloat {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description In a file that imports from a subpath of `ts-data-forge`, disallow importing `Arr` or `Num` from `ts-data-forge` itself, which makes esbuild keep the whole of it.
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace NoMixedSubpathImport {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Remove a side-effect-only `import 'ts-data-forge';`, which binds no name and, the package being `sideEffects: false`, does nothing.
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace NoSideEffectImport {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Detect ts-data-forge type guard calls that perform no narrowing (the argument type already satisfies, or can never satisfy, the guard).
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace NoUnnecessaryTypeGuard {
  /**
   * ### schema
   *
   * ```json
   * [
   *   {
   *     "type": "object",
   *     "properties": {
   *       "ignore": {
   *         "type": "array",
   *         "items": {
   *           "type": "string"
   *         },
   *         "description": "Names of ts-data-forge guard functions to skip checking."
   *       }
   *     },
   *     "additionalProperties": false
   *   }
   * ]
   * ```
   */
  export type Options = Readonly<{
    /**
     * Names of ts-data-forge guard functions to skip checking.
     */
    ignore?: readonly string[];
  }>;

  export type RuleEntry =
    'off' | Linter.Severity | readonly [Linter.StringSeverity, Options];
}

/**
 * @description Prefer a direct `=== null` / `!== undefined` comparison over calling `isNull`, `isNotNull`, `isUndefined`, or `isNotUndefined` with an explicit argument (those guards are intended for point-free use such as `xs.filter(isNotUndefined)`).
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferComparisonOverNullishGuard {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace an `Object.fromEntries(Object.entries(record).map/filter/flatMap(...))` round trip with `Obj.map` / `Obj.filter` / `Obj.filterMap` from ts-data-forge.
 *
 *  ```md
 *  | key        | value      |
 *  | :--------- | :--------- |
 *  | type       | suggestion |
 *  | deprecated | false      |
 *  | fixable    | code       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferObjOverEntriesRoundTrip {
  export type RuleEntry = Linter.StringSeverity;
}

/**
 * @description Replace `pipe(x).map(mapNullable(fn))` with `pipe(x).mapNullable(fn)`.
 *
 *  ```md
 *  | key            | value      |
 *  | :------------- | :--------- |
 *  | type           | suggestion |
 *  | deprecated     | false      |
 *  | fixable        | code       |
 *  | hasSuggestions | true       |
 *  ```
 *
 * @internal Reached by indexing the rules record by the rule's name.
 */
namespace PreferPipeMapNullable {
  export type RuleEntry = Linter.StringSeverity;
}

export type EslintTsDataForgeRules = Readonly<{
  'ts-data-forge/prefer-canonical-array-slicing': PreferCanonicalArraySlicing.RuleEntry;
  'ts-data-forge/prefer-canonical-length-guard': PreferCanonicalLengthGuard.RuleEntry;
  'ts-data-forge/prefer-canonical-length-cast': PreferCanonicalLengthCast.RuleEntry;
  'ts-data-forge/prefer-arr-generate': PreferArrGenerate.RuleEntry;
  'ts-data-forge/prefer-arr-is-array': PreferArrIsArray.RuleEntry;
  'ts-data-forge/prefer-arr-scan': PreferArrScan.RuleEntry;
  'ts-data-forge/prefer-arr-sum': PreferArrSum.RuleEntry;
  'ts-data-forge/prefer-arr-uniq': PreferArrUniq.RuleEntry;
  'ts-data-forge/prefer-as-int': PreferAsInt.RuleEntry;
  'ts-data-forge/prefer-is-non-null-object': PreferIsNonNullObject.RuleEntry;
  'ts-data-forge/prefer-range-for-loop': PreferRangeForLoop.RuleEntry;
  'ts-data-forge/prefer-is-record-and-has-key': PreferIsRecordAndHasKey.RuleEntry;
  'ts-data-forge/prefer-num-safe-parse-int': PreferNumSafeParseInt.RuleEntry;
  'ts-data-forge/prefer-num-safe-parse-float': PreferNumSafeParseFloat.RuleEntry;
  'ts-data-forge/no-mixed-subpath-import': NoMixedSubpathImport.RuleEntry;
  'ts-data-forge/no-side-effect-import': NoSideEffectImport.RuleEntry;
  'ts-data-forge/no-unnecessary-type-guard': NoUnnecessaryTypeGuard.RuleEntry;
  'ts-data-forge/prefer-comparison-over-nullish-guard': PreferComparisonOverNullishGuard.RuleEntry;
  'ts-data-forge/prefer-obj-over-entries-round-trip': PreferObjOverEntriesRoundTrip.RuleEntry;
  'ts-data-forge/prefer-pipe-map-nullable': PreferPipeMapNullable.RuleEntry;
}>;

export type EslintTsDataForgeRulesOption = Readonly<{
  'ts-data-forge/no-unnecessary-type-guard': NoUnnecessaryTypeGuard.Options;
}>;
