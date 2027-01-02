/**
 * What `prefer-as-int` writes as a fix or a suggestion, compiled, and what it
 * reports with neither.
 *
 * The rule writes `asInt(x)` only when `x` is typed as a number at every layer
 * of its type wrappers, and reports a cast only when the type it names is
 * ts-data-forge's. It decides both without reading the cast functions'
 * declarations (the fix is usually what adds the import). This file holds that
 * to the real functions: the calls in `fixed` and `suggested` are the `output`s
 * of the rule's tests about the operand's type
 * (`src/rules/prefer-as-int.test.mts`), so `check:types` fails when a cast
 * function stops accepting something the rule rewrites, and the
 * `@ts-expect-error` lines in `notFixed` show why the rest get no rewrite,
 * failing when a cast function starts accepting one of them. `reassigned` and
 * `narrowed` show why the calls in `suggested`, which are typed narrower than
 * the cast, are not fixes; the suggestion `narrowed` takes up is the one rewrite
 * of those tests that does not compile.
 *
 * The calls are copied here by hand: nothing checks that a new `output` of the
 * rule's tests is among them, until a harness compiles every fixed output of
 * the plugin's type-aware rules (#4150). An `any` operand is left out on
 * purpose: it compiles against any parameter, so it would check nothing; the
 * rule withholds the fix because `any` says nothing of the value.
 */

import { asInt, asInt8, asSafeInt, asUint32 } from 'ts-data-forge';
import type { Int, Int8, SafeInt, Uint32 } from 'ts-type-forge';

export const fixed = (
  n: number,
  i: Int,
): readonly [Int, Int, Uint32, SafeInt, Uint32, Int8] =>
  [
    asInt(n),
    asInt(-1 as number),
    asUint32('a'.length),
    asSafeInt(i),
    asUint32(n satisfies number),
    asInt8(1),
  ] as const;

/** The operand's type is narrower than `Int` in part, and so is the call's. */
export const suggested = <N extends number>(
  union: 1 | 2 | SafeInt,
  constrained: N,
  tagged: N & Readonly<{ tag: 1 }>,
): readonly Int[] =>
  [
    asInt(1),
    asInt(-1),
    asInt(1 satisfies number),
    asInt(union),
    asInt(constrained),
    asInt(tagged),
  ] as const;

export const notFixed = <T, S extends `${number}`>(
  u: unknown,
  s: string,
  maybe: number | undefined,
  t: T,
  numeric: number | `${number}`,
  numericString: S,
): readonly Int[] =>
  [
    // @ts-expect-error `asInt` takes a number, not a numeric string
    asInt(numeric),
    // @ts-expect-error `asInt` takes a number, not a numeric string `S`
    asInt(numericString),
    // @ts-expect-error `asInt` takes a number, not any `T`
    asInt(t),
    // @ts-expect-error `asInt` takes a number, not an `unknown`
    asInt(u),
    // @ts-expect-error `asInt` takes a number, not a string
    asInt(s),
    // @ts-expect-error `asInt` takes a number, not `undefined`
    asInt(maybe),
    // @ts-expect-error the layer under the outer cast is `unknown`
    asInt(JSON.parse('1') as unknown),
  ] as const;

/**
 * `asInt(0)` would be typed `Int & 0`, and a `let` it initialized would take no
 * other `Int` later, so the rule suggests that rewrite rather than fixing it
 * (`isNarrowerThanCast`) and fixes only the reassignment, whose operand is a
 * `number`. This is the `output` of the rule's test of a cast that initializes
 * a `let`, and it compiles.
 */
export const reassigned = (): Int => {
  // The cast the rule leaves as it is, reproduced.
  // eslint-disable-next-line total-functions/no-unsafe-type-assertion
  let mut_i = 0 as Int;

  mut_i = asInt(mut_i + 1);

  return mut_i;
};

/** The same with the suggestion taken: the `let` would take no other `Int`. */
export const narrowed = (i: Int): readonly Int[] => {
  const initial = asInt(0);

  // @ts-expect-error a `let` inferred from `initial` is an `Int & 0`
  const later: typeof initial = i;

  return [initial, later] as const;
};

/** A local type of the same name, which the rule leaves alone. */
type LocalInt = number & Readonly<{ __localInt: true }>;

// @ts-expect-error `asInt` returns ts-data-forge's `Int`, not a local one
export const local: LocalInt = asInt(1);
