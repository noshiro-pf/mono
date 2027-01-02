---
'eslint-plugin-ts-restrictions': patch
---

`prefer-non-mutating-array-method` no longer changes the element type when it
rewrites `Array.from(xs).fill(v)` to `Array.from(xs, () => v)`.

- `Array.from<T>(xs).fill(v)` is fixed to `Array.from<T, T>(xs, () => v)`.
  Before, the fix left one type argument, which does not compile.
- Where `() => v` plainly returns the element type (`0` into a `number[]`), it
  stays a fix. Anywhere else the rewrite is now a suggestion with the element
  type as the function's return type
  (`Array.from(xs, (): string | undefined => undefined)`).
- For a copy of an `any[]` or an `unknown[]` (`Array.from(Array(3)).fill(0)`)
  the suggestion has no return type: only the author knows whether the elements
  are `number` or `0`.

It also leaves alone `fill(/a/g)`, which shares one regular expression, and
`(Array.from(xs).sort)()`, whose fix left a parenthesis behind, and reports a
rewrite that would drop a comment without a fix. The README says what the
mapping function costs, and what to write where that matters.
