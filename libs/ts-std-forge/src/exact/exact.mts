/**
 * A value of type `T` with no own property `T` does not declare.
 *
 * Structural typing lets a value carry properties its type does not name, and a
 * type does not tell an own property from an inherited one (a class's getter),
 * so `Object.hasOwn(obj, key)` returning `false` says little about `obj`'s
 * type. An `Exact<T>` value promises both away:
 *
 * - every own key, enumerable or not, is a key of `T`, and
 * - every property `T` declares as required is an own data property.
 *
 * Under that promise {@link hasKey} narrows both ways: where it returns `false`
 * for a key, no member of the union that requires it is left.
 *
 * Only a function that builds the value can make the promise:
 * {@link pickExact} copies the listed keys into a new object. Anything derived
 * from an exact type is not exact until built again: object spread, `keyof` and
 * mapped types (`Readonly`, `Partial`, `Pick`, `Omit`) drop the brand, an
 * intersection (`Object.assign`'s result) has more keys than the brand records
 * ({@link IsExact} is `false` for it), and `Exact<{ a; b }>` is not assignable
 * to `Exact<{ a }>`. An `Exact<T>` is assignable to `T` itself; it is not
 * assignable to an index signature (`UnknownRecord`) until widened to `T`.
 *
 * Its own keys can still change where a reference typed otherwise mutates the
 * object it names (`Object.assign(exact, …)`), as `readonly` can be bypassed.
 *
 * The brand is declared by this module: two classes with `protected` members,
 * which TypeScript relates only to the same declaration. So two installed
 * copies of the package (one under ts-data-forge, one installed directly) have
 * brands that are not assignable to each other, whatever their symbol keys: a
 * value built with one copy's {@link pickExact} matches none of the other
 * copy's {@link hasKey} overloads.
 *
 * @template T - The type the value has exactly.
 */
export type Exact<T> = T & ExactBase & ExactMarker<keyof T>;

/**
 * `true` where every member of `T` is an {@link Exact} type of exactly its own
 * keys; `false` where none is, and `boolean` for a union of both.
 *
 * @template T - The type to check.
 */
export type IsExact<T> =
  T extends ExactMarker<infer K>
    ? [K] extends [keyof T]
      ? [keyof T] extends [K]
        ? true
        : false
      : false
    : false;

declare const exactSymbol: unique symbol;

declare const exactKeysSymbol: unique symbol;

/**
 * What every {@link Exact} type is assignable to, whatever its keys: the
 * parameter of {@link hasKey}'s overload that narrows nothing.
 *
 * Exported as a type only (`export type { ExactBase }` below): a declared class
 * exported as a value would type-check as a value import that the built
 * JavaScript does not have.
 *
 * A non-public accessor declared in a class is left out of `keyof`, of mapped
 * types and of object spread, which is what drops the brand from anything
 * derived from an exact type. It is `protected`, not `private`: declaration
 * emit drops the type of a `private` member, which would leave
 * {@link ExactMarker} without its keys in `dist/` (`check:dist` sees it).
 */
declare class ExactBase {
  protected get [exactSymbol](): true;
}

/**
 * The brand of {@link Exact}: the keys the value was built with. `(key: K) => K`
 * makes `K` invariant, so a brand with more keys is not assignable to one with
 * fewer.
 *
 * @internal A step of {@link Exact}; a consumer spells `Exact<T>`.
 */
declare class ExactMarker<K extends PropertyKey> {
  protected get [exactKeysSymbol](): (key: K) => K;
}

export type { ExactBase };
