# ts-codemod-lib

[![npm version](https://img.shields.io/npm/v/ts-codemod-lib.svg)](https://www.npmjs.com/package/ts-codemod-lib)
[![npm downloads](https://img.shields.io/npm/dm/ts-codemod-lib.svg)](https://www.npmjs.com/package/ts-codemod-lib)
[![License](https://img.shields.io/npm/l/ts-codemod-lib.svg)](https://github.com/noshiro-pf/mono/blob/main/libs/ts-codemod-lib/LICENSE)
[![codecov](https://codecov.io/gh/noshiro-pf/mono/graph/badge.svg?component=ts-codemod-lib)](https://codecov.io/gh/noshiro-pf/mono)

A TypeScript library for code transformations using AST (Abstract Syntax Tree) transformers, powered by [ts-morph](https://github.com/dsherret/ts-morph).

## Overview

`ts-codemod-lib` provides utilities and ready-to-use transformers for automated TypeScript code transformations. It enables you to programmatically modify TypeScript source code through AST manipulation, making it ideal for large-scale refactoring tasks, enforcing type safety, and promoting immutability.

## Features

- **AST-based Transformations**: Leverage TypeScript Compiler API for reliable type-aware code transformations
- **Ready-to-use Transformers**: Append `as const`, convert to readonly types, replace `any` with `unknown`, and more
- **Extensible API**: Build custom transformers using the provided utilities
- **Type-safe**: Written in TypeScript with strict type checking
- **Selective Transformation**: Support for ignoring specific lines or entire files via comments

## Installation

```bash
# Using npm
npm add ts-codemod-lib

# Using pnpm
pnpm add ts-codemod-lib

# Using yarn
yarn add ts-codemod-lib
```

The command line tools live in a separate package:

```bash
npm add -D ts-codemod-cli
```

## Available Transformers

This library provides TypeScript AST transformers that can be used to automatically modify your TypeScript code. The transformers can be used individually or combined for more complex transformations.

### 1. `appendAsConstTransformer`

Appends `as const` to array literals and object literals to make them readonly constants. This transformer helps in creating immutable data structures by automatically adding the TypeScript `as const` assertion.

Options:

- `applyLevel`: `'all'` or `'avoidInFunctionArgs'` (default: `'avoidInFunctionArgs'`)
    - `'avoidInFunctionArgs'`: Avoids adding `as const` inside function call arguments
    - `'all'`: Applies `as const` everywhere
- `mutableVariablePrefixes`: Array of string prefixes for variable names that should not have `as const` added; a value annotated with their type (`typeof mut_x`) is left without one too (default: `['mut_']`)
- `mutableTypePrefixes`: Array of string prefixes for type names: a variable whose type annotation names such a type, an expression that `satisfies` one, or the expression body of an arrow function returning one, gets no `as const`, which would make it unassignable to that type (default: `['Mutable', 'mut_']`); so does a value annotated with the type of a class of such a name (`InstanceType<typeof MutableStore>`). Only names are read, so an alias of another name for such a type is not recognized
- `removeAsConstForConstTypeParameters`: Whether to remove redundant `as const` assertions from call arguments whose corresponding parameter type is exactly a `const`-modified type parameter (default: `true`). Only applies when the callee resolves to a single call signature within the transformed file itself; imported callees, overloads, calls with explicit type arguments and spread arguments are left as they are.

Example:

```ts
// Before
const arr = [1, 2, 3];

const obj = { a: 1, b: 2 };

// After
const arr2 = [1, 2, 3] as const;

const obj2 = { a: 1, b: 2 } as const;
```

Example (`removeAsConstForConstTypeParameters`):

```ts
const f = <const T>(x: T): T => x;

// Before
const a = f([1, 2] as const);

// After (the `const` type parameter already infers `readonly [1, 2]`)
const a2 = f([1, 2]);
```

### 2. `convertToReadonlyTransformer`

Converts TypeScript type definitions to readonly types. This transformer helps in creating more type-safe code by making types readonly where appropriate. It also normalizes nested readonly types (e.g., `Readonly<Readonly<T>>` becomes `Readonly<T>`).

Options:

- `mutableVariablePrefixes`: Array of string prefixes for the names of variables, parameters and functions whose types should not be made readonly (default: `['mut_']`). A constructor parameter property is decided by `mutablePropertyPrefixes` instead
- `mutableTypePrefixes`: Array of string prefixes for the names of type aliases, interfaces and classes (a named class expression included) whose declarations should not be made readonly (default: `['Mutable', 'mut_']`)
- `mutablePropertyPrefixes`: Array of string prefixes for the names of properties, methods and accessors (constructor parameter properties included; a private name is matched with or after its `#`, so both `mut_` and `#mut_` cover `#mut_x`) that should not be made readonly (default: `['mut_']`). Of a named tuple member with such a prefix, only the type is kept; the tuple is still made `readonly`.. A type literal with a property, a method or an accessor of such a prefix is not wrapped with `Readonly<...>`, which would make that member readonly too; its other members are marked `readonly` one by one instead, and a `Readonly<...>` written around it is taken off. It is wrapped as before when it also has a member that cannot be marked `readonly` by itself (a method signature or an accessor without such a prefix, or a property or index signature not yet `readonly` that an ignore comment skips), or when it is a member of a `Readonly<...>` intersection beside a type that may be an array
- A list given to `mutableVariablePrefixes`, `mutableTypePrefixes` or `mutablePropertyPrefixes` replaces the default; to add to it, spread `DEFAULT_MUTABLE_PREFIXES` (`[...DEFAULT_MUTABLE_PREFIXES, 'draft']`) or `DEFAULT_MUTABLE_TYPE_PREFIXES`
- `DeepReadonly.typeName`: Custom name for the DeepReadonly type utility (default: `"DeepReadonly"`)
- `recordStyle`: Output style used when making `Record<K, V>` readonly (default: `"ReadonlyRecord"`). `"ReadonlyRecord"` uses the `ReadonlyRecord` type utility provided by `ts-type-forge` (brought into scope as `importStyle` says), while `"Readonly<Record>"` uses only built-in utility types (`Readonly<Record<K, V>>`). Whichever style is selected, `Record<K, V>`, `Readonly<Record<K, V>>`, `ReadonlyRecord<K, V>`, and redundant wrappers such as `Readonly<ReadonlyRecord<K, V>>` are all unified to that style.
- `importStyle`: How `ReadonlyRecord` is brought into scope with `recordStyle: "ReadonlyRecord"` (default: `"named"`, as in `eslint-plugin-ts-type-forge`). `"named"` imports it (`import type { ReadonlyRecord } from 'ts-type-forge';`, merged into an existing named import of `ts-type-forge` where there is one) when the transformer writes the name into a file that does not mention it yet; a file that already imports, declares or uses `ReadonlyRecord` (as a global from `ts-type-forge/global`) is left to resolve it as before, and a script (a file with no import or export), which an import would turn into a module, and a file whose top level declares the name as a value only, which an import could clash with, get `Readonly<Record<K, V>>` instead. `"global"` never touches imports, so the name has to be in scope already: globally via `ts-type-forge/global`, or by an import the caller writes itself.

Example:

```ts
// Before
type User = {
    id: number;
    description: string;
    preferences: Map<string, string>;
    friendIds: number[];
    mut_items: string[]; // With mutablePropertyPrefixes: ['mut_']
};

// After (not wrapped with `Readonly`, which would make `mut_items` readonly
// too; the other members are marked `readonly` one by one instead)
type User2 = {
    readonly id: number;
    readonly description: string;
    readonly preferences: ReadonlyMap<string, string>;
    readonly friendIds: readonly number[];
    mut_items: string[]; // Not made readonly due to 'mut_' prefix
};

// Before
type Account = {
    id: number;
    profile: {
        name: string;
        mut_tags: string[];
    };
};

// After (only the literal holding `mut_tags` is left unwrapped)
type Account2 = Readonly<{
    id: number;
    profile: {
        readonly name: string;
        mut_tags: string[];
    };
}>;

// A type literal that declares a call or construct signature is marked
// `readonly` member by member rather than wrapped, because `Readonly<T>` is a
// mapped type over `keyof T` and neither signature kind survives it.

// Before
type Parse = {
    (input: string): string[];

    (input: string, strict: boolean): string[] | undefined;

    separators: string[];
};

// After (still callable; only the members inside it changed)
type Parse2 = {
    (input: string): readonly string[];

    (input: string, strict: boolean): readonly string[] | undefined;

    readonly separators: readonly string[];
};
```

For more detailed transformation examples, see the [test file](https://github.com/noshiro-pf/mono/blob/main/libs/ts-codemod-lib/src/functions/ast-transformers/convert-to-readonly.test.mts) which covers various scenarios including complex types, nested structures, and DeepReadonly transformations.

### 3. `convertInterfaceToTypeTransformer`

Converts TypeScript interface declarations to type aliases. This transformer helps in maintaining consistency by using type aliases throughout the codebase.

Example:

```ts
// Before
interface User {
    id: number;
    name: string;
}

// After
type User2 = {
    id: number;
    name: string;
};
```

### 4. `replaceAnyWithUnknownTransformer`

Replaces `any` type annotations with `unknown` for improved type safety. The `unknown` type requires type checking before operations, making your code more robust. For function parameters with rest arguments, `(...args: any) => R` is converted to `(...args: readonly unknown[]) => R`. `keyof any`, any property key, is written `PropertyKey` (the same `string | number | symbol`), since `keyof unknown` would be `never`; a file that declares its own `PropertyKey` keeps `keyof any` as written.

Example (the `as any` casts in the "After" code are not produced by the transformer; they are there only to keep the sample compiling):

```ts
// Before
const getValue = (data: any): any => data.value;

const sortValues = (...args: any): any =>
    args.toSorted((a: any, b: any) => a - b);

// After
const getValue2 = (data: unknown): unknown => (data as any).value;

const sortValues2 = (...args: readonly unknown[]): unknown =>
    (args as any).toSorted((a: any, b: any) => a - b);
```

For more detailed transformation examples, see the [test file](https://github.com/noshiro-pf/mono/blob/main/libs/ts-codemod-lib/src/functions/ast-transformers/replace-any-with-unknown.test.mts) which covers various scenarios including function parameters, return types, and variable declarations.

### 5. `replaceRecordWithUnknownRecordTransformer`

Replaces `Record<string, unknown>` and `Readonly<Record<string, unknown>>` with `UnknownRecord` for better type safety and consistency. This transformer also handles index signatures `[k: string]: unknown` in interfaces and type literals.

Example:

```ts
// Before
type Config = Record<string, unknown>;

type ReadonlyConfig = Readonly<Record<string, unknown>>;

type Data = Record<string, unknown>;

// After
type Config2 = UnknownRecord;

type ReadonlyConfig2 = UnknownRecord;

type Data2 = UnknownRecord;
```

### 6. `enableNoUncheckedIndexedAccessTransformer`

Appends `!` to the index accesses that turning on
[`noUncheckedIndexedAccess`](https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess)
would turn into type errors, as a stopgap while the option is being enabled on
an existing codebase.

The rewrite is driven by the type checker rather than by syntax: each file is
checked twice, once with `noUncheckedIndexedAccess` off and once with it on,
and `!` is appended only where the option is what added `undefined` to the
expression's type. Consequently an index whose presence the type already
guarantees is left untouched — `[T, T][1]`, `[T, T, ...T[]][0]` and
`({ a: T })['a']` all keep their accesses as they are, as does an element type
that contained `undefined` to begin with, and so does an access a preceding
guard has already narrowed. `strictNullChecks` is turned on for both checks,
because `noUncheckedIndexedAccess` does nothing without it.

Both spellings of an index read are covered, because the option widens both:
`rec['a']` and the dotted `rec.a` of a type carrying an index signature. A
declared property is left alone either way, even on a type that also has an
index signature.

Options:

- `applyLevel`: `'all'` or `'avoidWhereUndefinedIsAllowed'` (default: `'all'`)
    - `'all'`: appends `!` to every read whose type the option widens with `undefined`, so that as few type errors as possible are left behind
    - `'avoidWhereUndefinedIsAllowed'`: additionally leaves the access alone where its contextual type already accepts `undefined` (e.g. `const x: number | undefined = xs[0];`, or an argument of a `(x: number | undefined) => void` parameter), which produces fewer but only load-bearing assertions

These positions are never rewritten, whichever level is selected:

- **Assignment targets**, where `!` is not valid syntax: `xs[0] = 1`, `xs[0] ??= 1`, `xs[0]++`, `--xs[0]`, `delete rec['a']`, `[xs[0]] = ys`, `for (xs[0] of ys)`.
- **Accesses that already account for `undefined`**: `xs[0]!`, `xs[0] as T`, `xs[0]?.foo`, `fns[0]?.()`, `xs[0] ?? d`, `xs[0] && d`.
- **Positions that read the value precisely to find out whether it is there**: `typeof xs[0]`, `!xs[0]`, `xs[0] === undefined`, and the condition of `if` / `while` / `do` / `for` / `?:`, and the subject of `switch` — asserting there would defeat the check (`case undefined:` stops compiling against an asserted subject).

Two things it cannot fix, which are left for a human to deal with:

- **Destructuring**, since `!` has nowhere to go in `const [head] = xs;` or `const { a } = rec;`.
- **Compound assignment**, `xs[0] += 1`, whose left-hand side is read as well as written.

Two things to know before running it:

- **Each file is transformed on its own**, as it is by every transformer in this library. A type that comes from another module does not resolve, and neither does a narrowing that depends on an imported type guard — `if (Arr.isNonEmpty(xs))` does not narrow `xs[0]` here. An unresolved type is never widened, so nothing is asserted there; a lost narrowing is the other way round, and produces an assertion the whole-program check does not need.
- **Review the diff, and let ESLint clean up after it.** An assertion the compiler can prove unnecessary is reported by [`@typescript-eslint/no-unnecessary-type-assertion`](https://typescript-eslint.io/rules/no-unnecessary-type-assertion/), whose fixer removes it, so running `eslint --fix` over the transformed files takes most of the surplus back out. What no rule can see is an assertion that makes a later check dead — `const v = xs[0]!; if (v === undefined) …` — which is why this is a stopgap rather than a fix.

Example:

```ts
const xs: readonly number[] = [1, 2, 3];

const pair: readonly [number, string] = [1, 'a'];

const rec: ReadonlyRecord<string, number> = { a: 1 };

// Before (with `noUncheckedIndexedAccess` on, only `pair[1]` is known to be there)
const first: number | undefined = xs[0];

const entry: number | undefined = rec['a'];

const second: string = pair[1];

// After (the two unchecked reads are asserted, the guaranteed index is left alone)
const first2: number = xs[0]!;

const entry2: number = rec['a']!;

const second2: string = pair[1];
```

### 7. `enableExplicitFunctionReturnTypeTransformer`

Writes the return type the compiler infers onto every function that
[`@typescript-eslint/explicit-function-return-type`](https://typescript-eslint.io/rules/explicit-function-return-type/)
reports, so that the rule can be turned on in an existing codebase.

Which functions are annotated is decided by the rule's own logic, ported to the
TypeScript AST, and the options are the rule's, with its defaults. Pass the
options the rule is configured with, and the functions annotated are the ones it
reports.

Options: those of the rule — `allowExpressions`, `allowTypedFunctionExpressions`,
`allowHigherOrderFunctions`, `allowDirectConstAssertionInArrowFunctions`,
`allowConciseArrowFunctionExpressionsStartingWithVoid`,
`allowFunctionsWithoutTypeParameters`, `allowedNames` and `allowIIFEs` — with
the rule's defaults. `parseEnableExplicitFunctionReturnTypeTransformerOptions`
reads them from a value of unknown shape, such as the JSON of an ESLint
configuration.

The type written is the one the checker infers, printed as a declaration file
would print it, except that:

- **A type from another module is imported** with `import type` (added to the
  file's existing type import from that module, or as an inline `type` specifier
  when the file imports that way) rather than written as `import("…").Name`.
- **A type alias the checker does not remember is restored.**
  `type Point = Readonly<{ x: number }>` names an instantiation of `Readonly`,
  which the checker prints as `Readonly<{ x: number }>`; the alias declared for
  it is printed instead. Only a non-generic alias declared outside
  `node_modules` is restored, and only when no other alias names the same type:
  in every file when its module exports it and is not a test, story or mock, and
  otherwise in its own file alone.
- **An inferred type predicate stays one** (`x is T`, not `boolean`), and an
  optional parameter of a printed function type loses its redundant
  `| undefined`.

A function is left as it is, for a human to annotate, when its type cannot be
written down faithfully:

- the type contains `any`, written or inferred;
- it names a type that is neither in scope nor exported from its module;
- importing a name it needs would change what a name already in scope means — a
  local, an import, a global the file mentions, or a global the annotation
  itself uses (React's `MouseEvent<HTMLElement, MouseEvent>` holds the DOM's
  `MouseEvent`, which an import of React's would replace). A global the file
  never mentions may be shadowed: `@types/react` 18 still declares a global
  `JSX`, and `import type { JSX } from 'react'` is what a component gets.

The rule then still reports exactly those functions, so nothing is lost
silently.

**Run it with the whole project.** A type from another module resolves only when
the file is checked as part of its project: use `createProjectTransformer` (see
"Programmatic Usage") or the CLI's `--project`. `transformSourceCode` checks
each file on its own, where such a type is unresolved and its function is left
alone. In a project, each edited file invalidates the program, so a run over a
few hundred files takes minutes.

What it writes is a declaration file's spelling, not a formatter's or a linter's:
run Prettier afterwards, and `eslint --fix` for style rules such as
`@typescript-eslint/consistent-indexed-object-style`.

Example:

```ts
// Before (`@typescript-eslint/explicit-function-return-type` reports both)
export const double = (x: number) => x * 2;

export const isString = (x: unknown) => typeof x === 'string';

// After (an inferred type predicate is kept a type predicate)
export const double2 = (x: number): number => x * 2;

export const isString2 = (x: unknown): x is string => typeof x === 'string';
```

### Disabling Transformers

- Nodes on the line immediately following a `// transformer-ignore-next-line` comment will be skipped.
    - You can specify transformer names to ignore: `// transformer-ignore-next-line append-as-const, replace-any-with-unknown`
    - If no transformer names are specified, all transformers will be skipped.
- Files containing a `/* transformer-ignore */` comment will be skipped entirely.

Examples:

**Example using `// transformer-ignore-next-line`:**

```ts
// Before
type Config = {
    apiKey: string;
    // transformer-ignore-next-line
    mutableOptions: string[]; // This line will not be made Readonly
    settings: { timeout: number };
};

// After applying convertToReadonlyTransformer
type Config2 = Readonly<{
    apiKey: string;
    // transformer-ignore-next-line
    mutableOptions: string[]; // Not made Readonly because it was skipped
    settings: Readonly<{ timeout: number }>;
}>;
```

**Example using `/* transformer-ignore */`:**

```ts
// Before
type Data = { value: any };

const items = [1, 2, 3];

// After applying any transformer (e.g., replaceAnyWithUnknownTransformer, appendAsConstTransformer)
// No changes will be made to this file.
type Data2 = { value: any };

const items2 = [1, 2, 3];
```

## Command Line Tools

The transformers are also available as commands, published separately as
[`ts-codemod-cli`](https://www.npmjs.com/package/ts-codemod-cli):

```bash
npm add -D ts-codemod-cli
npx ts-codemod -t convert-to-readonly 'src/**/*.mts'
```

They are in their own package because they need `cmd-ts`, `dedent` and
`ts-repo-utils` — dependencies this library does not otherwise carry. See that
package's README for the full command list and options.

## Programmatic Usage

### Using Transformers with String Input/Output

You can use the `transformSourceCode` utility to apply these transformers to source code strings:

```tsx
import dedent from 'dedent';
import {
    appendAsConstTransformer,
    convertInterfaceToTypeTransformer,
    convertToReadonlyTransformer,
    replaceAnyWithUnknownTransformer,
    replaceRecordWithUnknownRecordTransformer,
    transformSourceCode,
} from 'ts-codemod-lib';

const originalCode = dedent`
  export interface A {
    name?: string;
    point: [x: number, y: number, z?: number];
    meta: {
      description?: string;
      tags: string[];
      attributes: Record<string, unknown>;
      data?: any;
    };
  }

  export const obj = {
    point: [1, 2],
    meta: {
      tags: ['example', 'test'],
      attributes: {
        key1: 'value1',
        key2: 42,
      },
    },
  } satisfies A;

  export const arr = ['a', {}, 0];
`;

const isTsx = false;

// Apply transformations to source code
const transformedCode = transformSourceCode(originalCode, isTsx, [
    convertInterfaceToTypeTransformer(),
    replaceRecordWithUnknownRecordTransformer(),
    convertToReadonlyTransformer(),
    appendAsConstTransformer(),
    replaceAnyWithUnknownTransformer(),
]);

// A formatter such as Prettier then takes off the redundant parentheses
const expected = dedent`
  import type { UnknownRecord } from 'ts-type-forge';

  export type A = Readonly<{
    name?: string;
    point: ((readonly [x: number, y: number, z?: number]));
    meta: Readonly<{
      description?: string;
      tags: ((readonly string[]));
      attributes: UnknownRecord;
      data?: unknown;
    }>;
  }>;

  export const obj = {
    point: [1, 2],
    meta: {
      tags: ['example', 'test'],
      attributes: {
        key1: 'value1',
        key2: 42,
      },
    },
  } as const satisfies A;

  export const arr = ['a', {}, 0] as const;
`;

if (import.meta.vitest !== undefined) {
    test('transformSourceCode', () => {
        assert.strictEqual(transformedCode, expected);
    });
}
```

Note: It is recommended to apply all transformers at once using `transformSourceCode` rather than applying each transformer individually.
This is more efficient as it avoids the overhead of parsing and printing before and after applying each AST transformation.

### Apply Transformers to `src` Directory

```tsx
import * as fs from 'node:fs/promises';
import {
    appendAsConstTransformer,
    convertInterfaceToTypeTransformer,
    convertToReadonlyTransformer,
    replaceAnyWithUnknownTransformer,
    replaceRecordWithUnknownRecordTransformer,
    transformSourceCode,
} from 'ts-codemod-lib';

for await (const filePath of fs.glob('path/to/src/**/*.{mts,tsx}')) {
    if (filePath.endsWith('.d.mts')) {
        console.log(`Skipping declaration file: ${filePath}`);

        continue;
    }

    console.log(`Processing file: ${filePath}`);

    const originalCode = await fs.readFile(filePath, 'utf8');

    const isTsx = filePath.endsWith('.tsx') || filePath.endsWith('.jsx');

    // Apply transformations to source code
    const transformedCode = transformSourceCode(originalCode, isTsx, [
        convertInterfaceToTypeTransformer(),
        replaceRecordWithUnknownRecordTransformer(),
        convertToReadonlyTransformer(),
        appendAsConstTransformer(),
        replaceAnyWithUnknownTransformer(),
    ]);

    await fs.writeFile(filePath, transformedCode, 'utf8');
}
```

Run:

```sh
node codemod.mjs
```

### Checking Files as Part of Their Project

`transformSourceCode` checks each file on its own, so a type imported from
another module does not resolve there. `createProjectTransformer` loads the
project a `tsconfig.json` describes once, and transforms each file as part of
it. Nothing is written to disk.

```tsx
import * as fs from 'node:fs/promises';
import {
    createProjectTransformer,
    enableExplicitFunctionReturnTypeTransformer,
} from 'ts-codemod-lib';

const transform = createProjectTransformer('path/to/tsconfig.json', [
    enableExplicitFunctionReturnTypeTransformer({ allowExpressions: true }),
]);

for await (const filePath of fs.glob('path/to/src/**/*.{mts,tsx}')) {
    const originalCode = await fs.readFile(filePath, 'utf8');

    const transformedCode = transform(filePath, originalCode);

    if (transformedCode !== originalCode) {
        await fs.writeFile(filePath, transformedCode, 'utf8');
    }
}
```

## Notes

- Run a formatter on the output. The transformers replace parts of the source text, to keep its comments and the code they do not change, and write parentheses wherever they might be needed rather than work out where they are not. Taking off the redundant ones, and the layout of what was rewritten, is left to a formatter such as Prettier.

- Types within JSDoc comments are not transformed.

    ```ts
    // Before
    /**
     * Processes user data.
     * @param {object} user - The user object.
     * @param {string[]} user.roles - User roles.
     * @returns {object} Processed data.
     */
    const processUser = (_user: {
        name: string;
        roles: string[];
    }): {
        success: boolean;
    } => ({ success: true });

    // After applying convertToReadonlyTransformer
    /**
     * Processes user data.
     * @param {object} user - The user object. // JSDoc type is not changed
     * @param {string[]} user.roles - User roles. // JSDoc type is not changed
     * @returns {object} Processed data. // JSDoc type is not changed
     */
    const processUser2 = (
        _user: Readonly<{
            name: string;
            roles: readonly string[];
        }>,
    ): Readonly<{ success: boolean }> => ({ success: true }) as const;
    ```

- Comment positions might change due to the heuristics used for restoring comments in the code.
    - When parsing source code into an AST using the TypeScript Compiler API, comments are often attached to the preceding or succeeding node. However, sometimes comments become detached (orphaned). These detached comments might be omitted when the source code string is generated by TypeScript's printer (though some might be restored). `ts-codemod-lib` includes preprocessing to identify all detached comments that the printer cannot restore and reattaches them to the immediately preceding or succeeding node, making them printable. However, the determination of whether to attach the comment before or after the node is heuristic, so the comment might move to a different position than in the original code.
    - Possible workarounds include experimenting to find comment positions less likely to become orphaned (comments clearly preceding a node are less likely to be orphaned) or excluding the relevant section from transformation using the `// transformer-ignore-next-line` comment.
    - I intend to resolve practical issues as much as possible, so please submit an issue if you find any problems.
    - Related link: <https://github.com/microsoft/TypeScript/issues/20506#issuecomment-349740820>

## Documentation

- API reference: <https://noshiro-pf.github.io/mono/ts-codemod-lib/>

## For Developers

### Local Setup

```sh
git clone https://github.com/noshiro-pf/mono.git
pnpm i
```

### Resources

- <https://ts-ast-viewer.com/#>
- <https://github.com/itsdouges/typescript-transformer-handbook>
- <https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API>
- <https://blog.nnn.dev/entry/2022/03/10/110000>
