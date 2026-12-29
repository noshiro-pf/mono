# @sumi-lang/checker

## 0.0.17

### Patch Changes

- Updated dependencies [709cf89]
    - ts-data-forge@15.1.2

## 0.0.16

### Patch Changes

- Updated dependencies [eb9be0c]
    - ts-data-forge@15.1.1

## 0.0.15

### Patch Changes

- Updated dependencies [0f38111]
    - ts-data-forge@15.1.0

## 0.0.14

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

## 0.0.13

### Patch Changes

- Updated dependencies [e9340d0]
- Updated dependencies [a6d03ea]
- Updated dependencies [e7b459f]
- Updated dependencies [d5640ce]
    - ts-data-forge@15.0.0

## 0.0.12

### Patch Changes

- Updated dependencies [931ba22]
    - ts-data-forge@14.13.0

## 0.0.11

### Patch Changes

- Updated dependencies [7b52a2d]
    - ts-data-forge@14.12.1

## 0.0.10

### Patch Changes

- Updated dependencies [39ac703]
    - ts-data-forge@14.12.0

## 0.0.9

### Patch Changes

- Updated dependencies [36ffebb]
- Updated dependencies [23bfcbe]
    - ts-data-forge@14.11.1

## 0.0.8

### Patch Changes

- Updated dependencies [e9420e9]
- Updated dependencies [a48864f]
- Updated dependencies [1f78470]
- Updated dependencies [d567a6a]
    - ts-data-forge@14.11.0

## 0.0.7

### Patch Changes

- Updated dependencies [eb65772]
- Updated dependencies [5618786]
- Updated dependencies [c53c17d]
- Updated dependencies [86c41cb]
- Updated dependencies [b7a2d57]
- Updated dependencies [a5235cf]
    - ts-data-forge@14.10.2

## 0.0.6

### Patch Changes

- Updated dependencies [ad2df6c]
    - ts-data-forge@14.10.1

## 0.0.5

### Patch Changes

- Updated dependencies [7f3e173]
    - ts-data-forge@14.10.0

## 0.0.4

### Patch Changes

- Updated dependencies [079cb28]
    - ts-data-forge@14.9.0

## 0.0.3

### Patch Changes

- 6eb1699: `mutation/no-mutation-without-mut-prefix` now reports the member accesses a destructuring assignment writes to (`[a.x, b.y] = pair`, `({ k: o.v } = obj)`, nested patterns and rest elements included), and the same in a `for … of` / `for … in` header. Before, it reported only an assignment whose left side was itself an access.
- Updated dependencies [f89dc57]
    - ts-data-forge@14.8.0

## 0.0.2

### Patch Changes

- 9cfb401: Read through parentheses and `as`, `satisfies`, `!` and `<T>` in the Sumi
  rules and in two transformers.

    A type wrapper hid a pattern from these rules, or vouched for a type the value
    did not have. Each now judges the expression underneath.

    `@sumi-lang/checker`:

    - The shared `unwrap` also skips `satisfies` and `<T>`, which it already did
      for parentheses, `as` and `!`.
    - `mutation/no-mutation-without-mut-prefix`: `(o.a satisfies number) = 2`,
      `(<number>o.a) = 3` and a `for … of` over such a target are reported. So are
      mutators called through a wrapped callee, as in `(xs.push)(1)` and
      `(xs.push satisfies F)(1)`. A method on a cast receiver, as in
      `(xs as { push: … }).push(1)`, is resolved on the type of the value rather
      than of the cast. `(mut_xs satisfies number[]).push(1)`,
      `([3, 1, 2] satisfies number[]).sort()` and
      `Object.assign({} satisfies object, x)` are no longer reported.
    - `mutation/no-tuple-mutating-method`: `(t.push)(3)` and
      `(t.push satisfies F)(3)` are reported, and so are `(t as X[]).push(3)` and
      `(<X[]>t).reverse()`, which still grow or reorder the tuple. An array cast
      to a tuple, as in `(xs as [number, number]).push(3)`, is no longer reported.
    - `boolean/strict-logical-assignment-operands`: an operand is judged by the
      type of its value. `mut_f! ||= true` and `mut_ok &&= n as unknown as boolean`
      are reported.

    `@sumi-lang/oxlint-config`:

    - `banned-syntax/no-constructor-call`: `(Number satisfies NumberConstructor)('1')`,
      `(Boolean as BooleanConstructor)(1)`, `(<StringConstructor>String)(42)` and
      `Boolean!(1)` are reported. A local binding of the same name is still left
      alone.
    - `banned-syntax/no-new-array`: `new (Array satisfies ArrayConstructor)(3)` and
      `new (Array as ArrayConstructor)(3)` are reported.
    - `modules/no-internal-module-import`: a dynamic import's specifier is judged
      under `satisfies` or `as`, and when it is a template literal with no
      substitutions.

    `@sumi-lang/conformance`: fixtures for each of the above.

    `ts-codemod-lib`:

    - `enable-no-unchecked-indexed-access` judged the position of an access
      without looking past the parentheses around it, and put `!` inside them
      where the position already tests for `undefined` or cannot take it:
      `(xs[0]) === undefined`, `(xs[0]) ?? 0`, `(xs[0])?.toFixed()`,
      `if ((xs[0]))`, `typeof (xs[0])`, `(xs[0])!`, `(xs[0]) as number`,
      `(mut_ys[0]) += 1` and `delete (rec['a'])`. It now leaves these alone. An
      access under `satisfies` still gets its `!` (`xs[0]! satisfies number`),
      which is what makes it compile under the option.
    - `append-as-const` removes a redundant `as const` from an argument for a
      `const` type parameter when the argument is parenthesized, as in
      `f(([1] as const))`.

- ts-data-forge@14.7.1

## 0.0.1

### Patch Changes

- Updated dependencies [6e23aed]
    - ts-data-forge@14.7.1
