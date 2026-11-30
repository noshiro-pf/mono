import type { Exact } from './exact.mjs';

/**
 * Builds an {@link Exact} value: a new plain object with the listed keys of
 * `obj` as its own data properties, and nothing else.
 *
 * A key `obj` has, own or inherited (a class's getter), is read with
 * `Reflect.get` and defined on the result, `__proto__` included; a key it does
 * not have, which its type may declare as optional, is left out.
 *
 * @example
 *
 * ```ts
 * type Circle = Readonly<{ kind?: 'circle'; radius: number }>;
 *
 * type Square = Readonly<{ side: number }>;
 *
 * // A value may have properties its type does not name.
 * const wide = { radius: 1, side: 2 } as const;
 *
 * const circle: Circle = wide;
 *
 * const shapes: readonly (Exact<Circle> | Exact<Square>)[] = [
 *   pickExact(circle, ['kind', 'radius']),
 *   pickExact({ side: 3 } as const, ['side']),
 * ] as const;
 *
 * const sides = shapes.map((shape) =>
 *   hasKey(shape, 'side') ? shape.side : undefined,
 * );
 *
 * assert.deepStrictEqual(sides, [undefined, 3]);
 * ```
 *
 * @template T - The type of the object to copy from.
 * @template K - The keys to copy.
 * @param obj - The object to copy from.
 * @param keys - The keys to copy.
 * @returns A new object with the listed keys `obj` has, typed exactly.
 */
// `object`, not `UnknownRecord`: an interface and a class instance, which have
// no index signature, are what most needs copying into an exact value.
// eslint-disable-next-line @typescript-eslint/no-restricted-types
export const pickExact = <const T extends object, const K extends keyof T>(
  obj: T,
  keys: readonly K[],
): Exact<Pick<T, K>> => {
  const mut_result: Partial<Record<K, unknown>> = {};

  for (const key of keys) {
    if (Reflect.has(obj, key)) {
      // A data property, not an assignment, which would set the prototype for
      // `__proto__`.
      Object.defineProperty(mut_result, key, {
        value: Reflect.get(obj, key),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  }

  // This is where the promise `Exact` describes is made: the result's own keys
  // are those copied, each a data property.
  // eslint-disable-next-line total-functions/no-unsafe-type-assertion
  return mut_result as Exact<Pick<T, K>>;
};
