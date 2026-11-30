import type { ReadonlyRecord, UnknownRecord } from 'ts-type-forge';
import type { ExactBase, IsExact } from '../exact/index.mjs';

/**
 * Checks if an {@link Exact} object has a specific key as its own property, and
 * narrows its type both ways.
 *
 * An exact value has no own property its type does not declare, and each
 * property its type declares as required is own. So where this returns `true`,
 * only the members of the union that declare `key` are left (an optional `key`
 * made required), and where it returns `false`, only those that do not require
 * it, which is how `in` narrows a union, made sound by the brand.
 *
 * It narrows for one literal key that is not a number or a numeric string
 * (`'0'` and `0` name the same property, which a type spells one way only), and
 * not a key of `Object.prototype` that a member declares (`toString`,
 * `constructor`, …): any other call on an exact value narrows nothing, by the
 * last overload.
 *
 * @example
 *
 * ```ts
 * type Circle = Readonly<{ radius: number }>;
 *
 * type Square = Readonly<{ side: number }>;
 *
 * const shapes: readonly (Exact<Circle> | Exact<Square>)[] = [
 *   pickExact({ radius: 1 } as const, ['radius']),
 *   pickExact({ side: 2 } as const, ['side']),
 * ] as const;
 *
 * const areas = shapes.map((shape) =>
 *   hasKey(shape, 'radius')
 *     ? // `shape` is `Exact<Circle>` here,
 *       Math.PI * shape.radius ** 2
 *     : // and `Exact<Square>` here.
 *       shape.side ** 2,
 * );
 *
 * assert.deepStrictEqual(areas, [Math.PI, 4]);
 * ```
 *
 * @template R - The exact type of the input object.
 * @template K - The key to check for.
 * @param obj - The object to check for the presence of the key
 * @param key - The key to check for in the object
 * @returns `true` if the object has the specified key as its own property,
 *   `false` otherwise.
 * @see {@link pickExact} - Builds an exact value.
 */
export function hasKey<const R extends ExactBase, const K extends PropertyKey>(
  obj: R,
  key: K & HasKeyExactNarrowableKey<R, K>,
): obj is HasKeyExactReturnType<R, K>;

/**
 * Type guard function that checks if an object has a specific key as its own
 * property.
 *
 * This function uses `Object.hasOwn()` to check if the given object has the
 * specified key as its own property (not inherited). It acts as a type guard
 * that narrows the type of the object to guarantee the key exists, enabling
 * type-safe property access.
 *
 * **Type Narrowing Behavior:**
 *
 * - Where the guard returns `true`, the object type gains the checked key, typed
 *   as the object type declares it, or `unknown`.
 * - Where it returns `false`, the object type is left as it is. `false` says only
 *   that there is no *own* property `key`; a type does not tell an own property
 *   from an inherited one, and a value may have properties its type does not
 *   name, so no member of a union can be ruled out.
 * - It narrows only for one literal key that no member of the object type
 *   declares as required. For a required key, a union of keys, a key typed
 *   `string`, or a union of shapes told apart by a key, it narrows nothing either
 *   way: tell such a union apart with a discriminant property. Failing one, a
 *   type guard written for the union, such as
 *   `(r: A | B): r is B => hasKey(r, 'b')`, is its author's claim that no `A`
 *   holds an own `b`.
 *
 * **Own properties only:** a property inherited from the prototype chain is not
 * seen, and that includes an accessor declared in a class (`get partial() {…}`),
 * which lives on the class's prototype rather than on its instances. Read such
 * a property through the prototype chain instead, with `Reflect.get(obj, key)`.
 *
 * @example
 *
 * ```ts
 * const maybeUser: Readonly<{ id?: number; name?: string }> = {
 *   id: 42,
 * } as const;
 *
 * if (hasKey(maybeUser, 'id')) {
 *   // `maybeUser` is now known to have an `id` property.
 *   assert.isTrue(maybeUser.id === 42);
 * } else {
 *   assert.fail();
 * }
 * ```
 *
 * @template R - The type of the input object, must extend UnknownRecord
 * @template K - The type of the key to check for, must extend PropertyKey
 *   (string | number | symbol)
 * @param obj - The object to check for the presence of the key
 * @param key - The key to check for in the object
 * @returns `true` if the object has the specified key as its own property,
 *   `false` otherwise. When `true`, TypeScript narrows the object type to
 *   guarantee the key exists, as described above.
 * @see {@link keyIsIn} - Similar function that narrows the key type instead of the object type
 */
export function hasKey<
  const R extends UnknownRecord,
  const K extends PropertyKey,
>(obj: R, key: K & HasKeyNarrowableKey<R, K>): obj is HasKeyReturnType<R, K>;

/**
 * Checks if an object has a specific key as its own property, without
 * narrowing: the overload for any call the one above does not take, which is a
 * key that is not one literal (`string`, `number`, `symbol`, a template literal
 * pattern or a union of keys), a key some member of the object's type declares
 * as required, and an object of a generic type; and, on an {@link Exact} value
 * or a union with one, any call the first overload does not take.
 *
 * @param obj - The object to check for the presence of the key
 * @param key - The key to check for in the object
 * @returns `true` if the object has the specified key as its own property,
 *   `false` otherwise.
 * @see {@link keyIsIn} - Narrows a key typed `string` instead, before `obj[key]`
 */
export function hasKey(
  obj: ExactBase | UnknownRecord,
  key: PropertyKey,
): boolean;

export function hasKey(
  obj: ExactBase | UnknownRecord,
  key: PropertyKey,
): boolean {
  return Object.hasOwn(obj, key);
}

/**
 * What {@link hasKey} narrows an `obj` of type `R` to where it returns `true`:
 * each member of `R` with the property `K` added, typed as that member declares
 * it, or `unknown` where it declares no such property.
 */
export type HasKeyReturnType<
  R extends UnknownRecord,
  K extends PropertyKey,
> = R extends unknown // union distribution
  ? R & Readonly<{ [P in K]: P extends keyof R ? R[P] : unknown }>
  : never;

/**
 * What {@link hasKey} narrows an {@link Exact} `obj` of type `R` to where it
 * returns `true`: each member of `R` that declares `K`, with an optional `K`
 * made required (its value keeps `undefined` where the type allows it).
 *
 * A member that requires `K` is left as it is, so that TypeScript removes it
 * where `hasKey` returns `false`; every other member is not in the narrowed
 * type as it is, and stays there.
 */
export type HasKeyExactReturnType<
  R extends ExactBase,
  K extends PropertyKey,
> = R extends unknown // union distribution
  ? K extends keyof R
    ? K extends RequiredKeys<R>
      ? R
      : R & Readonly<{ [P in K]: R[P] }>
    : never // An exact value has no own property its type does not declare.
  : never;

/**
 * `K` where {@link hasKey} may narrow an {@link Exact} `obj` of type `R` both
 * ways, and `never` otherwise, which leaves the call to the other overloads.
 *
 * Every member of `R` must be exact, and `K` one literal key that is not a
 * numeric string: a type spells a numeric key as either `0` or `'0'`, so a
 * check of `K extends keyof R` would miss the other spelling. A key of
 * `Object.prototype` that a member declares is left out too: TypeScript 5.0–5.3
 * read such a property of `T & ExactMarker<…>` as required even where `T`
 * declares it optional (the marker's apparent type has it), which would remove
 * that member where `hasKey` returns `false`.
 *
 * @internal A step of {@link hasKey}'s signature; a consumer spells `hasKey`.
 */
type HasKeyExactNarrowableKey<R, K extends PropertyKey> =
  IsExact<R> extends true
    ? IsOneKey<K> extends true
      ? Partial<ReadonlyRecord<K, unknown>> extends ReadonlyRecord<K, unknown>
        ? never // `string`, `number`, `symbol`, a template literal pattern
        : K extends number | `${number}`
          ? never
          : K extends ObjectPrototypeKey
            ? true extends (
                R extends unknown ? (K extends keyof R ? true : false) : never
              )
              ? never
              : K
            : K
      : never
    : never;

/**
 * The members TypeScript's `Object` interface gives every object type through
 * its apparent type, `constructor` included (the standard library declares it,
 * a strict one may not).
 *
 * @internal A step of {@link HasKeyExactNarrowableKey}.
 */
type ObjectPrototypeKey =
  | 'constructor'
  | 'hasOwnProperty'
  | 'isPrototypeOf'
  | 'propertyIsEnumerable'
  | 'toLocaleString'
  | 'toString'
  | 'valueOf';

/**
 * The literal keys `R` declares as required.
 *
 * Neither `R extends { [P in K]: unknown }` nor `{} extends Pick<R, K>` will do:
 * through its apparent type every object type, `{}` included, has the members
 * of `Object.prototype`. A declared property compared with itself made required
 * reads only its modifier. An index signature's key is not required.
 *
 * @internal A step of {@link HasKeyExactReturnType}.
 */
type RequiredKeys<R> = {
  [P in keyof R]-?: Partial<ReadonlyRecord<P, unknown>> extends ReadonlyRecord<
    P,
    unknown
  >
    ? never // `string`, `number`, `symbol`, a template literal pattern
    : Pick<R, P> extends Required<Pick<R, P>>
      ? P
      : never;
}[keyof R];

/**
 * `K` where {@link hasKey} may narrow an `obj` of type `R`, and `never`
 * otherwise, which leaves the call to the overload that returns `boolean`.
 *
 * A type predicate narrows both ways, but `hasKey` returning `false` says only
 * that `obj` has no own property `key`. No member of `R` may be removed there,
 * which holds when none is assignable to the narrowed type: `K` must be one
 * literal key that no member of `R` declares as required.
 *
 * @internal A step of {@link hasKey}'s signature; a consumer spells `hasKey`.
 */
type HasKeyNarrowableKey<R, K extends PropertyKey> =
  IsOneKey<K> extends true
    ? // A property is optional in the first and required in the second only
      // where `K` is a literal. Where `K` is `string`, `number`, `symbol`, a
      // template literal pattern or `never`, both are the same index signature,
      // or no property at all.
      Partial<ReadonlyRecord<K, unknown>> extends ReadonlyRecord<K, unknown>
      ? never
      : // `& UnknownRecord` keeps it from being compared with a member of `R` that
        // spells the same alias, `ReadonlyRecord<string, …>`, by the alias's
        // type arguments, which would take the index signature for `K`.
        true extends (
            R extends ReadonlyRecord<K, unknown> & UnknownRecord ? true : false
          )
        ? never
        : K
    : never;

/**
 * `true` when `K` is not a union.
 *
 * @internal A step of {@link HasKeyNarrowableKey}.
 */
type IsOneKey<
  K extends PropertyKey,
  K0 extends PropertyKey = K,
> = K extends unknown ? ([K0] extends [K] ? true : false) : never;
