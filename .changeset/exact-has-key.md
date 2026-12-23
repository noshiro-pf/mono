---
'ts-std-forge': patch
'ts-data-forge': minor
---

Add `Exact<T>`, a type for a value with no own property `T` does not declare and
whose required properties are its own, and `pickExact(obj, keys)`, which builds
one by copying the listed keys into a new object. On an exact value `hasKey`
narrows both ways, as `in` does on a union: with
`shape: Exact<Circle> | Exact<Square>`, `hasKey(shape, 'radius')` leaves
`Exact<Circle>` where it returns `true` and `Exact<Square>` where it returns
`false`, and an optional key is made required where it returns `true`. The brand
is what makes that sound, since `false` otherwise says only that there is no own
property of that name. It narrows for one literal key that is not a number or a
numeric string, and not a key of `Object.prototype` (`toString`, …) that a
member declares; any other call narrows nothing. On a value that is not exact,
`hasKey` is unchanged.

Anything derived from an exact type is not exact: object spread, mapped types
(`Readonly`, `Partial`, `Pick`, `Omit`) and an intersection with another type
lose it, so build the value again with `pickExact`. `IsExact<T>` says whether
`T` is exact; `HasKeyExactReturnType<R, K>` is what `hasKey` narrows an exact
`R` to where it returns `true`. An `Exact<T>` is assignable to `T`, but not to
an index signature such as `UnknownRecord` until widened to `T`. ts-data-forge
re-exports all of them.

ts-std-forge is at 0.x, where a minor release is a breaking one, so this
addition is released as a patch there.
