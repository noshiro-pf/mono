# eslint-plugin-ts-type-forge

## 0.8.30

### Patch Changes

- Updated dependencies [076cc43]
- Updated dependencies [7fccf39]
    - eslint-rule-forge@0.14.0
    - ts-type-forge@9.2.8

## 0.8.29

### Patch Changes

- Updated dependencies [8c46d7d]
- Updated dependencies [eb9be0c]
    - eslint-rule-forge@0.13.0
    - ts-data-forge@15.1.1
    - ts-type-forge@9.2.7

## 0.8.28

### Patch Changes

- Updated dependencies [f785bd5]
    - eslint-rule-forge@0.12.0
    - ts-type-forge@9.2.7

## 0.8.27

### Patch Changes

- Updated dependencies [0f38111]
    - ts-data-forge@15.1.0
    - ts-type-forge@9.2.7

## 0.8.26

### Patch Changes

- Updated dependencies [3b80d7c]
- Updated dependencies [82d252e]
- Updated dependencies [eb39008]
    - eslint-rule-forge@0.11.0
    - ts-type-forge@9.2.7

## 0.8.25

### Patch Changes

- ce64435: `prefer-canonical-length-constrained-tuple` no longer rewrites a tuple whose cycle runs through an interface, a class, a function, a variable (destructured or not, including through its initializer), an enum, a namespace member, a global, or a module declared in the file with `declare module` — reached by name, by a qualified name (`N.X`, `typeof v.x`, `globalThis.X`, `typeof this.x`), through `extends`, through a type parameter's default, with `typeof`, or through `import('m')` (as a type or an expression), `import … from 'm'`, `export … from 'm'`, `import x = require('m')` or `import X = N.Y` — since the rewrite would make the type circular. A tuple in an interface, class, function or variable declaration is now checked against the declaration it sits in as well, so some tuples there whose rewrite would have compiled (`interface Tree { kids: readonly [Tree, Tree] }`, a class method returning `readonly [Vec, Vec]`) are left as they are, as are tuples reaching any member of a declared module that names them.
- Updated dependencies [1e5abc2]
- Updated dependencies [2f758a4]
- Updated dependencies [ae57625]
- Updated dependencies [47af2c3]
- Updated dependencies [e9340d0]
- Updated dependencies [a6d03ea]
- Updated dependencies [e7b459f]
- Updated dependencies [d3a20c8]
- Updated dependencies [d5640ce]
- Updated dependencies [40645fa]
- Updated dependencies [b1aa42c]
    - eslint-rule-forge@0.10.0
    - ts-type-forge@9.2.6
    - ts-data-forge@15.0.0

## 0.8.24

### Patch Changes

- Updated dependencies [7174d10]
    - ts-type-forge@9.2.5

## 0.8.23

### Patch Changes

- 43a6f97: The exported rule types say in each rule's JSDoc table whether it offers suggestions (`hasSuggestions`), so a suggestion-only rule no longer reads as having no rewrite at all. A rule entry with options is typed `readonly [severity, options]`, with the first option kept whole rather than spread into the entry when it is an array.
- Updated dependencies [b0c7efb]
- Updated dependencies [00010f5]
- Updated dependencies [72f799b]
- Updated dependencies [931ba22]
    - eslint-rule-forge@0.9.0
    - ts-data-forge@14.13.0
    - ts-type-forge@9.2.4

## 0.8.22

### Patch Changes

- Updated dependencies [6d6c016]
- Updated dependencies [7b52a2d]
- Updated dependencies [1394a6b]
    - ts-type-forge@9.2.4
    - ts-data-forge@14.12.1

## 0.8.21

### Patch Changes

- Updated dependencies [9c5c814]
- Updated dependencies [95c464f]
- Updated dependencies [b2ce1b1]
- Updated dependencies [39ac703]
    - eslint-rule-forge@0.8.0
    - ts-data-forge@14.12.0
    - ts-type-forge@9.2.3

## 0.8.20

### Patch Changes

- Updated dependencies [23fad6b]
- Updated dependencies [36ffebb]
- Updated dependencies [23bfcbe]
    - eslint-rule-forge@0.7.0
    - ts-data-forge@14.11.1
    - ts-type-forge@9.2.3

## 0.8.19

### Patch Changes

- Updated dependencies [292016d]
    - eslint-rule-forge@0.6.0
    - ts-type-forge@9.2.2

## 0.8.18

### Patch Changes

- Updated dependencies [e9420e9]
- Updated dependencies [01dc5be]
- Updated dependencies [a48864f]
- Updated dependencies [1f78470]
- Updated dependencies [d567a6a]
    - ts-data-forge@14.11.0
    - eslint-rule-forge@0.5.1
    - ts-type-forge@9.2.2

## 0.8.17

### Patch Changes

- ae82fef: A fix that imports a type, when the file has no `import type { … }` from `ts-type-forge`, adds it as `type X` to an import from it that has a value specifier before one that has only `type` specifiers or empty braces, as the other plugins' fixes place a value (through `eslint-rule-forge`'s `addTypeImports`).
- Updated dependencies [ad2df6c]
- Updated dependencies [ae82fef]
- Updated dependencies [7001f62]
- Updated dependencies [5a9d62a]
    - ts-data-forge@14.10.1
    - eslint-rule-forge@0.5.0
    - ts-type-forge@9.2.2

## 0.8.16

### Patch Changes

- c8686da: The autofixes of `prefer-canonical-length-constrained-tuple` and `prefer-canonical-mutable-record`, and the suggestions of `prefer-readonly-or-mutable-record` and `prefer-strict-or-relaxed-utility-type` now add the type they write to the file's existing ts-type-forge import instead of a new declaration, so the fixed file passes `import-x/no-duplicates`:

    - An `import type { … }` gets `X`; otherwise an `import { … }` gets `type X` (empty braces included); otherwise a lone default import gets `, { type X }`. Only a file with none of these gets a new `import { type X } from 'ts-type-forge'`, after any directives.
    - Every fix that writes a type the file does not import adds the import itself, so a fix applied alone (an editor quick fix) no longer writes a type nothing imports; the first such fix also imports the other reports' types, as before. `eslint --fix` usually takes a second pass when a file has several reports and one needs a new import, and one more where the rewrites are nested.
    - A name another ts-type-forge export is already imported under (`import { type X as FixedLengthTuple }`) is now treated like any other binding of it: the rule stays silent instead of writing a second binding of the same name.

- ts-type-forge@9.2.2

## 0.8.15

### Patch Changes

- Updated dependencies [2d09754]
    - eslint-rule-forge@0.4.0
    - ts-type-forge@9.2.2

## 0.8.14

### Patch Changes

- df02523: Update dependencies
- df02523: Declare each rule's default options as `meta.defaultOptions` instead of the top-level `defaultOptions` that `@typescript-eslint/utils` 8.72 deprecates. ESLint 9.15 and later now merge them into `context.options` too, so a rule that is not configured sees its defaults there instead of an empty list; the defaults themselves are unchanged.
- Updated dependencies [df02523]
- Updated dependencies [df02523]
    - eslint-rule-forge@0.3.2
    - ts-type-forge@9.2.2

## 0.8.13

### Patch Changes

- ca74a91: Update dependencies
- Updated dependencies [ca74a91]
    - eslint-rule-forge@0.3.1
    - ts-type-forge@9.2.2

## 0.8.12

### Patch Changes

- Updated dependencies [7f3e173]
    - ts-data-forge@14.10.0
    - ts-type-forge@9.2.2

## 0.8.11

### Patch Changes

- Updated dependencies [384b952]
    - eslint-rule-forge@0.3.0
    - ts-type-forge@9.2.2

## 0.8.10

### Patch Changes

- Updated dependencies [079cb28]
    - ts-data-forge@14.9.0
    - ts-type-forge@9.2.2

## 0.8.9

### Patch Changes

- Updated dependencies [fba7527]
- Updated dependencies [f89dc57]
    - eslint-rule-forge@0.2.0
    - ts-data-forge@14.8.0
    - ts-type-forge@9.2.2

## 0.8.8

### Patch Changes

- 01d19b3: Take the shared rule helpers (type wrappers, parentheses, import resolution) from the new `eslint-rule-forge` package instead of a copy in this one. The rules behave as before.
- ts-type-forge@9.2.2

## 0.8.7

### Patch Changes

- d299586: Update dependencies
- ts-type-forge@9.2.2

## 0.8.6

### Patch Changes

- 2a22af0: Update dependencies
- ts-type-forge@9.2.2

## 0.8.5

### Patch Changes

- 6e76d33: Update dependencies
- ts-type-forge@9.2.2

## 0.8.4

### Patch Changes

- fe4a4d2: Update dependencies
- ts-type-forge@9.2.2

## 0.8.3

### Patch Changes

- Updated dependencies [9c21467]
    - ts-data-forge@14.7.0
    - ts-type-forge@9.2.2

## 0.8.2

### Patch Changes

- 89e14c8: Update dependencies
- ts-type-forge@9.2.2

## 0.8.1

### Patch Changes

- 30de8fa: Build with the native TypeScript compiler and drop Rollup. Each module in `dist/` is emitted by `tsc` as written, then the type tests, the in-source tests, the identity casts and the comments are removed from it. The declarations are unchanged, every module exports the same names as before, and the JavaScript is smaller: 1437 KB across these packages before, 1041 KB after.

    Two things change in the published JavaScript. `export` declarations appear inline rather than in a trailing `export { ... }` list, and the line structure is the source's rather than a bundler's, so a stack trace or a source map lands where the code was written.

    `github-settings-as-code` was already compiled by `tsc`; what it gains here is the removal pass, so its `dist/` no longer carries `expectType(...)` calls.

- Updated dependencies [30de8fa]
    - ts-data-forge@14.6.3
    - ts-type-forge@9.2.2

## 0.8.0

### Minor Changes

- 71a69a3: Add `no-side-effect-import`, which reports and deletes a side-effect-only
  `import 'ts-type-forge';`. The package ships declarations and nothing else — its
  `exports` map offers no runtime condition — so the import binds no name and
  fails to resolve once the module graph is loaded, and a side-effect import is
  the one kind TypeScript never elides. Only the bare specifier matches:
  `ts-type-forge/global`, the ambient globals, is left alone.

    The rule is part of the `recommended` preset.

### Patch Changes

- ts-type-forge@9.2.2

## 0.7.3

### Patch Changes

- e69fe64: Update dependencies
- ts-type-forge@9.2.2

## 0.7.2

### Patch Changes

- Updated dependencies [d6124a5]
    - ts-data-forge@14.6.0
    - ts-type-forge@9.2.2

## 0.7.1

### Patch Changes

- Updated dependencies [4a69cc8]
    - ts-data-forge@14.5.0
    - ts-type-forge@9.2.2

## 0.7.0

### Minor Changes

- 255d850: Add the `prefer-canonical-mutable-record` rule, which normalizes
  `Mutable<Record<K, V>>` to the canonical ts-type-forge `MutableRecord<K, V>`.
  `Mutable` strips the `readonly` modifier from every property, so applied to a
  record utility it spells in two steps what `MutableRecord` says in one;
  `Mutable<ReadonlyRecord<K, V>>` and the redundant
  `Mutable<MutableRecord<K, V>>` collapse to the same type and are normalized the
  same way. The rewrite is exactly type-preserving, so the rule ships an autofix,
  which follows the configured `importStyle` and reuses an existing ts-type-forge
  import (aliases included). Qualified names and files that bind `Mutable` /
  `Record` / … themselves are left alone.

    The rule is part of the `recommended` config.

### Patch Changes

- 5eec163: `prefer-canonical-length-constrained-tuple` no longer rewrites a tuple that
  spells out a recursive type alias. A tuple literal is what lets TypeScript
  resolve `type T = readonly [T, T]`; routing the same cycle through
  `FixedLengthTuple` makes the alias an error type, and every use of it then
  reads as `any`. Cycles closed through another alias in the same file are
  detected too, and those are the common case.

    A cycle of any shape suppresses the rewrite, including the ones that would
    have compiled — `type Foo = { p: Pair }` closes a cycle that TypeScript
    resolves fine. Telling the two apart needs every use of every alias, so the
    rule leaves the tuple spelled out instead.

- Updated dependencies [698b13e]
    - ts-type-forge@9.2.2

## 0.6.6

### Patch Changes

- 332fd6b: Update dependencies
- Updated dependencies [1fe0b59]
    - ts-data-forge@14.4.0
    - ts-type-forge@9.2.1

## 0.6.5

### Patch Changes

- Updated dependencies [9810036]
    - ts-data-forge@14.3.0
    - ts-type-forge@9.2.1

## 0.6.4

### Patch Changes

- 4f8d4e3: Update dependencies
    - ts-type-forge@9.2.1

## 0.6.3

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
    - ts-data-forge@14.2.1
    - ts-type-forge@9.2.1

## 0.6.2

### Patch Changes

- Updated dependencies [ca73a82]
- Updated dependencies [d0a0a3d]
    - ts-type-forge@9.2.0

## 0.6.1

### Patch Changes

- Updated dependencies [f3ec911]
    - ts-type-forge@9.1.3

## 0.6.0

### Minor Changes

- 9619152: Two new rules, both enabled by `configs.recommended`:

    - **`prefer-strict-or-relaxed-utility-type`** — reports the standard library's
      `Exclude`, `Extract`, `Omit` and `Pick`, whose second argument is
      unconstrained, and points at the ts-type-forge pair that makes the choice
      explicit: `StrictExclude` / `RelaxedExclude`, `StrictExtract` /
      `RelaxedExtract`, `StrictOmit` / `RelaxedOmit`, `StrictPick` / `RelaxedPick`.
    - **`prefer-readonly-or-mutable-record`** — reports `Record`, whose mutability
      is unstated, and points at `ReadonlyRecord` / `MutableRecord`.

    Both report **suggestions** rather than an autofix: `Strict*` can turn working
    code into a compile error and `Record` maps onto two different types, so the
    choice is the author's. Editors offer both replacements (each one adding the
    `import { type … } from 'ts-type-forge'` it needs, unless
    `importStyle: 'global'`); `--fix` changes nothing. Qualified names
    (`Utils.Pick<…>`) and files that declare or import their own `Pick` / `Record`
    are left alone.

### Patch Changes

- Updated dependencies [9619152]
    - ts-type-forge@9.1.2

## 0.5.0

### Minor Changes

- 2dfecb5: `prefer-canonical-length-constrained-tuple` now adds the import its rewrite
  needs by default: `importStyle` defaults to `'named'`, so an autofix that
  introduces `FixedLengthTuple` also inserts
  `import { type FixedLengthTuple } from 'ts-type-forge';` when the name is not
  in scope yet. This matches how eslint-plugin-ts-data-forge's rules behave, and
  the inserted specifier is a `type` import, so it erases at compile time.

    Set `importStyle: 'global'` to restore the previous behavior in a project that
    loads the ambient globals of `ts-type-forge/global`.

### Patch Changes

- 38c6c36: Depend on `ts-data-forge` for array helpers and relax the
  `@typescript-eslint/utils` dependency to a `~` range.
- 38c6c36: `prefer-canonical-length-constrained-tuple` no longer rewrites tuples that
  appear in the `extends` clause of a conditional type. There a tuple is a match
  pattern: `[A, B] extends [true, true]` matches element-wise while `A` and `B`
  are still generic, whereas the canonical spellings resolve through a mapped
  type and make the checker defer the whole conditional, silently widening the
  result.

## 0.4.3

### Patch Changes

- Updated dependencies [e83818f]
    - ts-type-forge@9.1.1

## 0.4.2

### Patch Changes

- Updated dependencies [1132737]
    - ts-type-forge@9.1.0

## 0.4.1

### Patch Changes

- Updated dependencies [51b56e9]
- Updated dependencies [0e7e904]
    - ts-type-forge@9.0.0

## 0.4.0

### Minor Changes

- de25dea: Ship a `recommended` config preset. `eslintPluginTsTypeForge.configs.recommended`
  is a flat-config object that registers the plugin and enables every rule at
  `error`, so consuming projects can start from:

    ```ts
    export default [eslintPluginTsTypeForge.configs.recommended];
    ```

    The preset registers the exported plugin object itself, so listing the plugin in
    your own `plugins` record alongside the preset does not trigger ESLint's
    `Cannot redefine plugin` error.

    Also exports the `ESLintFlatConfig` type alongside the existing `ESLintPlugin`.

## 0.3.2

### Patch Changes

- Updated dependencies [296790b]
    - ts-type-forge@8.1.0

## 0.3.1

### Patch Changes

- Updated dependencies [94640c0]
- Updated dependencies [9d48fa8]
    - ts-type-forge@8.0.0

## 0.3.0

### Minor Changes

- 58880a3: Replace `prefer-non-empty-array` with **`prefer-canonical-length-constrained-tuple`**,
  a single rule covering the whole uniform-tuple family:

    | spelling                    | readonly target          | mutable target                  |
    | :-------------------------- | :----------------------- | :------------------------------ |
    | `[V, ...V[]]`               | `NonEmptyTuple<V>`       | `MutableNonEmptyTuple<V>`       |
    | `[V, …×N, ...V[]]` (N >= 2) | `MinLengthTuple<N, V>`   | `MutableMinLengthTuple<N, V>`   |
    | `[V, …×N]` (N >= 2)         | `FixedLengthTuple<N, V>` | `MutableFixedLengthTuple<N, V>` |

    `N` is bounded by the new `maxLength` option (default 10).

    **BREAKING CHANGE**: `prefer-non-empty-array` is removed; enable
    `prefer-canonical-length-constrained-tuple` instead. Beyond the rename, its
    target changed from `NonEmptyArray<V>` to `NonEmptyTuple<V>`:
    `NonEmptyArray<V>` is `MinLengthTuple<1, V>` intersected with a brand — a strict
    subtype of `readonly [V, ...V[]]` — so the previous autofix _narrowed_ the
    declared type and could break assignments from plain array literals. The
    structural `NonEmptyTuple<V>` is exactly equal to the spelled-out tuple, making
    every fix a pure rename.

## 0.2.0

### Minor Changes

- b49a8c8: Add `eslint-plugin-ts-type-forge`, an ESLint plugin whose rules steer type
  declarations toward ts-type-forge idioms.

    Its first rule, `prefer-non-empty-array`, reports the hand-rolled
    `readonly [V, ...V[]]` tuple spelling and auto-fixes it to `NonEmptyArray<V>`.
