// Assertions about the branded flavor of the generated lib (`libs-branded/`).
//
// Every harness's `tsconfig.lib-files-check.branded.json` names this file next
// to `output/lib-files-branded`, so it is checked by all twelve TypeScript
// minors against the branded declarations alone. The plain flavor types these
// calls `number`, and makes the results of `Object.fromEntries` mutable, which
// is why the assertions live apart from `lib-check-entry.ts`. One that holds
// only from TypeScript 5.6 or 5.8 on goes in
// `lib-check-entry.branded.since-5.6.ts` or `….since-5.8.ts`.

import type {
  BigInt64,
  FiniteNumber,
  Int,
  Int16,
  Int32,
  NaNType,
  NegativeFiniteNumber,
  NegativeInt32,
  NegativeInt,
  NegativeSafeInt,
  NonNegativeFiniteNumber,
  NonNegativeInt,
  NonPositiveFiniteNumber,
  NonPositiveInt,
  NonZeroNumber,
  PositiveFiniteNumber,
  PositiveInt,
  PositiveSafeInt,
  PositiveUint16,
  PositiveUint32,
  SafeInt,
  SafeUint,
  TypeEq,
  Uint16,
  Uint32,
  UnknownRecord,
} from 'ts-type-forge';

/**
 * #2919 — `Math.floor` / `ceil` / `round` / `abs` intersected the result with
 * every brand of the argument, including those the operation does not keep:
 * `Math.floor(0.5)` is `0`, yet a `PositiveFiniteNumber` floored to a type
 * assignable to `NonZeroNumber`; `Math.abs(-32768)` is `32768`, yet an `Int16`
 * stayed an `Int16`. Each result is now built from what the operation
 * preserves. The arrays below assert exact type equality; the
 * `@ts-expect-error` lines are the two cases of the issue, as assignments.
 */
declare const positive: PositiveFiniteNumber;

declare const nonNegative: NonNegativeFiniteNumber;

declare const negative: NegativeFiniteNumber;

declare const nonPositive: NonPositiveFiniteNumber;

declare const finite: FiniteNumber;

declare const int: Int;

declare const int16: Int16;

declare const negativeInt: NegativeInt;

declare const safeInt: SafeInt;

declare const negativeSafeInt: NegativeSafeInt;

declare const uint16: Uint16;

declare const positiveUint16: PositiveUint16;

declare const uint32: Uint32;

declare const positiveOrNegative: PositiveFiniteNumber | NegativeFiniteNumber;

declare const uint16OrInt16: Uint16 | Int16;

declare const int32: Int32;

declare const negativeInt32: NegativeInt32;

// An integer comes back unchanged, brands and all.
const floorOfInt16 = Math.floor(int16);

const ceilOfNegativeInt = Math.ceil(negativeInt);

const roundOfSafeInt = Math.round(safeInt);

// Otherwise the sign bounds survive, and `'!=0'` survives only where rounding
// moves away from zero: `floor` of a negative number, `ceil` of a positive one.
const floorOfPositive = Math.floor(positive);

const ceilOfPositive = Math.ceil(positive);

const roundOfPositive = Math.round(positive);

const floorOfNonNegative = Math.floor(nonNegative);

const ceilOfNonNegative = Math.ceil(nonNegative);

const roundOfNonNegative = Math.round(nonNegative);

const floorOfNegative = Math.floor(negative);

const ceilOfNegative = Math.ceil(negative);

const roundOfNegative = Math.round(negative);

const floorOfNonPositive = Math.floor(nonPositive);

const ceilOfNonPositive = Math.ceil(nonPositive);

const roundOfNonPositive = Math.round(nonPositive);

// A union argument is mapped member by member.
const floorOfPositiveOrNegative = Math.floor(positiveOrNegative);

const roundOfFinite = Math.round(finite);

// A generic caller gets its own type parameter back.
export const floorOfGeneric = <T extends Int>(x: T): T => Math.floor(x);

// #3516 — `trunc` moves toward zero, so it keeps a sign bound and never
// `'!=0'`: `Math.trunc(0.5)` is `0`, as is `Math.trunc(-0.5)` (`-0`).
const truncOfInt16 = Math.trunc(int16);

const truncOfPositive = Math.trunc(positive);

const truncOfNonNegative = Math.trunc(nonNegative);

const truncOfNegative = Math.trunc(negative);

const truncOfNonPositive = Math.trunc(nonPositive);

const truncOfFinite = Math.trunc(finite);

const truncOfPositiveOrNegative = Math.trunc(positiveOrNegative);

export const truncOfGeneric = <T extends Int>(x: T): T => Math.trunc(x);

export const roundingTypes = [
  true satisfies TypeEq<typeof floorOfInt16, Int16>,
  true satisfies TypeEq<typeof ceilOfNegativeInt, NegativeInt>,
  true satisfies TypeEq<typeof roundOfSafeInt, SafeInt>,
  true satisfies TypeEq<typeof floorOfPositive, NonNegativeInt>,
  true satisfies TypeEq<typeof ceilOfPositive, PositiveInt>,
  true satisfies TypeEq<typeof roundOfPositive, NonNegativeInt>,
  true satisfies TypeEq<typeof floorOfNonNegative, NonNegativeInt>,
  true satisfies TypeEq<typeof ceilOfNonNegative, NonNegativeInt>,
  true satisfies TypeEq<typeof floorOfNegative, NegativeInt>,
  true satisfies TypeEq<typeof ceilOfNegative, NonPositiveInt>,
  true satisfies TypeEq<typeof roundOfNegative, NonPositiveInt>,
  true satisfies TypeEq<typeof roundOfNonNegative, NonNegativeInt>,
  true satisfies TypeEq<typeof floorOfNonPositive, NonPositiveInt>,
  true satisfies TypeEq<typeof ceilOfNonPositive, NonPositiveInt>,
  true satisfies TypeEq<typeof roundOfNonPositive, NonPositiveInt>,
  true satisfies TypeEq<
    typeof floorOfPositiveOrNegative,
    NonNegativeInt | NegativeInt
  >,
  true satisfies TypeEq<typeof roundOfFinite, Int>,
  true satisfies TypeEq<typeof truncOfInt16, Int16>,
  true satisfies TypeEq<typeof truncOfPositive, NonNegativeInt>,
  true satisfies TypeEq<typeof truncOfNonNegative, NonNegativeInt>,
  true satisfies TypeEq<typeof truncOfNegative, NonPositiveInt>,
  true satisfies TypeEq<typeof truncOfNonPositive, NonPositiveInt>,
  true satisfies TypeEq<typeof truncOfFinite, Int>,
  true satisfies TypeEq<
    typeof truncOfPositiveOrNegative,
    NonNegativeInt | NonPositiveInt
  >,
] as const;

// @ts-expect-error `Math.trunc(0.5)` is `0`, so it is no non-zero divisor.
export const truncatedDivisor: NonZeroNumber = Math.trunc(positive);

// @ts-expect-error `Math.floor(0.5)` is `0`, so it is no non-zero divisor.
export const flooredDivisor: NonZeroNumber = Math.floor(positive);

// A non-negative argument comes back unchanged, brands and all: `abs` is the
// identity there.
const absOfUint16 = Math.abs(uint16);

const absOfPositiveUint16 = Math.abs(positiveUint16);

const absOfUint32 = Math.abs(uint32);

const absOfPositive = Math.abs(positive);

export const absOfGeneric = <T extends NonNegativeFiniteNumber>(x: T): T =>
  Math.abs(x);

// Otherwise `abs` keeps finiteness and integrality, turns a signed width into
// the unsigned one (`Math.abs(-32768)` fits 16 unsigned bits), keeps `SafeInt`
// (whose range is symmetric), and is positive exactly when the argument is
// non-zero.
const absOfNegative = Math.abs(negative);

const absOfFinite = Math.abs(finite);

const absOfNegativeInt = Math.abs(negativeInt);

const absOfInt = Math.abs(int);

const absOfSafeInt = Math.abs(safeInt);

const absOfNegativeSafeInt = Math.abs(negativeSafeInt);

const absOfInt16 = Math.abs(int16);

const absOfNonPositive = Math.abs(nonPositive);

const absOfInt32 = Math.abs(int32);

const absOfNegativeInt32 = Math.abs(negativeInt32);

// A union argument is mapped member by member: the `Uint16` keeps its type,
// and the `Int16` becomes one.
const absOfUint16OrInt16 = Math.abs(uint16OrInt16);

export const absTypes = [
  true satisfies TypeEq<typeof absOfUint16, Uint16>,
  true satisfies TypeEq<typeof absOfPositiveUint16, PositiveUint16>,
  true satisfies TypeEq<typeof absOfUint32, Uint32>,
  true satisfies TypeEq<typeof absOfPositive, PositiveFiniteNumber>,
  true satisfies TypeEq<typeof absOfNegative, PositiveFiniteNumber>,
  true satisfies TypeEq<typeof absOfFinite, NonNegativeFiniteNumber>,
  true satisfies TypeEq<typeof absOfNegativeInt, PositiveInt>,
  true satisfies TypeEq<typeof absOfInt, NonNegativeInt>,
  true satisfies TypeEq<typeof absOfSafeInt, SafeUint>,
  true satisfies TypeEq<typeof absOfNegativeSafeInt, PositiveSafeInt>,
  true satisfies TypeEq<typeof absOfInt16, Uint16>,
  true satisfies TypeEq<typeof absOfInt32, Uint32>,
  true satisfies TypeEq<typeof absOfNegativeInt32, PositiveUint32>,
  true satisfies TypeEq<typeof absOfNonPositive, NonNegativeFiniteNumber>,
  true satisfies TypeEq<typeof absOfUint16OrInt16, Uint16>,
] as const;

// @ts-expect-error `Math.abs(-32768)` is `32768`, past `Int16`'s upper bound.
export const absOfInt16AsInt16: Int16 = Math.abs(int16);

/**
 * #2877 — the cases of `lib-check-entry.object-from-entries.ts`, in this
 * flavor, whose `Object.fromEntries` results are readonly.
 */
export const fromEntriesTypes = (
  k: 'x' | 'y',
  map: ReadonlyMap<'a' | 'b', number>,
  s: string,
  indexSignatureMap: ReadonlyMap<`a-${string}` | `b-${string}`, number>,
  openStringMap: ReadonlyMap<'a' | (string & {}), number>,
  mixed: 'x' | `a-${string}`,
  mixedMap: ReadonlyMap<'x' | `a-${string}`, number>,
  branded: 'a' & { readonly __b: 1 },
  oneLiteralMap: ReadonlyMap<'a', number>,
  oneLiteralArray: readonly (readonly ['a', number])[],
): readonly true[] => {
  const distinctKeys = Object.fromEntries([
    ['x', 1],
    ['y', 3],
  ]);

  const repeatedKey = Object.fromEntries([
    ['x', 1],
    ['x', 2],
  ]);

  const unionKey = Object.fromEntries([[k, 1]]);

  const unionKeyAfterLiteral = Object.fromEntries([
    ['x', 1],
    [k, 2],
  ]);

  const literalKeyAfterUnion = Object.fromEntries([
    [k, 1],
    ['x', 2],
  ]);

  const mapWithUnionKey = Object.fromEntries(map);

  const indexSignatureKey = Object.fromEntries([[s, 1]]);

  const mapWithIndexSignatureKeys = Object.fromEntries(indexSignatureMap);

  const mapWithOpenStringKey = Object.fromEntries(openStringMap);

  const indexSignatureKeyAfterLiteral = Object.fromEntries([
    ['x', 1],
    [s, 2],
  ]);

  const numberAndStringKey = Object.fromEntries([
    ['0', 'a'],
    [0, 'b'],
  ]);

  const mixedKey = Object.fromEntries([[mixed, 1]]);

  const mapWithMixedKey = Object.fromEntries(mixedMap);

  const brandedKey = Object.fromEntries([[branded, 1]]);

  const mapWithOneLiteralKey = Object.fromEntries(oneLiteralMap);

  const arrayWithOneLiteralKey = Object.fromEntries(oneLiteralArray);

  return [
    true satisfies TypeEq<
      typeof distinctKeys,
      { readonly x: 1; readonly y: 3 }
    >,
    true satisfies TypeEq<typeof repeatedKey, { readonly x: 2 }>,
    true satisfies TypeEq<typeof unionKey, { readonly x?: 1; readonly y?: 1 }>,
    true satisfies TypeEq<
      typeof unionKeyAfterLiteral,
      { readonly x: 1 | 2; readonly y?: 2 }
    >,
    true satisfies TypeEq<
      typeof literalKeyAfterUnion,
      { readonly y?: 1; readonly x: 2 }
    >,
    true satisfies TypeEq<
      typeof mapWithUnionKey,
      { readonly a?: number; readonly b?: number }
    >,
    true satisfies TypeEq<
      typeof indexSignatureKey,
      { readonly [k: string]: 1 }
    >,
    true satisfies TypeEq<
      typeof mapWithIndexSignatureKeys,
      {
        readonly [k: `a-${string}`]: number;
        readonly [k: `b-${string}`]: number;
      }
    >,
    true satisfies TypeEq<
      (typeof mapWithOpenStringKey)['a'],
      number | undefined
    >,
    true satisfies TypeEq<(typeof indexSignatureKeyAfterLiteral)['x'], 1 | 2>,
    true satisfies TypeEq<(typeof indexSignatureKeyAfterLiteral)['y'], 2>,
    true satisfies TypeEq<typeof numberAndStringKey, { readonly '0': 'b' }>,
    true satisfies TypeEq<
      typeof mixedKey,
      { readonly x?: 1; readonly [k: `a-${string}`]: 1 }
    >,
    true satisfies TypeEq<
      typeof mapWithMixedKey,
      { readonly x?: number; readonly [k: `a-${string}`]: number }
    >,
    true satisfies TypeEq<typeof brandedKey, { readonly [k: string]: 1 }>,
    true satisfies TypeEq<typeof mapWithOneLiteralKey, { readonly a?: number }>,
    true satisfies TypeEq<
      typeof arrayWithOneLiteralKey,
      { readonly a?: number }
    >,
  ];
};

/**
 * #2921 — `String#repeat` took a bare `SafeUint`, so a literal count needed
 * `asSafeUint`. It takes `StringSizeArgNonNegative`, as `includes` does: an
 * integer literal from 0 to 39 or any `SafeUint` is accepted, a larger, negative
 * or fractional literal is not. `'a'.repeat(0)` pins the lower end, which a
 * positive-only type would lose; `'a'.repeat(40)` pins `WithSmallInt`'s bound,
 * which the changelog states, so raising it in ts-type-forge fails here. Only
 * `repeat` is asserted: it is the parameter that regressed, and covering every
 * branded parameter is a guard of its own.
 */
export const repeatCounts = (count: SafeUint): readonly string[] => [
  'a'.repeat(0),
  'a'.repeat(3),
  'a'.repeat(39),
  'a'.repeat(count),
  // @ts-expect-error a literal past 39 needs `asSafeUint`
  'a'.repeat(40),
  // @ts-expect-error a negative count throws a RangeError
  'a'.repeat(-1),
  // @ts-expect-error a fractional count is not an integer
  'a'.repeat(1.5),
];

/**
 * #4014 — the size and offset parameters of the typed-array and `DataView`
 * constructors, and `Atomics.notify`'s `count`, were bare brands, so
 * `new Uint8Array(4)` needed a cast. They take `TypedArraySizeArgNonNegative`,
 * as `new SharedArrayBuffer(8)` does: an integer literal from 0 to 39 or any
 * `SafeUint` is accepted, a larger or negative literal is not.
 * `new ArrayBuffer(8)` reaches the ES5 constructor in the versions before 5.7,
 * which have no ES2024 one. The rejected literals are asserted here on
 * `Uint8Array` alone, since every parameter takes the same alias.
 * `Float16Array`, which the versions before 5.8 do not declare, is asserted in
 * `lib-check-entry.branded.since-5.8.ts`.
 */
export const typedArraySizeArgs = (
  buffer: ArrayBuffer,
  size: SafeUint,
): readonly unknown[] => [
  new ArrayBuffer(8),
  new Uint8Array(4),
  new Float64Array(size),
  new BigInt64Array(2),
  new Uint8Array(buffer, 0, 4),
  new BigInt64Array(buffer, 0, 1),
  new DataView(buffer, 0, 8),
  Atomics.notify(new Int32Array(new SharedArrayBuffer(8)), 0, 1),
  Atomics.notify(new BigInt64Array(new SharedArrayBuffer(8)), 0, 1),
  // @ts-expect-error a literal past 39 needs `asSafeUint`
  new Uint8Array(40),
  // @ts-expect-error a negative length throws a RangeError
  new Uint8Array(-1),
  // @ts-expect-error a negative offset throws a RangeError
  new Uint8Array(buffer, -1),
];

/**
 * #4012 — `Atomics.waitAsync` kept a `number` index and value in TypeScript
 * 5.0–5.6, whose `lib.es2022.sharedmemory.d.ts` no converter was routed to;
 * from 5.7 on the same declaration is in `lib.es2024.sharedmemory.d.ts`, which
 * was. Each overload is called by name, since `Parameters` reads only the last.
 */
declare const int32Array: Int32Array;

declare const bigInt64s: BigInt64Array;

declare const plainNumber: number;

declare const index: NumberType.TypedArraySizeArgNonNegative;

declare const bigInt64: BigInt64;

declare const plainBigInt: bigint;

export const waitAsyncInt32 = Atomics.waitAsync(int32Array, index, int32);

export const waitAsyncBigInt64 = Atomics.waitAsync(bigInt64s, index, bigInt64);

// @ts-expect-error A plain `number` is no index.
export const badIndex = Atomics.waitAsync(int32Array, plainNumber, int32);

// @ts-expect-error A plain `number` is no `Int32`.
export const badValue = Atomics.waitAsync(int32Array, index, plainNumber);

// @ts-expect-error A plain `number` is no index.
export const badBigIndex = Atomics.waitAsync(bigInt64s, plainNumber, bigInt64);

// @ts-expect-error A plain `bigint` is no `BigInt64`.
export const badBigValue = Atomics.waitAsync(bigInt64s, index, plainBigInt);

/**
 * #4013 — every `Date` timestamp was typed `SafeUint`, yet the runtime returns
 * a negative number for any date before 1970: `new Date('1960-01-01')
 * .getTime()` and `Date.UTC(1960, 0)` are `-315619200000`, and
 * `new Date(-62198755200000).getUTCFullYear()` is `-1`. `Date.parse` also
 * returns `NaN` for a string it cannot read, which is its only way to report
 * one. `Date.now()` stays `SafeUint`: the present is after 1970. Like the other
 * getters, `getTime()` assumes a valid date and leaves `NaN` out.
 *
 * `RegExp.prototype[Symbol.search]` returns `-1` when nothing matches, as
 * `String.prototype.search` does.
 */
export const dateTypes = [
  true satisfies TypeEq<ReturnType<Date['getTime']>, SafeInt>,
  true satisfies TypeEq<ReturnType<Date['valueOf']>, SafeInt>,
  true satisfies TypeEq<ReturnType<typeof Date.parse>, NaNType | SafeInt>,
  // `Date.UTC` has an ES5 overload and, from TypeScript 5.2 on, an ES2017 one
  // (`monthIndex` optional) in a lib file read after `lib.es5.d.ts`. A call
  // tries the later-declared overload first and `ReturnType` reads it too, so
  // from 5.2 on no call reaches the ES5 overload and this asserts the ES2017
  // one; v5.0 and v5.1 have the ES5 overload alone, so the twelve harnesses
  // between them assert both.
  true satisfies TypeEq<ReturnType<typeof Date.UTC>, SafeInt>,
  true satisfies TypeEq<ReturnType<Date['getFullYear']>, SafeInt>,
  true satisfies TypeEq<ReturnType<Date['getUTCFullYear']>, SafeInt>,
  true satisfies TypeEq<ReturnType<typeof Date.now>, SafeUint>,
  true satisfies TypeEq<
    ReturnType<RegExp[typeof Symbol.search]>,
    NumberType.StringSearchResult
  >,
] as const;

// @ts-expect-error `new Date('1960-01-01').getTime()` is `-315619200000`.
export const timestampBefore1970: SafeUint = new Date('1960-01-01').getTime();

/**
 * #4175 — `'abc'.search(/x/)` was typed `number`. ES2015's
 * `search(searcher)`, declared after the ES5 `search(regexp)`, is tried first,
 * and it returned `number` whatever the searcher's `[Symbol.search]` returns.
 * It now returns what the searcher's does: a `RegExp`'s is
 * `StringSearchResult`, and a searcher typed `number` still gives `number`.
 */
const searchWithRegExp = 'abc'.search(/x/);

const searchWithSearcher = 'abc'.search({
  [Symbol.search]: (_: string): number => 0,
});

export const searchTypes = [
  true satisfies TypeEq<typeof searchWithRegExp, NumberType.StringSearchResult>,
  true satisfies TypeEq<typeof searchWithSearcher, number>,
] as const;

/**
 * #4015 — the cases of `lib-check-entry.ts`, in this flavor, whose
 * `Object.keys` returns a readonly array and whose `Object.hasOwn` adds a
 * readonly property.
 */
interface WithOptionalKey {
  a: number;
  b?: string;
}

class Counter {
  readonly count = 1;
}

declare const withOptionalKey: WithOptionalKey;

declare const someObject: object;

declare const xy: Readonly<{ x: 1; y: 2 }>;

declare const records: readonly Readonly<{ x: 1; y: 2 }>[];

const keysOfInterface = Object.keys(withOptionalKey);

const keysOfObject = Object.keys(someObject);

const keysOfArray = Object.keys([1, 2]);

const keysOfInstance = Object.keys(new Counter());

const keysOfMap = Object.keys(new Map<string, number>());

const keysOfRecord = Object.keys(xy);

// Point-free: the one signature is what TypeScript reads here.
const keysOfRecords = records.map(Object.keys);

export const objectKeysTypes = [
  true satisfies TypeEq<typeof keysOfInterface, readonly string[]>,
  true satisfies TypeEq<typeof keysOfObject, readonly string[]>,
  true satisfies TypeEq<typeof keysOfArray, readonly string[]>,
  true satisfies TypeEq<typeof keysOfInstance, readonly string[]>,
  true satisfies TypeEq<typeof keysOfMap, readonly string[]>,
  true satisfies TypeEq<
    typeof keysOfRecord,
    readonly ('x' | 'y' | (string & {}))[]
  >,
  true satisfies TypeEq<
    typeof keysOfRecords,
    readonly (readonly ('x' | 'y' | (string & {}))[])[]
  >,
] as const;

// In a generic function the result is an array of the condition, which
// TypeScript resolves only for a type argument; its elements are strings either
// way.
export const keysOfGeneric = <T extends UnknownRecord>(
  record: T,
): readonly string[] => Object.keys(record);

export const keysOfGenericAreUnresolved = <T extends UnknownRecord>(
  record: T,
): readonly StrictLibInternals.ToObjectKeys<T>[] => {
  // @ts-expect-error Not `ToObjectKeys<T>[]` until `T` is known.
  return Object.keys(record);
};

// @ts-expect-error A number is not an object.
export const keysOfNumber = Object.keys(1);

// @ts-expect-error A string is not an object.
export const keysOfString = Object.keys('s');

// @ts-expect-error `undefined` is not an object.
export const keysOfUndefined = Object.keys(undefined);

type WithX = { x: number };

type WithOptionalA = { a?: number };

type WithA = { a: number };

type WithB = { b: string };

export const hasOwnNarrowsWhereTrue = (
  u: unknown,
  dict: Readonly<Record<string, number>>,
  withX: WithX,
  withOptionalA: WithOptionalA,
  withOptionalAOrB: WithOptionalA | WithB,
): void => {
  if (typeof u === 'object' && u !== null && Object.hasOwn(u, 'a')) {
    true satisfies TypeEq<typeof u, object & { readonly a: unknown }>;
  }

  if (Object.hasOwn(dict, 'a')) {
    true satisfies TypeEq<typeof dict.a, number>;
  } else {
    true satisfies TypeEq<typeof dict, Readonly<Record<string, number>>>;
  }

  // A value of `WithX` may hold more properties than `WithX` names.
  if (Object.hasOwn(withX, 'y')) {
    true satisfies TypeEq<typeof withX, WithX & { readonly y: unknown }>;
  } else {
    true satisfies TypeEq<typeof withX, WithX>;
  }

  // `{}` is a `WithOptionalA`, and has no own `a`.
  if (Object.hasOwn(withOptionalA, 'a')) {
    true satisfies TypeEq<typeof withOptionalA.a, number | undefined>;
  } else {
    true satisfies TypeEq<typeof withOptionalA, WithOptionalA>;
  }

  if (Object.hasOwn(withOptionalKey, 'b')) {
    true satisfies TypeEq<typeof withOptionalKey.b, string | undefined>;
  } else {
    true satisfies TypeEq<typeof withOptionalKey, WithOptionalKey>;
  }

  if (!Object.hasOwn(withOptionalAOrB, 'a')) {
    true satisfies TypeEq<typeof withOptionalAOrB, WithOptionalA | WithB>;
  }
};

export const hasOwnNarrowsNothing = (
  withX: WithX,
  withAOrB: WithA | WithB,
  key: string,
  xOrY: 'x' | 'y',
): void => {
  // A class instance whose `x` is a getter is a `WithX`, and has no own `x`.
  if (Object.hasOwn(withX, 'x')) {
    true satisfies TypeEq<typeof withX, WithX>;
  } else {
    true satisfies TypeEq<typeof withX, WithX>;
  }

  // Tell such a union apart by a discriminant property, or with a type guard
  // written for the union.
  if (Object.hasOwn(withAOrB, 'a')) {
    true satisfies TypeEq<typeof withAOrB, WithA | WithB>;
  } else {
    true satisfies TypeEq<typeof withAOrB, WithA | WithB>;
  }

  if (Object.hasOwn(withX, key)) {
    true satisfies TypeEq<typeof withX, WithX>;
  } else {
    true satisfies TypeEq<typeof withX, WithX>;
  }

  if (Object.hasOwn(withX, xOrY)) {
    true satisfies TypeEq<typeof withX, WithX>;
  } else {
    true satisfies TypeEq<typeof withX, WithX>;
  }
};

export const hasOwnOfOtherObjects: readonly boolean[] = [
  Object.hasOwn(someObject, 'a'),
  Object.hasOwn(new Counter(), 'count'),
  Object.hasOwn([1, 2], 0),
  Object.hasOwn(new Map<string, number>(), 'size'),
];

// @ts-expect-error A number is not an object.
export const hasOwnOfNumber = Object.hasOwn(1, 'a');
