// cspell:ignore klass

/* eslint-disable tree-shakable/import-star */
/* eslint-disable vitest/expect-expect */
import dedent from 'dedent';
import * as prettierPluginEstree from 'prettier/plugins/estree';
import * as prettierPluginTypeScript from 'prettier/plugins/typescript';
import * as prettier from 'prettier/standalone';
import { Arr, expectType } from 'ts-data-forge';
import type { DeepReadonly } from 'ts-type-forge';
import * as ts from 'typescript';
import {
  convertToReadonlyTransformer,
  type ReadonlyTransformerOptions,
} from './convert-to-readonly.mjs';
import { transformSourceCode } from './transform-source-code.mjs';

/**
 * Normalizes whitespace in a code string, primarily for comparing AST structure outputs.
 * - Preserves newlines immediately following line comments (`//`).
 * - Collapses other sequences of whitespace (including newlines) into a single space.
 * - WARNING: Does NOT handle Automatic Semicolon Insertion (ASI) correctly.
 *            Code relying on ASI may break if this function is used for general transformation.
 * - WARNING: Does NOT preserve formatting within block comments or template literals.
 *
 * @param code The input TypeScript code string.
 * @returns The code string with normalized whitespace.
 */
const normalizeWhitespaceForComparison = (code: string): string => {
  // Use a placeholder unlikely to appear in the code
  const placeholder = '___LINE_COMMENT_NEWLINE_PLACEHOLDER___';

  // 1. Protect newlines immediately following line comments
  const protectedCode = code.replaceAll(
    /(\/\/.*?)\r?\n/gu,
    (match: string, comment: string | undefined): string =>
      comment === undefined ? match : `${comment}${placeholder}`,
  );

  // 2. Collapse multiple whitespace characters (including unprotected newlines) into a single space
  const collapsedCode = protectedCode.replaceAll(/\s+/gu, ' ');

  // 3. Restore the newlines after line comments
  const finalCode = collapsedCode.replaceAll(placeholder, '\n');

  // 4. Trim leading/trailing whitespace
  return finalCode.trim();
};

const formatter = async (code: string): Promise<string> => {
  const formatOnce = await prettier.format(code, {
    parser: 'typescript',
    plugins: [prettierPluginTypeScript, prettierPluginEstree],
  });

  const whitespaceNormalized = normalizeWhitespaceForComparison(formatOnce);

  return prettier.format(whitespaceNormalized, {
    parser: 'typescript',
    plugins: [prettierPluginTypeScript, prettierPluginEstree],
  });
};

const testFn = async ({
  source,
  expected,
  debug,
  options,
  isTsx = false,
}: Readonly<{
  source: string;
  expected: string;
  debug?: boolean;
  options?: ReadonlyTransformerOptions;
  isTsx?: boolean;
}>): Promise<void> => {
  if (debug !== true) {
    // eslint-disable-next-line vitest/no-restricted-vi-methods
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    // eslint-disable-next-line vitest/no-restricted-vi-methods
    vi.spyOn(console, 'log').mockImplementation(() => {});

    // eslint-disable-next-line vitest/no-restricted-vi-methods
    vi.spyOn(console, 'trace').mockImplementation(() => {});
  }

  const transformedCodeRaw = await formatter(
    transformSourceCode(source, isTsx, [convertToReadonlyTransformer(options)]),
  );

  const expectedFormatted = await formatter(expected);

  expect(transformedCodeRaw).toBe(expectedFormatted);
};

describe(convertToReadonlyTransformer, () => {
  describe('TypeReferences', () => {
    describe('Sets', () => {
      test.each([
        {
          name: 'Type alias',
          source: dedent`
            type Foo = Set<string>
          `,
          expected: dedent`
            type Foo = ReadonlySet<string>
          `,
        },
        {
          name: 'Variable declaration with type annotation',
          source: dedent`
            const foo: Set<string> = new Set()
          `,
          expected: dedent`
            const foo: ReadonlySet<string> = new Set()
          `,
        },
        {
          name: 'Variable declaration without type annotation',
          source: dedent`
            const foo = new Set<string>()
          `,
          expected: dedent`
            const foo = new Set<string>()
          `,
        },
        {
          name: 'Type assertion with as',
          source: dedent`
            const foo = new Set() as Set<string>
          `,
          expected: dedent`
            const foo = new Set() as ReadonlySet<string>
          `,
        },
        {
          name: 'Satisfies operator',
          source: dedent`
            const foo = new Set() satisfies Set<string>
          `,
          expected: dedent`
            const foo = new Set() satisfies ReadonlySet<string>
          `,
        },
        {
          name: 'In function args',
          source: dedent`
            function foo(a: Set<number>, b: Promise<Set<number>>) {}
          `,
          expected: dedent`
            function foo(a: ReadonlySet<number>, b: Promise<ReadonlySet<number>>) {}
          `,
        },
      ])('$name', testFn);
    });

    describe('Maps', () => {
      test.each([
        {
          name: 'Type alias',
          source: dedent`
            type Foo = Map<string, string>
          `,
          expected: dedent`
            type Foo = ReadonlyMap<string, string>
          `,
        },
        {
          name: 'Variable declaration with type annotation',
          source: dedent`
            const foo: Map<string, string> = new Map()
          `,
          expected: dedent`
            const foo: ReadonlyMap<string, string> = new Map()
          `,
        },
        {
          name: 'Variable declaration without type annotation',
          source: dedent`
            const foo = new Map<string, string>()
          `,
          expected: dedent`
            const foo = new Map<string, string>()
          `,
        },
        {
          name: 'Type assertion with as',
          source: dedent`
            const foo = new Map() as Map<string, string>
          `,
          expected: dedent`
            const foo = new Map() as ReadonlyMap<string, string>
          `,
        },
        {
          name: 'Satisfies operator',
          source: dedent`
            const foo = new Map() satisfies Map<string, string>
          `,
          expected: dedent`
            const foo = new Map() satisfies ReadonlyMap<string, string>;
          `,
        },
        {
          name: 'In function args',
          source: dedent`
            function foo(a: Map<string, number>, b: Promise<Map<string, number>>) {}
          `,
          expected: dedent`
            function foo(a: ReadonlyMap<string, number>, b: Promise<ReadonlyMap<string, number>>) {}
          `,
        },
      ])('$name', testFn);
    });

    describe('Records', () => {
      describe('recordStyle: "ReadonlyRecord" (default)', () => {
        // These sources are scripts, which get `Readonly<Record<K, V>>` unless
        // the name is in scope; how it is brought into scope is tested in
        // convert-to-readonly-record-import.test.mts.
        const options = {
          importStyle: 'global',
        } as const satisfies ReadonlyTransformerOptions;

        test.each([
          {
            name: 'Type alias',
            source: dedent`
              type Foo = Record<string, number>
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, number>
            `,
            options,
          },
          {
            name: 'ReadonlyRecord<K, V> is unchanged',
            source: dedent`
              type Foo = ReadonlyRecord<string, number>
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, number>
            `,
            options,
          },
          {
            name: 'Readonly<Record<K, V>> is unified to ReadonlyRecord<K, V>',
            source: dedent`
              type Foo = Readonly<Record<string, number>>
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, number>
            `,
            options,
          },
          {
            name: 'Redundant Readonly<ReadonlyRecord<K, V>> is normalized',
            source: dedent`
              type Foo = Readonly<ReadonlyRecord<string, number>>
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, number>
            `,
            options,
          },
          {
            name: 'Value type is converted recursively',
            source: dedent`
              type Foo = Record<string, number[]>
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, readonly number[]>
            `,
            options,
          },
          {
            name: 'Value type inside Readonly<Record<K, V>> is converted recursively',
            source: dedent`
              type Foo = Readonly<Record<string, number[]>>
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, readonly number[]>
            `,
            options,
          },
          {
            name: 'Value type inside ReadonlyRecord<K, V> is converted recursively',
            source: dedent`
              type Foo = ReadonlyRecord<string, number[]>
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, readonly number[]>
            `,
            options,
          },
          {
            name: 'In type literal member',
            source: dedent`
              type Foo = { a: Record<string, number> }
            `,
            expected: dedent`
              type Foo = Readonly<{ a: ReadonlyRecord<string, number> }>
            `,
            options,
          },
          {
            name: 'In function args',
            source: dedent`
              function foo(a: Record<string, number>, b: Promise<Record<string, number>>) {}
            `,
            expected: dedent`
              function foo(a: ReadonlyRecord<string, number>, b: Promise<ReadonlyRecord<string, number>>) {}
            `,
            options,
          },
          {
            name: 'DeepReadonly<Record<K, V>> is unchanged',
            source: dedent`
              type Foo = DeepReadonly<Record<string, number[]>>
            `,
            expected: dedent`
              type Foo = DeepReadonly<Record<string, number[]>>
            `,
            options,
          },
          {
            name: 'DeepReadonly<ReadonlyRecord<K, V>> is unchanged',
            source: dedent`
              type Foo = DeepReadonly<ReadonlyRecord<string, number>>
            `,
            expected: dedent`
              type Foo = DeepReadonly<ReadonlyRecord<string, number>>
            `,
            options,
          },
          {
            name: 'Record<K, V> under indexed access is kept as is',
            source: dedent`
              type Foo = Record<string, number>[string]
            `,
            expected: dedent`
              type Foo = Record<string, number>[string]
            `,
            options,
          },
          {
            name: 'ReadonlyRecord<K, V> under indexed access is unchanged',
            source: dedent`
              type Foo = ReadonlyRecord<string, number>[string]
            `,
            expected: dedent`
              type Foo = ReadonlyRecord<string, number>[string]
            `,
            options,
          },
        ])('$name', testFn);
      });

      describe('recordStyle: "Readonly<Record>"', () => {
        const options = {
          recordStyle: 'Readonly<Record>',
        } as const satisfies ReadonlyTransformerOptions;

        test.each([
          {
            name: 'Type alias',
            source: dedent`
              type Foo = Record<string, number>
            `,
            expected: dedent`
              type Foo = Readonly<Record<string, number>>
            `,
            options,
          },
          {
            name: 'Readonly<Record<K, V>> is unchanged',
            source: dedent`
              type Foo = Readonly<Record<string, number>>
            `,
            expected: dedent`
              type Foo = Readonly<Record<string, number>>
            `,
            options,
          },
          {
            name: 'ReadonlyRecord<K, V> is unified to Readonly<Record<K, V>>',
            source: dedent`
              type Foo = ReadonlyRecord<string, number>
            `,
            expected: dedent`
              type Foo = Readonly<Record<string, number>>
            `,
            options,
          },
          {
            name: 'Redundant Readonly<ReadonlyRecord<K, V>> is normalized',
            source: dedent`
              type Foo = Readonly<ReadonlyRecord<string, number>>
            `,
            expected: dedent`
              type Foo = Readonly<Record<string, number>>
            `,
            options,
          },
          {
            name: 'Value type is converted recursively',
            source: dedent`
              type Foo = Record<string, string[]>
            `,
            expected: dedent`
              type Foo = Readonly<Record<string, readonly string[]>>
            `,
            options,
          },
          {
            name: 'Value type inside Readonly<Record<K, V>> is converted recursively',
            source: dedent`
              type Foo = Readonly<Record<string, number[]>>
            `,
            expected: dedent`
              type Foo = Readonly<Record<string, readonly number[]>>
            `,
            options,
          },
          {
            name: 'In type literal member',
            source: dedent`
              type Foo = { a: Record<string, number> }
            `,
            expected: dedent`
              type Foo = Readonly<{ a: Readonly<Record<string, number>> }>
            `,
            options,
          },
          {
            name: 'DeepReadonly<Record<K, V>> is unchanged',
            source: dedent`
              type Foo = DeepReadonly<Record<string, number[]>>
            `,
            expected: dedent`
              type Foo = DeepReadonly<Record<string, number[]>>
            `,
            options,
          },
          {
            name: 'DeepReadonly<ReadonlyRecord<K, V>> -> DeepReadonly<Record<K, V>>',
            source: dedent`
              type Foo = DeepReadonly<ReadonlyRecord<string, number>>
            `,
            expected: dedent`
              type Foo = DeepReadonly<Record<string, number>>
            `,
            options,
          },
          {
            name: 'ReadonlyRecord<K, V> under indexed access -> Record<K, V>',
            source: dedent`
              type Foo = ReadonlyRecord<string, number>[string]
            `,
            expected: dedent`
              type Foo = Record<string, number>[string]
            `,
            options,
          },
        ])('$name', testFn);
      });
    });

    describe('Normalize `Readonly` wrappers', () => {
      test.each([
        {
          name: 'Array type wrapped with `Readonly`',
          source: dedent`
            type T = Readonly<1[]>
          `,
          expected: dedent`
            type T = readonly 1[];
          `, // Readonly<T[]> -> readonly T[]
        },
        {
          name: 'Readonly array type wrapped with `Readonly`',
          source: dedent`
            type T = Readonly<readonly 2[]>
          `,
          expected: dedent`
            type T = readonly 2[];
          `, // Readonly<readonly T[]> -> readonly T[]
        },
        {
          name: 'Tuple type wrapped with `Readonly`',
          source: dedent`
            type T = Readonly<[1, 2]>
          `,
          expected: dedent`
            type T = readonly [1, 2];
          `, // Readonly<[T]> -> readonly [T]
        },
        {
          name: 'Readonly tuple type wrapped with `Readonly`',
          source: dedent`
            type T = Readonly<readonly [1, 2, 3]>
          `,
          expected: dedent`
            type T = readonly [1, 2, 3];
          `, // Readonly<readonly [T]> -> readonly [T]
        },
        {
          name: 'Nested Readonly wrapper',
          source: dedent`
            type T = Readonly<Readonly<{ x: 3 }>>
          `,
          expected: dedent`
            type T = Readonly<{ x: 3 }>;
          `, // Readonly<Readonly<T>> -> Readonly<T>
        },
        {
          name: 'Deeply nested Readonly wrapper',
          source: dedent`
            type T = Readonly<Readonly<Readonly<{ x: 2 }>>>
          `,
          expected: dedent`
            type T = Readonly<{ x: 2 }>
          `,
        },
        {
          name: 'Deeply nested Readonly wrapper with array/parens',
          source: dedent`
            type T = Readonly<((Readonly<Readonly<(({ x: 4 })[])>>))>
          `,
          // Readonly<( (Readonly<Readonly<({ x: 4 }[])>>) )>
          // -> Readonly<Readonly<Readonly<({ x: 4 }[])>>>  (remove ParenthesizedTypeNode)
          // -> Readonly<Readonly<({ x: 4 }[])>>            (Readonly<Readonly<T>> -> Readonly<T>)
          // -> Readonly<({ x: 4 }[])>                      (Readonly<Readonly<T>> -> Readonly<T>)
          // -> readonly { x: 4 }[]                         (Readonly<T[]> -> readonly T[])
          expected: dedent`
            type T = readonly Readonly<{ x: 4 }>[]
          `,
        },
        {
          name: 'Intersection within readonly array',
          source: dedent`
            type T = readonly (Readonly<{ x: 1 }> & Readonly<{ y: 2 }>)[];
          `,
          // readonly (Readonly<A> & Readonly<B>)[]
          // -> readonly Readonly<A & B>[] (Inner Intersection Collapse)
          expected: dedent`
            type T = readonly Readonly<{ x: 1 } & { y: 2 }>[]
          `,
        },
        {
          name: 'Union within readonly array',
          source: dedent`
            type T = readonly (Readonly<{ x: 1 }> | Readonly<{ y: 2 }>)[];
          `,
          // readonly (Readonly<A> | Readonly<B>)[]
          // -> readonly Readonly<A | B>[] (Inner Union Collapse)
          expected: dedent`
            type T = readonly Readonly<{ x: 1 } | { y: 2 }>[]
          `,
        },
        {
          name: 'DeepReadonly wrapped with `Readonly`',
          source: dedent`
            type T = Readonly<DeepReadonly<{ a: number[] }>>
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number[] }>
          `, // Readonly<DeepReadonly<T>> -> DeepReadonly<T>
        },
        {
          name: 'Parenthesized DeepReadonly wrapped with `Readonly`',
          source: dedent`
            type T = Readonly<(DeepReadonly<{ a: number[] }>)>
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number[] }>
          `,
        },
        {
          name: 'Generic DeepReadonly wrapped with `Readonly`',
          source: dedent`
            type T<A> = Readonly<DeepReadonly<A>>
          `,
          expected: dedent`
            type T<A> = DeepReadonly<A>
          `,
        },
        {
          name: 'DeepReadonly wrapped with `Readonly` under a custom typeName',
          source: dedent`
            type T = Readonly<DeepRO<{ a: number[] }>>
          `,
          expected: dedent`
            type T = DeepRO<{ a: number[] }>
          `,
          options: { DeepReadonly: { typeName: 'DeepRO' } },
        },
        {
          // `DeepReadonly` is not the configured name here, so it is an
          // ordinary generic and the `Readonly` around it stays.
          name: 'A type named DeepReadonly is not unwrapped under a custom typeName',
          source: dedent`
            type T<A> = Readonly<DeepReadonly<A>>
          `,
          expected: dedent`
            type T<A> = Readonly<DeepReadonly<A>>
          `,
          options: { DeepReadonly: { typeName: 'DeepRO' } },
        },
      ])('$name', testFn);
    });

    describe('Readonly wrapper edge cases', () => {
      test.each([
        {
          name: 'Readonly wrapper on Promise<T[]>',
          source: dedent`
            type Test1 = Readonly<Promise<string[]>>;
            type Test2 = Readonly<Promise<readonly number[]>>
          `,
          expected: dedent`
            type Test1 = Readonly<Promise<readonly string[]>>;
            type Test2 = Readonly<Promise<readonly number[]>>
          `,
        },
        {
          name: 'Readonly wrapper on CustomGeneric<T[]>',
          source: dedent`
            type Wrapper<T> = { data: T };
            type Test3 = Readonly<Wrapper<Map<string, number[]>>>; // Map and Array are not targets
          `,
          expected: dedent`
            type Wrapper<T> = Readonly<{ data: T }>;
            type Test3 = Readonly<Wrapper<ReadonlyMap<string, readonly number[]>>>; // Map and Array are not targets
          `,
        },
        {
          name: 'Nested Readonly simplification with Promise',
          source: dedent`
            type Test4 = Readonly<Readonly<Promise<string[]>>>
          `,
          // Readonly<Readonly<T>> -> Readonly<T>
          expected: dedent`
            type Test4 = Readonly<Promise<readonly string[]>>
          `,
        },
      ])('$name', testFn);
    });

    describe('DeepReadonly', () => {
      test.each([
        {
          name: 'Basic DeepReadonly usage',
          source: dedent`
            type T = DeepReadonly<{ a: number; b: string[] }>
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number; b: string[] }>
          `,
        },
        {
          name: 'DeepReadonly with nested objects',
          source: dedent`
            type T = DeepReadonly<{ a: number; b: { c: string[]; d: number } }>;
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number; b: { c: string[]; d: number } }>;
          `,
        },
        {
          name: 'DeepReadonly with arrays',
          source: dedent`
            type T = DeepReadonly<string[]>
          `,
          expected: dedent`
            type T = readonly string[]
          `,
        },
        {
          name: 'DeepReadonly with nested arrays',
          source: dedent`
            type T = DeepReadonly<string[][]>
          `,
          expected: dedent`
            type T = DeepReadonly<string[][]>
          `,
        },
        {
          name: 'DeepReadonly with Map',
          source: dedent`
            type T = DeepReadonly<Map<string, number[]>>
          `,
          expected: dedent`
            type T = DeepReadonly<ReadonlyMap<string, number[]>>
          `,
        },
        {
          name: 'DeepReadonly with Set',
          source: dedent`
            type T = DeepReadonly<Set<string[]>>
          `,
          expected: dedent`
            type T = DeepReadonly<ReadonlySet<string[]>>
          `,
        },
        {
          name: 'DeepReadonly with redundant Readonly wrapper',
          source: dedent`
            type T = DeepReadonly<Readonly<{ a: number; b: string[] }>>
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number; b: string[] }>
          `,
        },
        {
          name: 'DeepReadonly with redundant readonly array',
          source: dedent`
            type T = DeepReadonly<readonly string[]>
          `,
          expected: dedent`
            type T = readonly string[]
          `,
        },
        {
          name: 'DeepReadonly with redundant readonly properties',
          source: dedent`
            type T = DeepReadonly<{ readonly a: number; readonly b: readonly string[] }>;
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number; b: string[] }>
          `,
        },
        {
          name: 'Nested DeepReadonly',
          source: dedent`
            type T = DeepReadonly<DeepReadonly<{ a: number; b: string[] }>>;
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number; b: string[] }>
          `,
        },
        {
          name: 'DeepReadonly with union types',
          source: dedent`
            type T = DeepReadonly<{ a: number } | { b: string[] }>
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number } | { b: string[] }>;
          `,
        },
        {
          name: 'DeepReadonly with intersection types',
          source: dedent`
            type T = DeepReadonly<{ a: number } & { b: string[] }>
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number } & { b: string[] }>;
          `,
        },
        {
          name: 'DeepReadonly with complex nested structure',
          source: dedent`
            type T = DeepReadonly<{ a: number; b: { c: string[]; d: Map<string, { e: number[] }> } }>;
          `,
          expected: dedent`
            type T = DeepReadonly<{ a: number; b: { c: string[]; d: ReadonlyMap<string, { e: number[] }> } }>;
          `,
        },
        {
          name: 'DeepReadonly in function parameter',
          source: dedent`
            function process<T>(data: DeepReadonly<{ items: T[] }>): T { return data.items[0]; }
          `,
          expected: dedent`
            function process<T>(data: DeepReadonly<{ items: T[] }>): T { return data.items[0]; }
          `,
        },
        {
          name: 'DeepReadonly in function return type',
          source: dedent`
            function getData(): DeepReadonly<{ config: string[]; data: number[] }> { return { config: [], data: [] }; }
          `,
          expected: dedent`
            function getData(): DeepReadonly<{ config: string[]; data: number[] }> { return { config: [], data: [] }; }
          `,
        },
      ])('$name', testFn);
    });
  });

  describe('Arrays', () => {
    test.each([
      {
        name: 'Mutable array types in type alias (non-generic)',
        source: dedent`
          type Foo = number[];
        `,
        expected: dedent`
          type Foo = readonly number[];
        `,
      },
      {
        name: 'Mutable array types in function args (non-generic)',
        source: dedent`
          function foo(a: number[], b: Promise<number[]>) {}
        `,
        expected: dedent`
          function foo(a: readonly number[], b: Promise<readonly number[]>) {}
        `,
      },
      {
        name: 'Array<T> whose element type has a parenthesis inside a string literal type',
        source: dedent`
          type T = Array<(A | '(') | (B)>;
        `,
        expected: dedent`
          type T = readonly ((A | '(') | (B))[];
        `,
      },
      {
        name: 'Array<T> whose element type has a parenthesis inside a comment',
        source: dedent`
          type T = Array<(A | /* ( */ C) | (B)>;
        `,
        expected: dedent`
          type T = readonly ((A | /* ( */ C) | (B))[];
        `,
      },
      {
        name: 'Array<T> whose element type has a parenthesis inside a template literal type',
        source: dedent`
          type T = Array<(\`(\${A}\` | C) | (B)>;
        `,
        expected: dedent`
          type T = readonly ((\`(\${A}\` | C) | (B))[];
        `,
      },
      {
        name: 'Mutable array types in function args (generic)',
        source: dedent`
          function foo(a: Array<number>, b: Promise<Array<number>>) {}
        `,
        expected: dedent`
          function foo(a: readonly number[], b: Promise<readonly number[]>) {}
        `,
      },
      {
        name: 'Mutable array types in interface',
        source: dedent`
          interface SimpleInterface {
            a: number[];
          }
        `,
        expected: dedent`
          interface SimpleInterface {
            readonly a: readonly number[];
          }
        `,
      },
      {
        name: 'Mutable nested array types (non-generic)',
        source: dedent`
          function foo(a: number[][], b: Promise<number[][]>) {}
        `,
        expected: dedent`
          function foo(a: readonly (readonly number[])[], b: Promise<readonly (readonly number[])[]>) {}
        `,
      },
      {
        name: 'Mutable nested array types (generic)',
        source: dedent`
          function foo(a: Array<Array<number>>, b: Promise<Array<Array<number>>>) {}
        `,
        expected: dedent`
          function foo(a: readonly (readonly number[])[], b: Promise<readonly (readonly number[])[]>) {}
        `,
      },
      {
        name: 'Mutable nested array types (generic & non-generic combined)',
        source: dedent`
          function foo(a: Array<number[]>, b: Promise<Array<number>[]>) {}
        `,
        expected: dedent`
          function foo(a: readonly (readonly number[])[], b: Promise<readonly (readonly number[])[]>) {}
        `,
      },
      {
        name: 'Mutable nested array types (readonly & non-readonly combined)',
        source: dedent`
          function foo(a: readonly number[][], b: Promise<  (readonly number[])[]>) {}
        `,
        expected: dedent`
          function foo(a: readonly (readonly number[])[], b: Promise<readonly (readonly number[])[]>) {}
        `,
      },
      {
        name: 'Mutable arrays nested within objects',
        source: dedent`
          function foo(
              a: { p: number[] }[],
              b: Promise<number[][]>
          ) {}
        `,
        expected: dedent`
          function foo(
            a: readonly Readonly<{ p: readonly number[] }>[],
            b: Promise<readonly (readonly number[])[]>
          ) {}
        `,
      },
      {
        name: 'No type annotations',
        source: dedent`
          const foo = [1, 2, 3];
          function bar(param = [1, 2, 3]) {}
        `,
        expected: dedent`
          const foo = [1, 2, 3];
          function bar(param = [1, 2, 3]) {}
        `,
      },
      {
        name: 'Local types within function',
        source: dedent`
          function foo() {
            type Foo = ReadonlyArray<string>;
            type Bar = Array<string>;
          }
        `,
        expected: dedent`
          function foo() {
            type Foo = readonly string[];
            type Bar = readonly string[];
          }
        `,
      },
      {
        name: 'Mutable variable declarations (generic)',
        source: dedent`
          const foo: Array<string> = []
        `,
        expected: dedent`
          const foo: readonly string[] = []
        `,
      },
      {
        name: 'Mutable variable declarations (non-generic)',
        source: dedent`
          const foo: string[] = []
        `,
        expected: dedent`
          const foo: readonly string[] = []
        `,
      },
      {
        name: 'Readonly variable declarations (generic)',
        source: dedent`
          const foo: ReadonlyArray<string> = []
        `,
        expected: dedent`
          const foo: readonly string[] = []
        `,
      },
      {
        name: 'Readonly variable declarations (non-generic)',
        source: dedent`
          const foo: readonly string[] = []
        `,
        expected: dedent`
          const foo: readonly string[] = []
        `,
      },
      {
        name: 'No type annotation',
        source: dedent`
          const foo = []
        `,
        expected: dedent`
          const foo = []
        `,
      },
      {
        name: 'No type annotation with as const',
        source: dedent`
          const numbers = [1, 2, 3] as const
        `,
        expected: dedent`
          const numbers = [1, 2, 3] as const
        `,
      },
    ])('$name', testFn);
  });

  describe('Tuples', () => {
    test.each([
      {
        name: 'Mutable tuples in type alias',
        source: dedent`
          type Foo = [string, string]
        `,
        expected: dedent`
          type Foo = readonly [string, string]
        `,
      },
      {
        name: 'Variable declaration with type annotation',
        source: dedent`
          const foo: [string, string] = [foo, bar];
        `,
        expected: dedent`
          const foo: readonly [string, string] = [foo, bar];
        `,
      },
      {
        name: 'Variable declaration without type annotation',
        source: dedent`
          const foo = [foo, bar];
        `,
        expected: dedent`
          const foo = [foo, bar];
        `,
      },
      {
        name: 'Type assertion with as',
        source: dedent`
          const foo = [foo, bar] as [string, string];
        `,
        expected: dedent`
          const foo = [foo, bar] as readonly [string, string];
        `,
      },
      {
        name: 'Satisfies operator',
        source: dedent`
          const foo = [foo, bar] satisfies [string, string];
        `,
        expected: dedent`
          const foo = [foo, bar] satisfies readonly [string, string];
        `,
      },
      {
        name: 'Nested mutable tuple',
        source: dedent`
          const foo = (tuple: [number, string, [number[], { x: string }]]) => {
            console.log(tuple);
          }
        `,
        expected: dedent`
          const foo = (tuple: readonly [number, string, readonly [readonly number[], Readonly<{ x: string }>]]) => {
            console.log(tuple);
          }
        `,
      },
      {
        name: 'Already readonly tuple',
        source: dedent`
          const foo = (tuple: readonly [number, string, readonly [number, string]]) => {
            console.log(tuple);
          }
        `,
        expected: dedent`
          const foo = (tuple: readonly [number, string, readonly [number, string]]) => {
            console.log(tuple);
          }
        `,
      },
      {
        name: 'Tuple with optional element',
        source: dedent`
          type OptionalTuple = [string, number?]
        `,
        expected: dedent`
          type OptionalTuple = readonly [string, number?]
        `,
      },
    ])('$name', testFn);

    describe('Conditional type union-distribution-guard idiom', () => {
      test.each([
        {
          name: 'Single-element tuples in check and extends positions are left as-is',
          source: dedent`
            type TypeExtends<A, B> = [A] extends [B] ? true : false;
          `,
          expected: dedent`
            type TypeExtends<A, B> = [A] extends [B] ? true : false;
          `,
        },
        {
          name: 'Multi-element guard tuples are left as-is',
          source: dedent`
            type Eq<A, B> = [A, B] extends [B, A] ? true : false;
          `,
          expected: dedent`
            type Eq<A, B> = [A, B] extends [B, A] ? true : false;
          `,
        },
        {
          name: 'Tuples in true/false branches are still converted',
          source: dedent`
            type T<A> = [A] extends [string] ? [A, A] : [number];
          `,
          expected: dedent`
            type T<A> = [A] extends [string] ? readonly [A, A] : readonly [number];
          `,
        },
        {
          name: 'Arrays in check and extends positions are left as-is',
          source: dedent`
            type ArrayExtends<A, B> = A[] extends B[] ? true : false;
          `,
          expected: dedent`
            type ArrayExtends<A, B> = A[] extends B[] ? true : false;
          `,
        },
        {
          name: 'Arrays in true/false branches are still converted',
          source: dedent`
            type T<A> = A[] extends string[] ? A[] : number[];
          `,
          expected: dedent`
            type T<A> = A[] extends string[] ? readonly A[] : readonly number[];
          `,
        },
      ])('$name', testFn);
    });

    describe('Rest types', () => {
      test.each([
        {
          name: 'Tuple with rest element',
          source: dedent`
            type RestTuple = [string, ...number[]]
          `,
          expected: dedent`
            type RestTuple = readonly [string, ...number[]];
          `,
        },
        {
          name: 'Tuple with rest element nested',
          source: dedent`
            type RestTuple = [string, ...[boolean, ...number[]]];
          `,
          expected: dedent`
            type RestTuple = readonly [string, ...[boolean, ...number[]]];
          `,
        },
        {
          name: 'Tuple with rest element nested (already readonly)',
          source: dedent`
            type RestTuple = readonly [string, ...readonly [boolean, ...readonly number[]]];
          `,
          expected: dedent`
            type RestTuple = readonly [string, ...[boolean, ...number[]]];
          `,
        },
        {
          name: 'Tuple with optional and rest elements',
          source: dedent`
            type OptionalRestTuple = [string?, ...Map<string, number>[]];
          `,
          expected: dedent`
            type OptionalRestTuple = readonly [string?, ...ReadonlyMap<string, number>[]];
          `,
        },
      ])('$name', testFn);
    });

    describe('Named tuples', () => {
      test.each([
        {
          name: 'Named tuples',
          source: dedent`
            type T = [names: string[], values: number[]];
          `,
          expected: dedent`
            type T = readonly [names: readonly string[], values: readonly number[]];
          `,
        },
        {
          name: 'NamedTupleMember with "mut_" prefix',
          source: dedent`
            type T = [names: string[], mut_values: number[]];
          `,
          expected: dedent`
            type T = readonly [names: readonly string[], mut_values: number[]];
          `,
        },
      ])('$name', testFn);
    });
  });

  describe('TypeOperators', () => {
    test.each([
      {
        name: 'Keyof type operator',
        source: dedent`
          type Foo = keyof { a: number[]; b: string[] };
        `,
        expected: dedent`
          type Foo = keyof Readonly<{ a: readonly number[]; b: readonly string[] }>;
        `,
      },
      {
        name: 'Readonly type operator on nested array',
        source: dedent`
          type Foo = readonly number[][]
        `,
        expected: dedent`
          type Foo = readonly (readonly number[])[]
        `,
      },
      {
        name: 'Keyof type operator under DeepReadonly',
        source: dedent`
          type Foo = DeepReadonly<{ key: keyof A; keys: (keyof A)[] }>;
        `,
        expected: dedent`
          type Foo = DeepReadonly<{ key: keyof A; keys: (keyof A)[] }>;
        `,
      },
      {
        name: 'The operand of a keyof under DeepReadonly is converted by itself',
        source: dedent`
          type Foo = DeepReadonly<{ key: keyof { a: number[] } }>;
        `,
        expected: dedent`
          type Foo = DeepReadonly<{ key: keyof Readonly<{ a: readonly number[] }> }>;
        `,
      },
      {
        name: 'Keyof type operator inside the object of an indexed access',
        source: dedent`
          type Foo = Pick<A, keyof B>['x'];
          type Bar = (keyof A)[number];
        `,
        expected: dedent`
          type Foo = Pick<A, keyof B>['x'];
          type Bar = (keyof A)[number];
        `,
      },
      {
        name: 'unique symbol under DeepReadonly',
        source: dedent`
          type Foo = DeepReadonly<{ readonly tag: unique symbol }>;
        `,
        expected: dedent`
          type Foo = DeepReadonly<{ readonly tag: unique symbol }>;
        `,
      },
    ])('$name', testFn);
  });

  describe('Type literals', () => {
    test.each([
      {
        name: 'Type literal with one readonly member (unchanged)',
        source: dedent`
          type T = { readonly a: number; b: string }
        `,
        expected: dedent`
          type T = Readonly<{ a: number; b: string }>
        `,
      },
      {
        name: 'Type literal with no readonly members',
        source: dedent`
          type T = { a: number; b: string }
        `,
        expected: dedent`
          type T = Readonly<{ a: number; b: string }>
        `,
      },
      {
        name: 'Type literal with all members readonly (normalized)',
        source: dedent`
          type T = { readonly a: number; readonly b: string }
        `,
        // All members readonly -> Normalized to Readonly<{...}> (inner readonly removed)
        expected: dedent`
          type T = Readonly<{ a: number; b: string }>
        `,
      },
      {
        name: 'Readonly type literal (canonical form, unchanged)',
        source: dedent`
          type T = Readonly<{ a: number; b: string }>
        `,
        expected: dedent`
          type T = Readonly<{ a: number; b: string }>;
        `, // Unchanged (already canonical form)
      },
      {
        name: 'In function args',
        source: dedent`
          function foo(a: { p: number[], readonly q: boolean[] }) {}
        `,
        expected: dedent`
          function foo(a: Readonly<{ p: readonly number[], q: readonly boolean[] }>) {}
        `,
      },
      {
        name: 'Nested, in function args',
        source: dedent`
          function foo(a: { readonly p: string[], q: bigint[] }[]) {}
        `,
        expected: dedent`
          function foo(a: readonly Readonly<{ p: readonly string[], q: readonly bigint[] }>[]) {}
        `,
      },
      {
        name: 'In type alias',
        source: dedent`
          type TypeAlias = {
            a: number[]
          };
        `,
        expected: dedent`
          type TypeAlias = Readonly<{
            a: readonly number[]
          }>;
        `,
      },
      {
        name: 'Type literals without readonly modifiers',
        source: dedent`
          let foo: {
            a: number,
            b: ReadonlyArray<string>,
            c: () => string,
            d: { readonly [key: string]: string[] },
            [key: string]: string[],
            readonly e: {
              a: number,
              b: ReadonlyArray<string>,
              c: () => string,
              d: { readonly [key: string]: string[] },
              [key: string]: string[],
            }
          };
        `,
        expected: dedent`
          let foo: Readonly<{
            a: number,
            b: readonly string[],
            c: () => string,
            d: Readonly<{ [key: string]: readonly string[] }>,
            [key: string]: readonly string[],
            e: Readonly<{
              a: number,
              b: readonly string[],
              c: () => string,
              d: Readonly<{ [key: string]: readonly string[] }>,
              [key: string]: readonly string[],
            }>
          }>;
        `,
      },
      {
        name: 'Type literal elements with a readonly modifier in an array',
        source: dedent`
          type foo = ReadonlyArray<{ readonly type: string, readonly code: string }>;
        `,
        expected: dedent`
          type foo = readonly Readonly<{ type: string, code: string }>[];
        `,
      },
      {
        name: 'Type literals with readonly on members',
        source: dedent`
          let foo: {
            readonly a: number,
            readonly b: ReadonlyArray<string>,
            readonly c: () => string,
            readonly d: { readonly [key: string]: string[] },
            readonly [key: string]: string[]
          };
        `,
        expected: dedent`
          let foo: Readonly<{
            a: number,
            b: readonly string[],
            c: () => string,
            d: Readonly<{ [key: string]: readonly string[] }>,
            [key: string]: readonly string[]
          }>;
        `,
      },
      {
        name: 'Empty type literal',
        source: dedent`
          type foo = {};
          type bar = Readonly<{}>;
          type baz = "aaa" & {};

          type Fn = (key: K | (WidenLiteral<K> & {})) => Optional<V>;
        `,
        expected: dedent`
          type foo = {};
          type bar = Readonly<{}>;
          type baz = "aaa" & {};

          type Fn = (key: K | (WidenLiteral<K> & {})) => Optional<V>;
        `,
      },
      {
        name: 'Empty type literal with ignoreEmptyObjectTypes = false',
        source: dedent`
          type foo = {};
          type bar = Readonly<{}>;
        `,
        expected: dedent`
          type foo = Readonly<{}>;
          type bar = Readonly<{}>;
        `,
        options: {
          ignoreEmptyObjectTypes: false,
        },
      },
    ])('$name', testFn);
  });

  describe('Index signatures', () => {
    test.each([
      {
        name: 'Index signature with array value',
        source: dedent`
          interface Foo {
            [key: string]: string[]
          }
        `,
        expected: dedent`
          interface Foo {
            readonly [key: string]: readonly string[]
          }
        `,
      },
      {
        name: 'Index signature with readonly key modifier',
        source: dedent`
          interface Bar {
            readonly [key: string]: string[]
          }
        `,
        expected: dedent`
          interface Bar {
            readonly [key: string]: readonly string[]
          }
        `,
      },
      {
        name: 'Index signature with readonly key and mutable object value',
        source: dedent`
          interface Foo {
            readonly [key: string]: {
              a: Array<string>;
              readonly b: Promise<Array<string>>;
            };
          }
        `,
        expected: dedent`
          interface Foo {
            readonly [key: string]: Readonly<{
              a: readonly string[];
              b: Promise<readonly string[]>;
            }>;
          }
        `,
      },
      {
        name: 'Index signature in type alias',
        source: dedent`
          type Foo = {
            readonly [key: string]: string[]
          }
        `,
        expected: dedent`
          type Foo = Readonly<{
            [key: string]: readonly string[]
          }>
        `,
      },
      {
        name: 'Nested index signature in interface',
        source: dedent`
          interface NestedIndexSignatureInterface {
            [key: string]: {
              [subkey: string]: string[]
            }
          }
        `,
        expected: dedent`
          interface NestedIndexSignatureInterface {
            readonly [key: string]: Readonly<{
              [subkey: string]: readonly string[]
            }>
          }
        `,
      },
      {
        name: 'Nested index signature in type alias',
        source: dedent`
          type NestedIndexSignatureTypeAlias = {
            [key: string]: {
              [subkey: string]: string[]
            }
          }
        `,
        expected: dedent`
          type NestedIndexSignatureTypeAlias = Readonly<{
            [key: string]: Readonly<{
              [subkey: string]: readonly string[]
            }>
          }>
        `,
      },
      {
        name: 'Variable declaration with index signature type',
        source: dedent`
          let foo: { readonly [key: string]: number }
        `,
        expected: dedent`
          let foo: Readonly<{ [key: string]: number }>
        `,
      },
    ])('$name', testFn);
  });

  describe('Mapped types', () => {
    test.each([
      {
        name: 'Mapped type in type alias',
        source: dedent`
          type T = { [key in string]: number[] }
        `,
        expected: dedent`
          type T = Readonly<{ [key in string]: readonly number[] }>
        `,
      },
      {
        name: 'Mapped type in type alias (PlusToken)',
        source: dedent`
          type T = {+readonly [key in string]: number[] }
        `,
        expected: dedent`
          type T = Readonly<{ [key in string]: readonly number[] }>
        `,
      },
      {
        name: 'Mapped type in type alias (MinusToken)',
        source: dedent`
          type T = { -readonly [key in string]-?: number[] }
        `,
        expected: dedent`
          type T = Readonly<{ [key in string]-?: readonly number[] }>
        `,
      },
      {
        name: 'Mapped type in type alias (ReadonlyKeyword)',
        source: dedent`
          type T = { readonly [key in string]?: number[] }
        `,
        expected: dedent`
          type T = Readonly<{ [key in string]?: readonly number[] }>
        `,
      },
      {
        name: 'Mapped type in function arguments with readonly',
        source: dedent`
          const func = (x: { readonly [key in string]: number[] }) => {}
        `,
        expected: dedent`
          const func = (x: Readonly<{ [key in string]: readonly number[] }>) => {}
        `,
      },
      {
        name: 'Mapped type in function arguments without readonly',
        source: dedent`
          const func = (x: { [key in string]: number[] }) => {}
        `,
        expected: dedent`
          const func = (x: Readonly<{ [key in string]: readonly number[] }>) => {}
        `,
      },
      {
        name: 'Mapped type in function arguments with Readonly<*>',
        source: dedent`
          const func = (x: Readonly<{ [key in string]: readonly number[] }>) => {}
        `,
        expected: dedent`
          const func = (x: Readonly<{ [key in string]: readonly number[] }>) => {}
        `,
      },
    ])('$name', testFn);
  });

  describe('Interfaces', () => {
    test.each([
      {
        name: 'Mutable & readonly properties',
        source: dedent`
          interface Foo {
            bar: Array<string>;
            readonly baz: Promise<string[]>;
          }
        `,
        expected: dedent`
          interface Foo {
            readonly bar: readonly string[];
            readonly baz: Promise<readonly string[]>;
          }
        `,
      },
      {
        name: 'Interface with various readonly members',
        source: dedent`
          interface Foo {
            readonly a: number,
            readonly b: ReadonlyArray<string>,
            readonly c: () => string,
            readonly d: { readonly [key: string]: string[] },
            readonly [key: string]: string[],
          }
        `,
        expected: dedent`
          interface Foo {
            readonly a: number,
            readonly b: readonly string[],
            readonly c: () => string,
            readonly d: Readonly<{ [key: string]: readonly string[] }>,
            readonly [key: string]: readonly string[],
          }
        `,
      },
      {
        name: 'Interface with nested readonly members',
        source: dedent`
          interface Foo {
            readonly a: number,
            readonly b: ReadonlyArray<string>,
            readonly c: () => string,
            readonly d: { readonly [key: string]: readonly string[] },
            readonly [key: string]: readonly string[],
            readonly e: {
              readonly a: number,
              readonly b: ReadonlyArray<string>,
              readonly c: () => string,
              readonly d: { readonly [key: string]: readonly string[] },
              readonly [key: string]: readonly string[],
            }
          }
        `,
        expected: dedent`
          interface Foo {
            readonly a: number,
            readonly b: readonly string[],
            readonly c: () => string,
            readonly d: Readonly<{ [key: string]: readonly string[] }>,
            readonly [key: string]: readonly string[],
            readonly e: Readonly<{
              a: number,
              b: readonly string[],
              c: () => string,
              d: Readonly<{ [key: string]: readonly string[] }>,
              [key: string]: readonly string[],
            }>
          }
        `,
      },
      {
        name: 'Interface with nested non-readonly members',
        source: dedent`
          interface Foo {
            a: number,
            b: ReadonlyArray<string>,
            c: () => string,
            d: { [key: string]: string[] },
            [key: string]: string[],
            e: {
              a: number,
              b: ReadonlyArray<string>,
              c: () => string,
              d: { [key: string]: string[] },
              [key: string]: string[],
            }
          }
        `,
        expected: dedent`
          interface Foo {
            readonly a: number,
            readonly b: readonly string[],
            readonly c: () => string,
            readonly d: Readonly<{ [key: string]: readonly string[] }>,
            readonly [key: string]: readonly string[],
            readonly e: Readonly<{
              a: number,
              b: readonly string[],
              c: () => string,
              d: Readonly<{ [key: string]: readonly string[] }>,
              [key: string]: readonly string[],
            }>
          }
        `,
      },
      {
        name: 'Interface with call signatures and method signatures',
        source: dedent`
          interface Foo {
            (): void;
            foo(): void;
          }
        `,
        expected: dedent`
          interface Foo {
            (): void;
            foo(): void;
          }
        `,
      },
      {
        name: 'Interface extends clause',
        source: dedent`
          interface Foo extends Box<[X[]]> {}
        `,
        expected: dedent`
          interface Foo extends Box<readonly [readonly X[]]> {}
        `,
      },
      {
        name: 'Interface multiple extends',
        source: dedent`
          interface A { a: string[]; }
          interface B { b: number[]; }
          interface C extends A, B { c: boolean[]; }
        `,
        expected: dedent`
          interface A { readonly a: readonly string[]; }
          interface B { readonly b: readonly number[]; }
          interface C extends A, B { readonly c: readonly boolean[]; }
        `,
      },
      {
        name: 'Interface with call/construct signatures',
        source: dedent`
          interface CallableConstructable {
            (arg: number[]): string[];
            new (arg: Map<string, number>): Set<boolean[]>;
            prop: string[];
          }
        `,
        expected: dedent`
          interface CallableConstructable {
            (arg: readonly number[]): readonly string[];
            new (arg: ReadonlyMap<string, number>): ReadonlySet<readonly boolean[]>;
            readonly prop: readonly string[];
          }
        `,
      },

      {
        name: 'Symbol',
        source: dedent`
          interface FileSystemDirectoryHandle {
            [Symbol.asyncIterator](): FileSystemDirectoryHandleAsyncIterator<[string, FileSystemHandle]>;
            entries(): FileSystemDirectoryHandleAsyncIterator<[string, FileSystemHandle]>;
            keys(): FileSystemDirectoryHandleAsyncIterator<string>;
            values(): FileSystemDirectoryHandleAsyncIterator<FileSystemHandle>;
          }
        `,
        expected: dedent`
          interface FileSystemDirectoryHandle {
            [Symbol.asyncIterator](): FileSystemDirectoryHandleAsyncIterator<readonly [string, FileSystemHandle]>;
            entries(): FileSystemDirectoryHandleAsyncIterator<readonly [string, FileSystemHandle]>;
            keys(): FileSystemDirectoryHandleAsyncIterator<string>;
            values(): FileSystemDirectoryHandleAsyncIterator<FileSystemHandle>;
          }
        `,
      },
    ])('$name', testFn);
  });

  describe('Classes', () => {
    describe('Property declarations', () => {
      test.each([
        {
          name: 'Basic property types',
          source: dedent`
            class Foo {
              a: number[];
              b: Array<string>;
              c: readonly boolean[];
              d: ReadonlyArray<bigint>;
            }
          `,
          expected: dedent`
            class Foo {
              readonly a: readonly number[];
              readonly b: readonly string[];
              readonly c: readonly boolean[];
              readonly d: readonly bigint[];
            }
          `,
        },
        {
          name: 'Properties with various modifiers',
          source: dedent`
            class Klass {
              foo: number;
              private bar: number;
              static baz: number;
              protected static qux: number;
            }
          `,
          expected: dedent`
            class Klass {
              readonly foo: number;
              private readonly bar: number;
              static readonly baz: number;
              protected static readonly qux: number;
            }
          `,
        },
        {
          name: 'Static property',
          source: dedent`
            class Foo {
              static a: number[];
            }
          `,
          expected: dedent`
            class Foo {
              static readonly a: readonly number[];
            }
          `,
        },
        {
          name: 'Class private identifier field',
          source: dedent`
            class HashField {
              #data: string[] = [];
              getData() { return this.#data; }
            }
          `,
          expected: dedent`
            class HashField {
              readonly #data: readonly string[] = [];
              getData() { return this.#data; }
            }
          `,
        },
      ])('$name', testFn);
    });

    describe('Methods', () => {
      test.each([
        {
          name: 'Mutable arrays in class method body',
          source: dedent`
            class Foo {
              a() {
                const b: number[] = [];
                console.log(b);
              }
            }
          `,
          expected: dedent`
            class Foo {
              a() {
                const b: readonly number[] = [];
                console.log(b);
              }
            }
          `,
        },
        {
          name: 'Mutable arrays in class method parameters',
          source: dedent`
            class Foo {
              a(s: string[], p: { x: number }) {}
            }
          `,
          expected: dedent`
            class Foo {
              a(s: readonly string[], p: Readonly<{ x: number }>) {}
            }
          `,
        },
        {
          name: 'Getter and Setter types',
          source: dedent`
            class Foo {
              get a(): number[] { return []; }
              set a(s: string[], p: { x: number }) {}
            }
          `,
          expected: dedent`
            class Foo {
              get a(): readonly number[] { return []; }
              set a(s: readonly string[], p: Readonly<{ x: number }>) {}
            }
          `,
        },
        {
          name: 'Class static method return/params',
          source: dedent`
            class Util {
              static process(data: Map<string, number[]>): Set<string>[] { return []; }
            }
          `,
          expected: dedent`
            class Util {
              static process(data: ReadonlyMap<string, readonly number[]>): readonly ReadonlySet<string>[] { return []; }
            }
          `,
        },
        {
          name: 'Class method with "mut_" prefix in name',
          source: dedent`
            class Util {
              #mut_getMutableMap(): Map<K, V> {

              }
            }
          `,
          expected: dedent`
            class Util {
              #mut_getMutableMap(): Map<K, V> {

              }
            }
          `,
        },
        {
          name: 'Static method with "mut_" prefix',
          source: dedent`
            class Util {
              static mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              static mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
        },
        {
          name: 'Getter with "mut_" prefix',
          source: dedent`
            class Util {
              get mut_mutableData(): string[] {
                return [];
              }
            }
          `,
          expected: dedent`
            class Util {
              get mut_mutableData(): string[] {
                return [];
              }
            }
          `,
        },
        {
          name: 'Setter with "mut_" prefix',
          source: dedent`
            class Util {
              set mut_mutableData(value: string[]) {
                // do something
              }
            }
          `,
          expected: dedent`
            class Util {
              set mut_mutableData(value: string[]) {
                // do something
              }
            }
          `,
        },
        {
          name: 'Async method with "mut_" prefix',
          source: dedent`
            class Util {
              async mut_fetchMutableData(): Promise<Map<string, unknown>> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              async mut_fetchMutableData(): Promise<Map<string, unknown>> {
                return new Map();
              }
            }
          `,
        },
        {
          name: 'Static async method with "mut_" prefix',
          source: dedent`
            class Util {
              static async mut_fetchMutableData(): Promise<Map<string, unknown>> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              static async mut_fetchMutableData(): Promise<Map<string, unknown>> {
                return new Map();
              }
            }
          `,
        },
        {
          name: 'Private method with "mut_" prefix',
          source: dedent`
            class Util {
              private mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              private mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
        },
        {
          name: 'Protected method with "mut_" prefix',
          source: dedent`
            class Util {
              protected mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              protected mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
        },
        {
          name: 'Method with "_mut_" prefix',
          source: dedent`
            class Util {
              _mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              _mut_getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          options: { mutablePropertyPrefixes: ['_mut_'] },
        },
        {
          name: 'Method with "draft" prefix',
          source: dedent`
            class Util {
              draftGetMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              draftGetMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          options: { mutablePropertyPrefixes: ['draft'] },
        },
        {
          name: 'Method without mut_ prefix should be transformed',
          source: dedent`
            class Util {
              getMutableMap(): Map<K, V> {
                return new Map();
              }
            }
          `,
          expected: dedent`
            class Util {
              getMutableMap(): ReadonlyMap<K, V> {
                return new Map();
              }
            }
          `,
        },
      ])('$name', testFn);
    });

    describe('Parameter properties', () => {
      test.each([
        {
          name: 'Non-readonly class parameter properties',
          source: dedent`
            class Klass {
              constructor (
                prop: string,
                public publicProp: string,
                protected protectedProp: string,
                private privateProp: string,
              ) { }
            }
          `,
          expected: dedent`
            class Klass {
              constructor (
                prop: string,
                public readonly publicProp: string,
                protected readonly protectedProp: string,
                private readonly privateProp: string,
              ) { }
            }
          `,
        },
        {
          name: 'Already readonly class parameter properties',
          source: dedent`
            class Klass {
              constructor (
                readonly prop: string,
                public readonly publicProp: string,
                protected readonly protectedProp: string,
                private readonly privateProp: string,
              ) { }
            }
          `,
          expected: dedent`
            class Klass {
              constructor (
                readonly prop: string,
                public readonly publicProp: string,
                protected readonly protectedProp: string,
                private readonly privateProp: string,
              ) { }
            }
          `,
        },
        {
          name: 'Object or array parameter properties',
          source: dedent`
            class Klass {
              constructor (
                prop: string,
                public publicProp: Array<string>,
                protected protectedProp: { a: string },
                private privateProp: string[],
              ) { }
            }
          `,
          expected: dedent`
            class Klass {
              constructor (
                prop: string,
                public readonly publicProp: readonly string[],
                protected readonly protectedProp: Readonly<{ a: string }>,
                private readonly privateProp: readonly string[],
              ) { }
            }
          `,
        },
      ])('$name', testFn);
    });

    describe('Index signature', () => {
      test.each([
        {
          name: 'Index signature in class',
          source: dedent`
            class Klass {
              [key: string]: string[]
            }
          `,
          expected: dedent`
            class Klass {
              readonly [key: string]: readonly string[]
            }
          `,
        },
        {
          name: 'Class with property and index signature',
          source: dedent`
            class Klass {
              x: number[] = [];
              [key: string]: string[] | number[]
            }
          `,
          expected: dedent`
            class Klass {
              readonly x: readonly number[] = [];
              readonly [key: string]: readonly string[] | readonly number[]
            }
          `,
        },
      ])('$name', testFn);
    });

    describe('Type Assertions in Initializers', () => {
      test.each([
        {
          name: 'Type Assertions in Property Initializers',
          source: dedent`
            class Foo {
              a: number[] = [] as number[];
              b: Array<string> = [] as Array<string>;
              c: readonly boolean[] = [] as readonly boolean[];
              d: ReadonlyArray<bigint> = [] as ReadonlyArray<bigint>;
            }
          `,
          expected: dedent`
            class Foo {
              readonly a: readonly number[] = [] as readonly number[];
              readonly b: readonly string[] = [] as readonly string[];
              readonly c: readonly boolean[] = [] as readonly boolean[];
              readonly d: readonly bigint[] = [] as readonly bigint[];
            }
          `,
        },
      ])('$name', testFn);
    });
  });

  describe('Functions', () => {
    describe('Spread syntax (Rest parameters)', () => {
      test.each([
        {
          name: 'Rest parameter with explicit ReadonlyArray type',
          source: dedent`
            function foo(...a: ReadonlyArray<number>) {}
          `,
          expected: dedent`
            function foo(...a: readonly number[]) {}
          `,
        },
        {
          name: 'Rest parameter with explicit readonly array type',
          source: dedent`
            const foo = (...a: readonly number[]) => {}
          `,
          expected: dedent`
            const foo = (...a: readonly number[]) => {}
          `,
        },
        {
          name: 'Rest parameter with mutable array type',
          source: dedent`
            const foo = (...a: unknown[]) => {}
          `,
          expected: dedent`
            const foo = (...a: readonly unknown[]) => {}
          `,
        },
        {
          name: 'Rest parameter with Readonly',
          source: dedent`
            const foo = (...a: Readonly<unknown[]>) => {}
          `,
          expected: dedent`
            const foo = (...a: readonly unknown[]) => {}
          `,
        },
      ])('$name', testFn);
    });

    describe('Return types', () => {
      test.each([
        {
          name: 'Mutable return types (function declaration)',
          source: dedent`
            declare function f1(...numbers: ReadonlyArray<number>): Array<number>;
            declare function f2(...numbers: readonly number[]): number[];
            declare function f3(...numbers: ReadonlyArray<number>): Promise<Array<number>>;
            declare function f4(...numbers: number[]): Promise<number[]>;
            declare function f5(...numbers: Array<number>): Promise<Foo<Array<number>>>;
            declare function f6(...numbers: Readonly<number[]>): Promise<Foo<number[]>>;
          `,
          expected: dedent`
            declare function f1(...numbers: readonly number[]): readonly number[];
            declare function f2(...numbers: readonly number[]): readonly number[];
            declare function f3(...numbers: readonly number[]): Promise<readonly number[]>;
            declare function f4(...numbers: readonly number[]): Promise<readonly number[]>;
            declare function f5(...numbers: readonly number[]): Promise<Foo<readonly number[]>>;
            declare function f6(...numbers: readonly number[]): Promise<Foo<readonly number[]>>;
          `,
        },
        {
          name: 'Mutable return types (function expression)',
          source: dedent`
            const foo = (...numbers: ReadonlyArray<number>): Array<number> => {}
            const bar = (...numbers: readonly number[]): number[] => {}
          `,
          expected: dedent`
            const foo = (...numbers: readonly number[]): readonly number[] => {}
            const bar = (...numbers: readonly number[]): readonly number[] => {}
          `,
        },
        {
          name: 'Mutable return types (class method)',
          source: dedent`
            class Foo {
              foo(...numbers: ReadonlyArray<number>): Array<number> {}
            }
            class Bar {
              foo(...numbers: number[]): number[] {}
            }
          `,
          expected: dedent`
            class Foo {
              foo(...numbers: readonly number[]): readonly number[] {}
            }
            class Bar {
              foo(...numbers: readonly number[]): readonly number[] {}
            }
          `,
        },
        {
          name: 'Mutable return types (intersection)',
          source: dedent`
            declare function foo(...numbers: ReadonlyArray<number>): { readonly a: Array<number> } & { readonly b: string[] }
          `,
          expected: dedent`
            declare function foo(...numbers: readonly number[]): Readonly<{ a: readonly number[] } & { b: readonly string[] }>
          `,
        },
        {
          name: 'Mutable return types (union)',
          source: dedent`
            declare function foo(...numbers: ReadonlyArray<number>): { readonly a: Array<number> } | { readonly b: string[] }
          `,
          expected: dedent`
            declare function foo(...numbers: readonly number[]): Readonly<{ a: readonly number[] } | { b: readonly string[] }>
          `,
        },
        {
          name: 'Mutable return types (wrapped in another type)',
          source: dedent`
            type Foo<T> = { readonly x: T; };
            declare function func1(...numbers: ReadonlyArray<number>): Promise<Foo<Array<number>>>
            declare function func2(...numbers: ReadonlyArray<number>): Promise<Foo<number[]>>
          `,
          expected: dedent`
            type Foo<T> = Readonly<{ x: T; }>;
            declare function func1(...numbers: readonly number[]): Promise<Foo<readonly number[]>>
            declare function func2(...numbers: readonly number[]): Promise<Foo<readonly number[]>>
          `,
        },
        {
          name: 'Mutable return types (conditional)',
          source: dedent`
            declare function foo<T>(x: T): T extends Array<number> ? string : number[]
          `,
          expected: dedent`
            declare function foo<T>(x: T): T extends readonly number[] ? string : readonly number[]
          `,
        },
        {
          name: 'Mutable return type with type assertion',
          source: dedent`
            function foo(bar: string): { baz: number } {
              return {} as { baz: number };
            }
          `,
          expected: dedent`
            function foo(bar: string): Readonly<{ baz: number }> {
              return {} as Readonly<{ baz: number }>;
            }
          `,
        },
        {
          name: 'Already readonly return type (generic)',
          source: dedent`
            function foo(): ReadonlyArray<number> {
              return [1, 2, 3];
            }
          `,
          expected: dedent`
            function foo(): readonly number[] {
              return [1, 2, 3];
            }
          `,
        },
        {
          name: 'Already readonly return type (non-generic)',
          source: dedent`
            const foo = (): readonly number[] => {
              return [1, 2, 3];
            }
          `,
          expected: dedent`
            const foo = (): readonly number[] => {
              return [1, 2, 3];
            }
          `,
        },
        {
          name: 'Implicit readonly return type in function (as const)',
          source: dedent`
            function foo() {
              return [1, 2, 3] as const;
            }
          `,
          expected: dedent`
            function foo() {
              return [1, 2, 3] as const;
            }
          `,
        },
        {
          name: 'Implicit readonly return type in arrow function (as const)',
          source: dedent`
            const foo = () => {
              return [1, 2, 3] as const;
            };
          `,
          expected: dedent`
            const foo = () => {
              return [1, 2, 3] as const;
            };
          `,
        },
      ])('$name', testFn);
    });

    describe('Local variables', () => {
      test.each([
        {
          name: 'Mutable local variables',
          source: dedent`
            function foo() {
              let foo: {
                a: number,
                b: ReadonlyArray<string>,
                c: () => string,
                d: { [key: string]: string[] },
                e: { [key: string]: string[] },
                readonly f: {
                  a: number,
                  b: ReadonlyArray<string>,
                  c: () => string,
                  d: { [key: string]: string[] },
                  [key: string]: string[],
                }
              }
            };
          `,
          expected: dedent`
            function foo() {
              let foo: Readonly<{
                a: number,
                b: readonly string[],
                c: () => string,
                d: Readonly<{ [key: string]: readonly string[] }>,
                e: Readonly<{ [key: string]: readonly string[] }>,
                f: Readonly<{
                  a: number,
                  b: readonly string[],
                  c: () => string,
                  d: Readonly<{ [key: string]: readonly string[] }>,
                  [key: string]: readonly string[],
                }>
              }>
            };
          `,
        },
      ])('$name', testFn);
    });

    describe('Generics', () => {
      test.each([
        {
          name: 'Generic constraint',
          source: dedent`
            function process<T extends { data: string[] }>(input: T): T { return input; }
          `,
          expected: dedent`
            function process<T extends Readonly<{ data: readonly string[] }>>(input: T): T { return input; }
          `,
        },
        {
          name: 'Generic default type',
          source: dedent`
            type Container<T = Map<string, number[]>> = { item: T }; type E = Container;
          `,
          expected: dedent`
            type Container<T = ReadonlyMap<string, readonly number[]>> = Readonly<{ item: T }>; type E = Container;
          `,
        },
        {
          name: 'Generic function using type parameter in array',
          source: dedent`
            function wrapArray<T>(input: T): T[] { return [input]; }
          `,
          expected: dedent`
            function wrapArray<T>(input: T): readonly T[] { return [input]; }
          `,
        },
        {
          name: 'Generic function using type parameter in map/set',
          source: dedent`
            function wrapMap<T>(input: T): Map<string, T[]> { return new Map([["key", [input]]]); }
          `,
          expected: dedent`
            function wrapMap<T>(input: T): ReadonlyMap<string, readonly T[]> { return new Map([["key", [input]]]); }
          `,
        },
        {
          name: 'Generic constraint with conditional type',
          source: dedent`
            type Constrained<T extends string[] | number[]> = T extends string[] ? { s: T } : { n: T }; type G = Constrained<boolean[][]>;
          `,
          expected: dedent`
            type Constrained<T extends readonly string[] | readonly number[]> = T extends readonly string[] ? Readonly<{ s: T }> : Readonly<{ n: T }>; type G = Constrained<readonly (readonly boolean[])[]>;
          `,
        },
      ])('$name', testFn);
    });
  });

  describe('Type predicate', () => {
    test.each([
      {
        name: 'Type predicate for array length',
        source: dedent`
          const isArrayOfLength1 = <A,>(
            array: A[],
          ): array is [A, ...A[]] => array.length >= 1;
        `,
        expected: dedent`
          const isArrayOfLength1 = <A,>(
            array: readonly A[],
          ): array is readonly [A, ...A[]] => array.length >= 1;
        `,
      },
    ])('$name', testFn);
  });

  describe('Type parameter', () => {
    test.each([
      {
        name: 'Mapped type in complex generic function',
        source: dedent`
          const tupleMap = <const T extends unknown[], const B>(
            tpl: T,
            mapFn: (a: T[number], index: number) => B,
          ): { [K in keyof T]: B } =>
            tpl.map(mapFn as (a: unknown, index: number) => B) as {
              [K in keyof T]: B;
            };
        `,
        expected: dedent`
          const tupleMap = <const T extends readonly unknown[], const B>(
            tpl: T,
            mapFn: (a: T[number], index: number) => B,
          ): Readonly<{ [K in keyof T]: B }> =>
            tpl.map(mapFn as (a: unknown, index: number) => B) as Readonly<{
              [K in keyof T]: B;
            }>;
        `,
      },
    ])('$name', testFn);
  });

  describe('Mapped type key remapping', () => {
    test.each([
      {
        name: 'Keeps the `as` clause when wrapping with Readonly',
        source: dedent`
          type DropSymbolKeys<R, V> = {
            [K in keyof R as K extends symbol ? never : K]: V;
          };
        `,
        expected: dedent`
          type DropSymbolKeys<R, V> = Readonly<{
            [K in keyof R as K extends symbol ? never : K]: V;
          }>;
        `,
      },
      {
        name: 'Keeps the `as` clause when the readonly modifier is removed',
        source: dedent`
          type Renamed<R> = {
            readonly [K in keyof R as \`get\${Capitalize<K & string>}\`]: R[K];
          };
        `,
        expected: dedent`
          type Renamed<R> = Readonly<{
            [K in keyof R as \`get\${Capitalize<K & string>}\`]: R[K];
          }>;
        `,
      },
      {
        name: 'Keeps the `as` clause alongside an optional modifier',
        source: dedent`
          type PartialRenamed<R> = {
            [K in keyof R as K extends symbol ? never : K]?: R[K];
          };
        `,
        expected: dedent`
          type PartialRenamed<R> = Readonly<{
            [K in keyof R as K extends symbol ? never : K]?: R[K];
          }>;
        `,
      },
    ])('$name', testFn);
  });

  describe('Primitive and keyword types', () => {
    test.each([
      {
        name: 'Basic primitive types',
        source: dedent`
          type Primitives = { a: string; b: number; c: boolean; d: bigint; e: symbol; };
        `,
        expected: dedent`
          type Primitives = Readonly<{ a: string; b: number; c: boolean; d: bigint; e: symbol; }>;
        `,
      },
      {
        name: 'Null, undefined, void',
        source: dedent`
          type Special = { a: null; b: undefined; c: void }
        `,
        expected: dedent`
          type Special = Readonly<{ a: null; b: undefined; c: void }>;
        `,
      },
      {
        name: 'Any, unknown, never',
        source: dedent`
          type AnyNever = { a: any; b: unknown; c: never }
        `,
        expected: dedent`
          type AnyNever = Readonly<{ a: any; b: unknown; c: never }>
        `,
      },
      {
        name: 'Object keyword',
        source: dedent`
          type Obj = { a: object }
        `,
        expected: dedent`
          type Obj = Readonly<{ a: object }>
        `,
      },
      {
        name: 'This type in class context',
        source: dedent`
          class MyClass {
            value: number[];
            compare(other: this): boolean { return this.value.length === other.value.length; }
          }
        `,
        expected: dedent`
          class MyClass {
            readonly value: readonly number[];
            compare(other: this): boolean { return this.value.length === other.value.length; }
          }
        `,
      },
    ])('$name', testFn);
  });

  describe('Union and intersection types', () => {
    test.each([
      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} of arrays`,
        testCase: (op) => ({
          source: `type Arr =  string[] ${op} readonly number[];`,
          expected: `type Arr = readonly string[] ${op} readonly number[];`,
        }),
      }),

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} of objects`,
        testCase: (op) => ({
          source: `type Obj = { a: string[] } ${op} { b: readonly number[] };`,
          expected: `type Obj = Readonly<{ a: readonly string[] } ${op} { b: readonly number[] }>;`,
        }),
      }),

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} including non-object/array`,
        testCase: (op) => ({
          source: `type Obj = { a: readonly string[] } ${op} readonly number[];`,
          expected: `type Obj = Readonly<{ a: readonly string[] }> ${op} readonly number[];`,
        }),
      }),

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} where only one part is normalized`,
        testCase: (op) => ({
          source: `type PartialReadonlyType = Readonly<string[]> ${op} number[];`,
          expected: `type PartialReadonlyType = readonly string[] ${op} readonly number[];`,
        }),
      }),

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} of Readonly objects`,
        testCase: (op) => ({
          source: `type Obj = Readonly<{ a: string[] }> ${op} Readonly<{ b: readonly number[] }>;`,
          // Readonly<A> | Readonly<B> -> Readonly<A | B> (Collapse)
          // Inner types are not normalized (string[], readonly number[])
          expected: `type Obj = Readonly<{ a: readonly string[] } ${op} { b: readonly number[] }>;`,
        }),
      }),

      {
        name: 'Union of generic and non-generic readonly objects',
        source: dedent`
          type IntersectMixed = { readonly a: string[] } & Readonly<{ b: readonly number[] }>;
        `,
        expected: dedent`
          type IntersectMixed = Readonly<{ a: readonly string[] } & { b: readonly number[] }>;
        `,
      },
      {
        name: 'Intersection of readonly object and non-readonly object',
        source: dedent`
          type IntersectMixed = { readonly a: string[] } & { b: readonly number[] };
        `,
        expected: dedent`
          type IntersectMixed = Readonly<{ a: readonly string[] } & { b: readonly number[] }>;
        `,
      },
      {
        name: 'Nested union/intersection',
        source: dedent`
          type Nested = (string[] | { x: Map<string, number[]> }) & { y: Set<boolean[]> };
        `,
        // Each part is not a normalization target, so unchanged
        expected: dedent`
          type Nested = (readonly string[] | Readonly<{ x: ReadonlyMap<string, readonly number[]> }>)
            & Readonly<{ y: ReadonlySet<readonly boolean[]> }>;
        `,
      },
      {
        name: 'Nested union/intersection 2',
        source: dedent`
          type Nested = ({ x: number[] } | { y: string[] }) & { z: boolean[] };
        `,
        // Each part is not a normalization target, so unchanged
        expected: dedent`
          type Nested = Readonly<
            ({ x: readonly number[] } | { y: readonly string[] }) & { z: readonly boolean[] }
          >;
        `,
      },

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} where only some become Readonly<*>`,
        testCase: (op) => ({
          source: `type PartialReadonly = Readonly<string[]> ${op} number[];`,
          expected: `type PartialReadonly = readonly string[] ${op} readonly number[];`,
        }),
      }),

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} collapse with Array types`,
        testCase: (op) => ({
          source: `type Arr = Readonly<string[]> ${op} Readonly<number[]>;`,
          // Readonly<A[]> | Readonly<B[]> -> readonly A[] | readonly B[]
          // Readonly<A[]> & Readonly<B[]> -> readonly A[] & readonly B[]
          expected: `type Arr = readonly string[] ${op} readonly number[];`,
        }),
      }),

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} of readonly arrays in Readonly`,
        testCase: (op) => ({
          source: `type Arr = Readonly<readonly string[] ${op} readonly number[]>;`,
          expected: `type Arr = readonly string[] ${op} readonly number[];`,
        }),
      }),

      ...toUnionAndIntersectionTestCase({
        title: (op) => `${op} of primitives`,
        testCase: (op) => ({
          source: `type Arr = Readonly<number ${op} boolean ${op} string>;`,
          expected: `type Arr = number ${op} boolean ${op} string;`,
        }),
      }),

      ...[
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<Readonly<{ x: string }> ${op} readonly number[]>;`,
          expected: `type Mixed = Readonly<{ x: string }> ${op} readonly number[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<{ x: string } ${op} readonly number[]>;`,
          expected: `type Mixed = Readonly<{ x: string }> ${op} readonly number[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<{ x: string }> ${op} Readonly<number[]>;`,
          expected: `type Mixed = Readonly<{ x: string }> ${op} readonly number[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<{ x: string } ${op} Readonly<number[]>>;`,
          expected: `type Mixed = Readonly<{ x: string }> ${op} readonly number[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<{ x: string }> ${op} readonly number[];`,
          expected: `type Mixed = Readonly<{ x: string }> ${op} readonly number[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<{ x: string } ${op} readonly number[] ${op} { y: number } ${op} readonly string[]>;`,
          expected: `type Mixed = Readonly<{ x: string } ${op} { y: number }> ${op} readonly number[] ${op} readonly string[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<{ x: string } ${op} readonly number[] ${op} { y: number } ${op} readonly string[]>;`,
          expected: `type Mixed = Readonly<{ x: string } ${op} { y: number }> ${op} readonly number[] ${op} readonly string[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<{ x: string } ${op} number[] ${op} Readonly<{ y: number }> ${op} readonly string[]>;`,
          expected: `type Mixed = Readonly<{ x: string } ${op} { y: number }> ${op} readonly number[] ${op} readonly string[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Mixed = Readonly<unknown ${op} { x: string } ${op} number[] ${op} Readonly<{ y: number }> ${op} readonly string[]>;`,
          expected: `type Mixed = unknown ${op} Readonly<{ x: string } ${op} { y: number }> ${op} readonly number[] ${op} readonly string[];`,
        }),
        (op: '|' | '&') => ({
          source: `type Primitive = Readonly<number ${op} boolean ${op} string>;`,
          expected: `type Primitive = number ${op} boolean ${op} string;`,
        }),
      ].flatMap((t, i) =>
        toUnionAndIntersectionTestCase({
          title: (op) => `${op} of mixed types ${i}`,
          testCase: t,
        }),
      ),

      {
        name: '[FIXME] Complex case with many union and intersection members',
        source: dedent`
          tsm.Node &
            Readonly<
              | tsm.LiteralTypeNode
              | tsm.TemplateLiteralTypeNode
              | (tsm.TypeNode & {
                  kind:
                    | tsm.SyntaxKind.StringKeyword
                    | tsm.SyntaxKind.BooleanKeyword
                    | tsm.SyntaxKind.NumberKeyword
                })
            >;
        `,
        expected: dedent`
          tsm.Node &
            Readonly<
              | tsm.LiteralTypeNode
              | tsm.TemplateLiteralTypeNode
              | (tsm.TypeNode & Readonly<{
                  kind:
                    | tsm.SyntaxKind.StringKeyword
                    | tsm.SyntaxKind.BooleanKeyword
                    | tsm.SyntaxKind.NumberKeyword
                }>)
            >;
        `,
      },

      {
        name: 'Union with mixed array and object types',
        source: dedent`
          type MixedUnion = string[] | { a: number; }
        `,
        expected: dedent`
          type MixedUnion = readonly string[] | Readonly<{ a: number; }>;
        `,
      },
      {
        name: 'Intersection with mixed array and object types',
        source: dedent`
          type MixedIntersection = { id: string; } & { data: number[]; };
        `,
        expected: dedent`
          type MixedIntersection = Readonly<{ id: string; } & { data: readonly number[]; }>;
        `,
      },
      {
        name: 'Nested unions',
        source: dedent`
          type NestedUnion = (string[] | number[]) | { a: boolean[]; }
        `,
        expected: dedent`
          type NestedUnion = (readonly string[] | readonly number[]) | Readonly<{ a: readonly boolean[]; }>;
        `,
      },
      {
        name: 'Nested intersections',
        source: dedent`
          type NestedIntersection = ({ a: string; } & { b: number; }) & { c: boolean[]; };
        `,
        expected: dedent`
          type NestedIntersection = Readonly<{ a: string; } & { b: number; } & { c: readonly boolean[]; }>;
        `,
      },
      {
        name: 'Union with generic types',
        source: dedent`
          type GenericUnion<T> = T[] | { value: T; }
        `,
        expected: dedent`
          type GenericUnion<T> = readonly T[] | Readonly<{ value: T; }>;
        `,
      },
      {
        name: 'Intersection with generic types',
        source: dedent`
          type GenericIntersection<T> = { id: string; } & { data: T[]; };
        `,
        expected: dedent`
          type GenericIntersection<T> = Readonly<{ id: string; } & { data: readonly T[]; }>;
        `,
      },
      {
        name: 'Union with DeepReadonly',
        source: dedent`
          type DeepReadonlyUnion = DeepReadonly<{ a: number; }> | string[];
        `,
        expected: dedent`
          type DeepReadonlyUnion = DeepReadonly<{ a: number; }> | readonly string[];
        `,
      },
      {
        name: 'Complex union with multiple types',
        source: dedent`
          type ComplexUnion = string | number[] | { a: boolean; } | Map<string, number[]>;
        `,
        expected: dedent`
          type ComplexUnion = string | readonly number[] | Readonly<{ a: boolean; }> | ReadonlyMap<string, readonly number[]>;
        `,
      },
      {
        name: 'Union with function types',
        source: dedent`
          type FunctionUnion = ((a: string[]) => void) | { handler: (b: number[]) => boolean; };
        `,
        expected: dedent`
          type FunctionUnion = ((a: readonly string[]) => void) | Readonly<{ handler: (b: readonly number[]) => boolean; }>;
        `,
      },
      {
        // The case where the entire intersection member directly under Readonly has been converted with replaceWithText
        name: 'Union with Readonly',
        source: dedent`
          type ReadonlyUnion = Readonly<{ a: string[]; } | { b: number[]; }>;
        `,
        expected: dedent`
          type ReadonlyUnion = Readonly<{ a: readonly string[]; } | { b: readonly number[]; }>;
        `,
      },
      {
        name: 'Readonly members whose argument is a union are merged without parentheses',
        source: dedent`
          type T = Readonly<{ a: number } | { b: number }> | Readonly<{ c: number }>;
        `,
        expected: dedent`
          type T = Readonly<{ a: number } | { b: number } | { c: number }>;
        `,
      },
      {
        name: 'Readonly members whose argument is a parenthesized union are merged without parentheses',
        source: dedent`
          type T = Readonly<{ a: number }> | Readonly<({ b: number } | { c: number })>;
        `,
        expected: dedent`
          type T = Readonly<{ a: number } | { b: number } | { c: number }>;
        `,
      },
      {
        name: 'Readonly members whose argument is an intersection are merged without parentheses',
        source: dedent`
          type T = Readonly<{ a: number } & { b: number }> & Readonly<{ c: number }>;
        `,
        expected: dedent`
          type T = Readonly<{ a: number } & { b: number } & { c: number }>;
        `,
      },
      {
        // An intersection argument spliced into a union keeps its parentheses.
        name: 'An intersection argument merged into a union of Readonly members keeps its parentheses',
        source: dedent`
          type T = Readonly<{ a: number } & { b: number }> | Readonly<{ c: number }>;
        `,
        expected: dedent`
          type T = Readonly<({ a: number } & { b: number }) | { c: number }>;
        `,
      },
      {
        name: 'A union argument merged into an intersection of Readonly members keeps its parentheses',
        source: dedent`
          type T = Readonly<{ a: number } | { b: number }> & Readonly<{ c: number }>;
        `,
        expected: dedent`
          type T = Readonly<({ a: number } | { b: number }) & { c: number }>;
        `,
      },
    ])('$name', testFn);
  });

  describe('Union of DeepReadonly members', () => {
    test.each([
      {
        name: 'DeepReadonly<A> | DeepReadonly<B> -> DeepReadonly<A | B>',
        source: dedent`
          type T = DeepReadonly<{ a: number[] }> | DeepReadonly<{ b: string[] }>;
        `,
        expected: dedent`
          type T = DeepReadonly<{ a: number[] } | { b: string[] }>;
        `,
      },
      {
        name: 'Three DeepReadonly members',
        source: dedent`
          type T<A, B> = DeepReadonly<A> | DeepReadonly<B> | DeepReadonly<{ c: boolean[] }>;
        `,
        expected: dedent`
          type T<A, B> = DeepReadonly<A | B | { c: boolean[] }>;
        `,
      },
      {
        name: 'DeepReadonly members separated by other members',
        source: dedent`
          type T = DeepReadonly<{ a: number[] }> | string | Map<string, number> | DeepReadonly<{ b: string[] }>;
        `,
        expected: dedent`
          type T = DeepReadonly<{ a: number[] } | { b: string[] }> | ReadonlyMap<string, number> | string;
        `,
      },
      {
        name: 'A DeepReadonly member whose argument is itself a union',
        source: dedent`
          type T = DeepReadonly<{ a: number[] } | { b: string[] }> | DeepReadonly<{ c: boolean[] }>;
        `,
        expected: dedent`
          type T = DeepReadonly<{ a: number[] } | { b: string[] } | { c: boolean[] }>;
        `,
      },
      {
        // `() => void | X` would parse as a function returning `void | X`.
        name: 'A function type argument keeps its parentheses',
        source: dedent`
          type T = DeepReadonly<() => void> | DeepReadonly<{ b: string[] }>;
        `,
        expected: dedent`
          type T = DeepReadonly<(() => void) | { b: string[] }>;
        `,
      },
      {
        name: 'Nested in a type literal',
        source: dedent`
          type T = { x: DeepReadonly<{ a: number[] }> | DeepReadonly<{ b: string[] }> };
        `,
        expected: dedent`
          type T = Readonly<{ x: DeepReadonly<{ a: number[] } | { b: string[] }> }>;
        `,
      },
      {
        name: 'A single DeepReadonly member is left as written',
        source: dedent`
          type T = DeepReadonly<{ a: number[] }> | { b: string[] };
        `,
        expected: dedent`
          type T = DeepReadonly<{ a: number[] }> | Readonly<{ b: readonly string[] }>;
        `,
      },
      {
        name: 'DeepReadonly and Readonly members are not merged',
        source: dedent`
          type T = DeepReadonly<{ a: number[] }> | Readonly<{ b: string[] }>;
        `,
        expected: dedent`
          type T = DeepReadonly<{ a: number[] }> | Readonly<{ b: readonly string[] }>;
        `,
      },
      // Unlike `Readonly<A> & Readonly<B>`, an intersection of DeepReadonly
      // members is never merged; see `mergeDeepReadonlyUnionMembers` and the
      // premises test below.
      {
        name: 'An intersection of DeepReadonly members is left as written',
        source: dedent`
          type T = DeepReadonly<{ a: number[] }> & DeepReadonly<{ b: string[] }>;
        `,
        expected: dedent`
          type T = DeepReadonly<{ a: number[] }> & DeepReadonly<{ b: string[] }>;
        `,
      },
      {
        // The case merging would get wrong: `DeepReadonly<F & X>` is `F & X`.
        name: 'An intersection with a function type argument is left as written',
        source: dedent`
          type T = DeepReadonly<() => void> & DeepReadonly<{ x: number[] }>;
        `,
        expected: dedent`
          type T = DeepReadonly<() => void> & DeepReadonly<{ x: number[] }>;
        `,
      },
      {
        name: 'An intersection of generic DeepReadonly members is left as written',
        source: dedent`
          type T<A, B> = DeepReadonly<A> & DeepReadonly<B>;
        `,
        expected: dedent`
          type T<A, B> = DeepReadonly<A> & DeepReadonly<B>;
        `,
      },
      {
        name: 'An intersection under a custom typeName is left as written',
        source: dedent`
          type T = DeepRO<{ a: number[] }> & DeepRO<{ b: string[] }>;
        `,
        expected: dedent`
          type T = DeepRO<{ a: number[] }> & DeepRO<{ b: string[] }>;
        `,
        options: { DeepReadonly: { typeName: 'DeepRO' } },
      },
      {
        // The union around it has one DeepReadonly member, so nothing merges.
        name: 'An intersection of DeepReadonly members inside a union is left as written',
        source: dedent`
          type T = (DeepReadonly<{ a: number[] }> & DeepReadonly<{ b: string[] }>) | DeepReadonly<{ c: boolean[] }>;
        `,
        expected: dedent`
          type T = (DeepReadonly<{ a: number[] }> & DeepReadonly<{ b: string[] }>) | DeepReadonly<{ c: boolean[] }>;
        `,
      },
      {
        name: 'Custom DeepReadonly typeName',
        source: dedent`
          type T = DeepRO<{ a: number[] }> | DeepRO<{ b: string[] }>;
        `,
        expected: dedent`
          type T = DeepRO<{ a: number[] } | { b: string[] }>;
        `,
        options: { DeepReadonly: { typeName: 'DeepRO' } },
      },
      {
        name: 'Other generic types are not merged',
        source: dedent`
          type T<A, B> = Partial<A> | Partial<B>;
        `,
        expected: dedent`
          type T<A, B> = Partial<A> | Partial<B>;
        `,
      },
    ])('$name', testFn);

    // What `mergeDeepReadonlyUnionMembers` relies on. If ts-type-forge's
    // `DeepReadonly` changes so that one of these no longer holds, revisit
    // which operators the codemod merges.
    test('premises of merging DeepReadonly members', () => {
      type F = () => void;

      type X = Readonly<{ x: number[] }>;

      type A = Readonly<{ a: number[] }>;

      type B = Readonly<{ b: string[] }>;

      // `|` commutes with DeepReadonly, so merging a union is safe.
      expectType<DeepReadonly<A | B>, DeepReadonly<A> | DeepReadonly<B>>('=');

      expectType<DeepReadonly<F | X>, DeepReadonly<F> | DeepReadonly<X>>('=');

      expectType<
        DeepReadonly<readonly string[] | X>,
        DeepReadonly<readonly string[]> | DeepReadonly<X>
      >('=');

      // `&` does not: an intersection is tested as a whole and matches every
      // branch any one member matches. `F & X` hits the function branch and
      // comes back unchanged, leaving `x` mutable.
      expectType<DeepReadonly<F & X>, F & X>('=');

      expectType<DeepReadonly<F & X>, DeepReadonly<F> & DeepReadonly<X>>('!=');

      expectType<
        DeepReadonly<readonly string[] & X>,
        DeepReadonly<readonly string[]> & DeepReadonly<X>
      >('!=');

      // `Readonly` over type literals does commute with `&`, which is what
      // merging `{ a: A } & Readonly<{ b: B }>` into one `Readonly` relies on.
      expectType<
        Readonly<{ a: number[] } & { b: string[] }>,
        Readonly<{ a: number[] }> & Readonly<{ b: string[] }>
      >('~=');
    });
  });

  describe('Readonly over a union or intersection', () => {
    test.each(
      [
        // A member whose readonly-ness the codemod cannot see stays under the
        // `Readonly` it was written under.
        {
          name: 'An alias in an intersection under Readonly stays under it',
          source: dedent`
            type X<A> = Readonly<A & { b: string[] }>;
          `,
          expected: dedent`
            type X<A> = Readonly<A & { b: readonly string[] }>;
          `,
        },
        {
          name: 'An alias in a union under Readonly stays under it',
          source: dedent`
            type X<A> = Readonly<A | { b: string[] }>;
          `,
          expected: dedent`
            type X<A> = Readonly<A | { b: readonly string[] }>;
          `,
        },
        {
          name: 'An intersection of aliases under Readonly is left as written',
          source: dedent`
            type X<A, B> = Readonly<A & B>;
          `,
          expected: dedent`
            type X<A, B> = Readonly<A & B>;
          `,
        },
        {
          name: 'A nested union under Readonly stays under it',
          source: dedent`
            type X<A, B> = Readonly<(A | B) & { c: string[] }>;
          `,
          expected: dedent`
            type X<A, B> = Readonly<(A | B) & { c: readonly string[] }>;
          `,
        },
        {
          name: 'Members readonly on their own are still taken out',
          source: dedent`
            type X<A> = Readonly<number | string[] | DeepReadonly<A> | Map<string, A> | { b: string }>;
          `,
          expected: dedent`
            type X<A> = number | readonly string[] | DeepReadonly<A> | ReadonlyMap<string, A> | Readonly<{ b: string }>;
          `,
        },
        {
          // `Readonly` would drop the call signature.
          name: 'A function type is still taken out',
          source: dedent`
            type X = Readonly<(() => void) & { b: string }>;
          `,
          expected: dedent`
            type X = (() => void) & Readonly<{ b: string }>;
          `,
        },

        // #2231: what replaces `Readonly<…>` keeps the parentheses its
        // position needs.
        {
          name: 'Readonly of an intersection with an alias as an array element under readonly',
          source: dedent`
            type A = Readonly<{ a: string }>;
            export type X = readonly Readonly<A & { b: string }>[];
          `,
          expected: dedent`
            type A = Readonly<{ a: string }>;
            export type X = readonly Readonly<A & { b: string }>[];
          `,
        },
        {
          name: 'Readonly of an intersection with an alias as an array element',
          source: dedent`
            type A = Readonly<{ a: string }>;
            export type X = Readonly<A & { b: string }>[];
          `,
          expected: dedent`
            type A = Readonly<{ a: string }>;
            export type X = readonly Readonly<A & { b: string }>[];
          `,
        },
        {
          name: 'Readonly of a union with an alias as an array element',
          source: dedent`
            type X<A> = Readonly<A | { b: string }>[];
          `,
          expected: dedent`
            type X<A> = readonly Readonly<A | { b: string }>[];
          `,
        },
        {
          name: 'Readonly of an intersection with an alias in ReadonlyArray',
          source: dedent`
            type X<A> = ReadonlyArray<Readonly<A & { b: string }>>;
          `,
          expected: dedent`
            type X<A> = readonly Readonly<A & { b: string }>[];
          `,
        },
        {
          name: 'A Readonly that is taken off as an array element',
          source: dedent`
            type X = Readonly<number | readonly string[]>[];
          `,
          expected: dedent`
            type X = readonly (number | readonly string[])[];
          `,
        },
        {
          name: 'A Readonly that is taken off under readonly',
          source: dedent`
            type X = readonly Readonly<number & { b: string }>[];
          `,
          expected: dedent`
            type X = readonly (number & Readonly<{ b: string }>)[];
          `,
        },
        {
          name: 'A Readonly that is taken off as an intersection member',
          source: dedent`
            type X = { a: string } & Readonly<number | { b: string }>;
          `,
          expected: dedent`
            type X = Readonly<{ a: string }> & (number | Readonly<{ b: string }>);
          `,
        },

        // #2169: `Readonly<A> & Readonly<B>` is merged only when both are
        // object types, because `Readonly<string[] & X>` leaves the array
        // mutable.
        {
          name: 'An intersection of Readonly aliases is not merged',
          source: dedent`
            type X<A, B> = Readonly<A> & Readonly<B>;
          `,
          expected: dedent`
            type X<A, B> = Readonly<A> & Readonly<B>;
          `,
        },
        {
          name: 'A Readonly alias is not merged with a type literal',
          source: dedent`
            type X<A> = Readonly<A> & { b: string[] };
          `,
          expected: dedent`
            type X<A> = Readonly<A> & Readonly<{ b: readonly string[] }>;
          `,
        },
        {
          name: 'Readonly type literals in an intersection are merged',
          source: dedent`
            type X = Readonly<{ a: string } | { c: string }> & Readonly<{ b: string }>;
          `,
          expected: dedent`
            type X = Readonly<({ a: string } | { c: string }) & { b: string }>;
          `,
        },
        {
          // A mapped type over anything but `keyof T` is an object type.
          name: 'Mapped types in an intersection under Readonly are merged',
          source: dedent`
            type X<S, K extends keyof S> = Readonly<{ [k in K]?: S[k] } & { [k in Exclude<keyof S, K>]: S[k] }>;
          `,
          expected: dedent`
            type X<S, K extends keyof S> = Readonly<{ [k in K]?: S[k] } & { [k in Exclude<keyof S, K>]: S[k] }>;
          `,
        },
        {
          // `{ [k in keyof T]: T[k] }` maps an array `T` to an array.
          name: 'A homomorphic mapped type in an intersection is not merged',
          source: dedent`
            type X<T> = Readonly<{ [k in keyof T]: T[k] }> & Readonly<{ b: string }>;
          `,
          expected: dedent`
            type X<T> = Readonly<{ [k in keyof T]: T[k] }> & Readonly<{ b: string }>;
          `,
        },
        {
          name: 'A union of Readonly aliases is still merged',
          source: dedent`
            type X<A, B> = Readonly<A> | Readonly<B>;
          `,
          expected: dedent`
            type X<A, B> = Readonly<A | B>;
          `,
        },
      ].flatMap((c) => [
        c,
        // The output is a fixed point: running the codemod again keeps it,
        // readonly-ness included.
        { ...c, name: `${c.name} (fixed point)`, source: c.expected },
      ]),
    )('$name', testFn);

    // What merging `Readonly` members relies on.
    test('premises of merging Readonly members', () => {
      type X = { x: number };

      // `Readonly` distributes over `|`, so merging a union is safe.
      expectType<Readonly<string[] | X>, readonly string[] | Readonly<X>>('=');

      // It does not over `&` with an array member: the merged form leaves the
      // array mutable.
      expectType<Readonly<string[] & X>, readonly string[] & Readonly<X>>('<=');

      expectType<Readonly<string[] & X>, readonly string[] & Readonly<X>>('!=');
    });
  });

  describe('Comments in front of a member', () => {
    // `replaceWithText` overwrites a node from `getStart()`, so a comment in
    // front of it stays where it is. Text built for the replacement must carry
    // the comments after that point — those in front of each member and those
    // in front of the `|` / `&` separating them — and none before it.
    test.each([
      {
        name: 'JSDoc on each member of a union with a leading `|`',
        source: dedent`
          export type ProbeStore =
            /** Kept until the browser is closed. */
            | 'session'
            /** Kept until it is forgotten. */
            | 'device';
        `,
        // Left as written, since nothing in it changes; Prettier then moves the
        // second comment to the end of the line before it.
        expected: dedent`
          export type ProbeStore =
            /** Kept until the browser is closed. */
            | 'session'
            /** Kept until it is forgotten. */
            | 'device';
        `,
      },
      {
        name: 'Line comments on each member of a union with a leading `|`',
        source: dedent`
          type T =
            // first
            | 'a'
            // second
            | 'b'
            // third
            | 'c';
        `,
        expected: dedent`
          type T =
            // first
            | 'a'
            // second
            | 'b'
            // third
            | 'c';
        `,
      },
      {
        name: 'Comments on each member of a union without a leading `|`',
        source: dedent`
          type T = /** a */ 'a' | /** b */ 'b';
        `,
        expected: dedent`
          type T = /** a */ 'a' | /** b */ 'b';
        `,
      },
      {
        name: 'A comment after `|` stays with the member after it',
        source: dedent`
          type T = 'a' | // about b
            'b';
        `,
        expected: dedent`
          type T = 'a' | // about b
            'b';
        `,
      },
      ...toUnionAndIntersectionTestCase({
        title: (op) => `Comments on members of an ${op} that are converted`,
        testCase: (op) => ({
          source: dedent`
            type T =
              /** list */
              ${op} number[]
              /** object */
              ${op} { a: number[] };
          `,
          expected: dedent`
            type T =
              /** list */
              ${op} readonly number[]
              /** object */
              ${op} Readonly<{ a: readonly number[] }>;
          `,
        }),
      }),
      ...toUnionAndIntersectionTestCase({
        title: (op) =>
          `Comments on Readonly members of an ${op} that are merged`,
        testCase: (op) => ({
          source: dedent`
            type T = /** a */ Readonly<{ a: number }> ${op} /** b */ Readonly<{ b: number }>;
          `,
          expected: dedent`
            type T = /** a */ Readonly<{ a: number } ${op} /** b */ { b: number }>;
          `,
        }),
      }),
      {
        name: 'Comments on DeepReadonly members that are merged',
        source: dedent`
          type T = /** a */ DeepReadonly<{ a: number[] }> | /** b */ DeepReadonly<{ b: string[] }>;
        `,
        expected: dedent`
          type T = /** a */ DeepReadonly<{ a: number[] } | /** b */ { b: string[] }>;
        `,
      },
      {
        name: 'A comment in front of a union inside parentheses',
        source: dedent`
          type T = (/** a */ 'a' | 'b')[];
        `,
        expected: dedent`
          type T = readonly (/** a */ 'a' | 'b')[];
        `,
      },
      {
        name: 'Comments around parentheses that Readonly<T> unwraps',
        source: dedent`
          type T = Readonly</** a */ (/** b */ number[])>;
        `,
        expected: dedent`
          type T = /** a */ /** b */ readonly number[];
        `,
      },
      {
        name: 'Comments around a DeepReadonly argument that Readonly<T> unwraps',
        source: dedent`
          type T = Readonly</** a */ (/** b */ DeepReadonly<{ a: number[] }>)>;
        `,
        expected: dedent`
          type T = /** a */ /** b */ DeepReadonly<{ a: number[] }>;
        `,
      },
      {
        name: 'Comments around a union argument spliced into a merged union',
        source: dedent`
          type T = Readonly</** a */ (/** b */ { a: number } | { b: number })> | Readonly<{ c: number }>;
        `,
        expected: dedent`
          type T = /** a */ /** b */ Readonly<{ a: number } | { b: number } | { c: number }>;
        `,
      },
      {
        name: 'Comments around parentheses in a rest element',
        source: dedent`
          type T = [string, ...(/** a */ readonly number[])];
        `,
        expected: dedent`
          type T = readonly [string, .../** a */ number[]];
        `,
      },
      {
        name: 'A comment in front of an array type',
        source: dedent`
          type T = /** c */ number[];
        `,
        expected: dedent`
          type T = /** c */ readonly number[];
        `,
      },
      {
        name: 'A comment in front of a tuple type',
        source: dedent`
          type T = /** c */ [number, string];
        `,
        expected: dedent`
          type T = /** c */ readonly [number, string];
        `,
      },
      {
        name: 'A comment in front of a type literal',
        source: dedent`
          type T = /** c */ { a: number };
        `,
        expected: dedent`
          type T = /** c */ Readonly<{ a: number }>;
        `,
      },
    ])('$name', testFn);
  });

  describe('Parenthesized types', () => {
    test.each([
      {
        name: 'Parenthesized readonly array',
        source: dedent`
          type ParenReadonlyArr = (readonly string[])
        `,
        expected: dedent`
          type ParenReadonlyArr = readonly string[]
        `,
      },
      {
        name: 'Parenthesized nested readonly array',
        source: dedent`
          type ParenNestedReadonlyArr = readonly (readonly string[])[]
        `,
        expected: dedent`
          type ParenNestedReadonlyArr = readonly (readonly string[])[];
        `,
      },
      {
        name: 'Parenthesized readonly tuple',
        source: dedent`
          type ParenReadonlyTup = (readonly [string, number])
        `,
        expected: dedent`
          type ParenReadonlyTup = readonly [string, number]
        `,
      },
      {
        name: 'Parenthesized type literal',
        source: dedent`
          type ParenObj = ({ a: number[] })
        `,
        expected: dedent`
          type ParenObj = Readonly<{ a: readonly number[] }>
        `,
      },
      {
        name: 'Parenthesized type with union/intersection',
        source: dedent`
          type Paren = ({ a: string[] } | { b: number[] })[]
        `,
        expected: dedent`
          type Paren = readonly Readonly<{ a: readonly string[] } | { b: readonly number[] }>[]
        `,
      },
      {
        name: 'Nested Parentheses Removal',
        source: dedent`
          type NestedParen = ((readonly number[]))
        `,
        // ((readonly T[])) -> (readonly T[]) -> readonly T[]
        expected: dedent`
          type NestedParen = readonly number[]
        `,
      },
      {
        name: 'Parentheses around primitive',
        source: dedent`
          type ParenPrim = (number)
        `,
        expected: dedent`
          type ParenPrim = number;
        `, // Parentheses removed
      },
      {
        name: 'Parentheses around Readonly<T>',
        source: dedent`
          type ParenReadonly = (Readonly<{ a: number }>)
        `,
        // (Readonly<T>) -> Readonly<T> (Parentheses removed because inner type is TypeReference)
        expected: dedent`
          type ParenReadonly = Readonly<{ a: number }>
        `,
      },
      {
        // Regression: redundant nested parentheses around a union used to make
        // the transformer re-wrap the union on every pass, growing parentheses
        // without bound until ts-morph's parser overflowed its stack (hang).
        name: 'Doubled parentheses around a union (no infinite paren growth)',
        source: dedent`
          type DoubleParenUnion = (('a' | 'b'));
        `,
        expected: dedent`
          type DoubleParenUnion = 'a' | 'b';
        `,
      },
      {
        name: 'Doubled parentheses around an object union (no infinite paren growth)',
        source: dedent`
          type DoubleParenObjUnion = (({ a: number[] } | { b: string[] }));
        `,
        expected: dedent`
          type DoubleParenObjUnion = Readonly<
            { a: readonly number[] } | { b: readonly string[] }
          >;
        `,
      },
      {
        name: 'Doubled parentheses around a union in a conditional type (no infinite paren growth)',
        source: dedent`
          type DoubleParenCond = true extends true ? (('a' | 'b')) : 'c';
        `,
        expected: dedent`
          type DoubleParenCond = true extends true ? 'a' | 'b' : 'c';
        `,
      },
      {
        // Precedence guard: the defensive parentheses around a union/intersection
        // must NOT be dropped. A function type used as a union member is invalid
        // TypeScript unless parenthesized (`string | () => number` is a syntax
        // error), so the wrapping has to survive the transform.
        name: 'Function type in a union stays parenthesized (precedence)',
        source: dedent`
          type FnUnion = string | (() => number);
        `,
        expected: dedent`
          type FnUnion = string | (() => number);
        `,
      },
      {
        name: 'A function type in a union that is rewritten keeps its parentheses (precedence)',
        source: dedent`
          type FnUnion = { a: string } | (() => number) | { b: string };
        `,
        expected: dedent`
          type FnUnion = Readonly<{ a: string } | { b: string }> | (() => number);
        `,
      },
      {
        name: 'Mixed & and | keeps precedence parentheses',
        source: dedent`
          type Mixed = number & { a: string } | { b: number };
        `,
        expected: dedent`
          type Mixed = (number & Readonly<{ a: string }>) | Readonly<{ b: number }>;
        `,
      },
      // A comment between the type and its `)` is trivia of the `)`, so text
      // built from the type alone leaves it out.
      {
        name: 'A comment before the `)` of a union member',
        source: dedent`
          type T = Array<(A /* x */) | (B)>;
        `,
        expected: dedent`
          type T = readonly (A /* x */ | B)[];
        `,
      },
      {
        name: 'A comment before the `)` around a whole union',
        source: dedent`
          type T = Array<(A | B /* x */)>;
        `,
        expected: dedent`
          type T = readonly (A | B /* x */)[];
        `,
      },
      {
        name: 'A comment before the `)` of a member outside a type argument',
        source: dedent`
          type T = (A /* x */) | (B);
        `,
        expected: dedent`
          type T = A /* x */ | B;
        `,
      },
      {
        name: 'A comment before the `)` of a lone parenthesized type',
        source: dedent`
          type T = (A /* x */);
        `,
        expected: dedent`
          type T = A /* x */;
        `,
      },
      // A comment before the `,` or `>` after a type argument is trivia of that
      // token, so text built from the argument alone leaves it out.
      {
        name: 'A comment before the `>` of Set',
        source: dedent`
          type T = Set<E /* x */>;
        `,
        expected: dedent`
          type T = ReadonlySet<E /* x */>;
        `,
      },
      {
        name: 'Comments before the `,` and the `>` of Map',
        source: dedent`
          type T = Map<K /* x */, V /* y */>;
        `,
        expected: dedent`
          type T = ReadonlyMap<K /* x */, V /* y */>;
        `,
      },
      {
        name: 'Comments before the `,` and the `>` of Record',
        source: dedent`
          type T = Record<K /* x */, V /* y */>;
        `,
        expected: dedent`
          type T = Readonly<Record<K /* x */, V /* y */>>;
        `,
      },
      {
        name: 'Comments before the `,` and the `>` of a Record inside Readonly',
        source: dedent`
          type T = Readonly<Record<K /* x */, V /* y */>>;
        `,
        expected: dedent`
          type T = Readonly<Record<K /* x */, V /* y */>>;
        `,
      },
      {
        name: 'A line comment before the `>` of Map keeps its line break',
        source: dedent`
          type T = Map<
            K,
            V // about V
          >;
        `,
        expected: dedent`
          type T = ReadonlyMap<
            K,
            V // about V
          >;
        `,
      },
      {
        name: 'A comment before the `>` of Array',
        source: dedent`
          type T = Array<A /* x */>;
        `,
        expected: dedent`
          type T = readonly A /* x */[];
        `,
      },
      {
        name: 'A line comment before the `>` of Array keeps its line break',
        source: dedent`
          type T = Array<
            A // about A
          >[];
        `,
        expected: dedent`
          type T = readonly (readonly (
            A // about A
          )[])[];
        `,
      },
      {
        // TypeScript does not read `[]` after a line break as an array suffix,
        // so the `)` stays to keep it on the comment's line.
        name: 'A line comment before the `)` of an array element keeps the `)`',
        source: dedent`
          type T = (
            A // about A
          )[];
        `,
        expected: dedent`
          type T = readonly (
            A // about A
          )[];
        `,
      },
      {
        name: 'A line comment before the `)` of an indexed access keeps the `)`',
        source: dedent`
          type T = (
            A // about A
          )['k'];
        `,
        expected: dedent`
          type T = (
            A // about A
          )['k'];
        `,
      },
      {
        // Before a `|` the line break changes nothing, so the parentheses go.
        name: 'A line comment before the `)` of a union member',
        source: dedent`
          type T =
            | (A // about A
              )
            | B;
        `,
        expected: dedent`
          type T =
            | A
            // about A
            | B;
        `,
      },
      {
        name: 'A block comment before the `)` of an array element',
        source: dedent`
          type T = (A /* x */)[];
        `,
        expected: dedent`
          type T = readonly A /* x */[];
        `,
      },
    ])('$name', testFn);
  });

  describe('IndexedAccessTypeNode', () => {
    test.each([
      {
        name: 'FlatArray',
        source: dedent`
          type FlatArray<Arr, Depth extends number> = {
            done: Arr;
            recur: Arr extends ReadonlyArray<infer InnerArr>
              ? FlatArray<InnerArr, [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20][Depth]>
              : Arr;
          }[Depth extends -1 ? 'done' : 'recur'];
        `,
        expected: dedent`
          type FlatArray<Arr, Depth extends number> = {
            done: Arr;
            recur: Arr extends readonly (infer InnerArr)[]
              ? FlatArray<InnerArr, [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20][Depth]>
              : Arr;
          }[Depth extends -1 ? 'done' : 'recur'];
        `,
      },
      {
        name: 'FlatArray (already readonly)',
        source: dedent`
          type FlatArray<Arr, Depth extends number> = Readonly<{
            done: Arr;
            recur: Arr extends ReadonlyArray<infer InnerArr>
              ? FlatArray<InnerArr, (readonly [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])[Depth]>
              : Arr;
          }>[Depth extends -1 ? 'done' : 'recur'];
        `,
        expected: dedent`
          type FlatArray<Arr, Depth extends number> = {
            done: Arr;
            recur: Arr extends readonly (infer InnerArr)[]
              ? FlatArray<InnerArr, [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20][Depth]>
              : Arr;
          }[Depth extends -1 ? 'done' : 'recur'];
        `,
      },
      {
        name: 'Indexed access type deeper',
        source: dedent`
          type DeepAccess = {
            a: { b: { c: number[] } }
          }["a"]["b"]["c"];
        `,
        expected: dedent`
          type DeepAccess = {
            a: { b: { c: readonly number[] } }
          }["a"]["b"]["c"];
        `,
      },
      {
        name: 'Indexed access type deeper (mixed)',
        source: dedent`
          type DeepAccess = {
            a: [{ b: number[] }, { c: number[] }]
          }["a"][1]["c"];
        `,
        expected: dedent`
          type DeepAccess = {
            a: [{ b: readonly number[] }, { c: readonly number[] }]
          }["a"][1]["c"];
        `,
      },
      {
        name: 'Indexed access type deeper (mixed, not sequent)',
        source: dedent`
          type DeepAccess = {
            a: {
              x: [{ b: number[] }, { c: number[] }][1]["c"]
            }
          }["a"];
        `,
        expected: dedent`
          type DeepAccess = {
            a: Readonly<{
              x: [{ b: readonly number[] }, { c: readonly number[] }][1]["c"]
            }>
          }["a"];
        `,
      },
      {
        name: 'Indexed access type deeper (mixed, not sequent 2)',
        source: dedent`
          type DeepAccess = {
            a: [
              { x: string[] },
              { y: { c: number[] }["c"] }["y"],
            ]
          }["a"][1];
        `,
        expected: dedent`
          type DeepAccess = {
            a: [
              Readonly<{ x: readonly string[] }>,
              { y: { c: readonly number[] }["c"] }["y"],
            ]
          }["a"][1];
        `,
      },
      {
        name: 'Array',
        source: dedent`
          type DeepAccess = {
            a: { y: { c: number[] }["c"] }["y"][]
          }["a"][1];
        `,
        expected: dedent`
          type DeepAccess = {
            a: { y: { c: readonly number[] }["c"] }["y"][]
          }["a"][1];
        `,
      },
      {
        name: 'MappedType',
        source: dedent`
          type Obj = { a: number, b: number, c: number };
          type IndexAccessOnMappedType = { [key in keyof Obj]: number[] }["a"];
        `,
        expected: dedent`
          type Obj = Readonly<{ a: number, b: number, c: number }>;
          type IndexAccessOnMappedType = { [key in keyof Obj]: readonly number[] }["a"];
        `,
      },
      // DeepReadonly pattern tests
      {
        name: 'DeepReadonly with IndexedAccessType',
        source: dedent`
          type DeepObj = DeepReadonly<{ a: { b: number[] } }>;
          type AccessDeep = DeepObj["a"]["b"];
        `,
        expected: dedent`
          type DeepObj = DeepReadonly<{ a: { b: number[] } }>;
          type AccessDeep = DeepObj["a"]["b"];
        `,
      },
      {
        name: 'DeepReadonly with nested IndexedAccessType',
        source: dedent`
          type Config = {
            settings: {
              options: { values: number[] }
            }
          };
          type DeepConfig = DeepReadonly<Config>;
          type AccessDeepNested = DeepConfig["settings"]["options"]["values"];
        `,
        expected: dedent`
          type Config = Readonly<{
            settings: Readonly<{
              options: Readonly<{ values: readonly number[] }>
            }>
          }>;
          type DeepConfig = DeepReadonly<Config>;
          type AccessDeepNested = DeepConfig["settings"]["options"]["values"];
        `,
      },
      // Union/Intersection with IndexedAccessType
      {
        name: 'Union with IndexedAccessType (inline)',
        source: dedent`
          type UnionAccess = ({ x: number[] } | { x: string[] })["x"];
        `,
        expected: dedent`
          type UnionAccess = ({ x: readonly number[] } | { x: readonly string[] })["x"];
        `,
      },
      {
        name: 'Intersection with IndexedAccessType (inline)',
        source: dedent`
          type IntersectionAccess = ({ x: number[]; shared: boolean[] } & { y: string[]; shared: boolean[] })["shared"];
        `,
        expected: dedent`
          type IntersectionAccess = ({ x: readonly number[]; shared: readonly boolean[] } & { y: readonly string[]; shared: readonly boolean[] })["shared"];
        `,
      },
      {
        name: 'Complex Union/Intersection with IndexedAccessType (inline)',
        source: dedent`
          type ComplexAccess = (({ x: number[] } | { y: string[] }) & ({ z: boolean[] } | { w: object[] }))["z" | "w"];
        `,
        expected: dedent`
          type ComplexAccess = (({ x: readonly number[] } | { y: readonly string[] }) & ({ z: readonly boolean[] } | { w: readonly object[] }))["z" | "w"];
        `,
      },
      // Named tuple with IndexedAccessType
      {
        name: 'Named tuple with IndexedAccessType (inline)',
        source: dedent`
          type AccessNamedTuple = [first: string, second: number[], third: { x: boolean[] }][1];
        `,
        expected: dedent`
          type AccessNamedTuple = [first: string, second: readonly number[], third: Readonly<{ x: readonly boolean[] }>][1];
        `,
      },
      {
        name: 'Complex named tuple with IndexedAccessType (inline)',
        source: dedent`
          type AccessComplexTuple = [
            id: string,
            data: { values: number[] }[],
            metadata: [owner: string, permissions: string[]]
          ][2][1];
        `,
        expected: dedent`
          type AccessComplexTuple = [
            id: string,
            data: Readonly<{ values: readonly number[] }>[],
            metadata: [owner: string, permissions: readonly string[]]
          ][2][1];
        `,
      },
      // Additional patterns
      {
        name: 'Conditional type with IndexedAccessType (inline)',
        source: dedent`
          type Result = ({ data: number[] } extends { data: infer U } ? U : never);
        `,
        expected: dedent`
          type Result = (Readonly<{ data: readonly number[] }> extends Readonly<{ data: infer U }> ? U : never);
        `,
      },
      {
        name: 'Template literal with IndexedAccessType (inline)',
        source: dedent`
          type UserParams = {
            "/users": { params: string[] },
            "/posts": { params: number[] }
          }["/users"]["params"];
        `,
        expected: dedent`
          type UserParams = {
            "/users": { params: readonly string[] },
            "/posts": { params: readonly number[] }
          }["/users"]["params"];
        `,
      },
    ])('$name', testFn);
  });

  describe('Function and constructor types', () => {
    test.each([
      {
        name: 'Function type alias',
        source: dedent`
          type MyFunc = (arg: number[]) => string[]
        `,
        expected: dedent`
          type MyFunc = (arg: readonly number[]) => readonly string[];
        `,
      },
      {
        name: 'Function type variable',
        source: dedent`
          let fn: (map: Map<string, number>) => Set<string[]>
        `,
        expected: dedent`
          let fn: (map: ReadonlyMap<string, number>) => ReadonlySet<readonly string[]>;
        `,
      },
      {
        name: 'Constructor type alias',
        source: dedent`
          type MyConstructor = new (arg: string[]) => { prop: number[] };
        `,
        expected: dedent`
          type MyConstructor = new (arg: readonly string[]) => Readonly<{ prop: readonly number[] }>;
        `,
      },
    ])('$name', testFn);
  });

  describe('Type literals with a property of an ignored prefix', () => {
    // `Readonly<T>` would make the ignored property readonly too, so such a
    // literal is left unwrapped and its other members are marked readonly in
    // place, as an interface's are.
    test.each([
      {
        name: 'Members other than the ignored one are marked readonly in place',
        source: dedent`
          type T = { mut_a: number[]; b: string[]; readonly c: number };
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly b: readonly string[]; readonly c: number };
        `,
      },
      {
        name: 'An ignored property already marked readonly is left as written',
        source: dedent`
          type T = { readonly mut_a: number[]; b: string[] };
        `,
        expected: dedent`
          type T = { readonly mut_a: number[]; readonly b: readonly string[] };
        `,
      },
      {
        name: 'A string literal name or a computed name of a literal is recognized',
        source: dedent`
          type T = { "mut_a": number[]; ['mut_b']: number[]; [\`mut_c\`]: number[]; d: string[] };
        `,
        expected: dedent`
          type T = { "mut_a": number[]; ['mut_b']: number[]; [\`mut_c\`]: number[]; readonly d: readonly string[] };
        `,
      },
      {
        name: 'An index signature alongside is marked readonly in place',
        source: dedent`
          type T = { mut_a: number[]; [key: string]: unknown };
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly [key: string]: unknown };
        `,
      },
      {
        name: 'Every configured prefix is recognized',
        source: dedent`
          type T = { draftItems: number[]; b: string[] };
          type U = { mutable_items: number[]; b: string[] };
        `,
        expected: dedent`
          type T = { draftItems: number[]; readonly b: readonly string[] };
          type U = { mutable_items: number[]; readonly b: readonly string[] };
        `,
        options: {
          mutableVariablePrefixes: ['draft', 'mutable_'],
          mutablePropertyPrefixes: ['draft', 'mutable_'],
        },
      },
      {
        name: '"mut_" alone is the default: it covers "#mut_" and no longer "_mut_"',
        source: dedent`
          type T = { _mut_items: number[]; b: string[] };
          class C { #mut_items: number[] = []; c: string[] = []; }
        `,
        expected: dedent`
          type T = Readonly<{ _mut_items: readonly number[]; b: readonly string[] }>;
          class C { #mut_items: number[] = []; readonly c: readonly string[] = []; }
        `,
      },
      {
        name: 'Ancestors are wrapped with the shallow Readonly only',
        source: dedent`
          type T = {
            a: {
              b: {
                mut_c: number[];
                d: string[];
              };
            };
          };
        `,
        expected: dedent`
          type T = Readonly<{
            a: Readonly<{
              b: {
                mut_c: number[];
                readonly d: readonly string[];
              };
            }>;
          }>;
        `,
      },
      {
        name: 'Nested in an interface',
        source: dedent`
          interface I {
            a: { mut_b: number[]; c: string[] };
          }
        `,
        expected: dedent`
          interface I {
            readonly a: { mut_b: number[]; readonly c: readonly string[] };
          }
        `,
      },
      {
        name: 'As an array element',
        source: dedent`
          type T = { mut_a: number[] }[];
        `,
        expected: dedent`
          type T = readonly { mut_a: number[] }[];
        `,
      },
      {
        name: 'In a union, it is not merged into the Readonly of the others',
        source: dedent`
          type T = { mut_a: number[]; b: string } | { c: number[] } | { d: string };
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly b: string } | Readonly<{ c: readonly number[] } | { d: string }>;
        `,
      },
      {
        name: 'In an intersection, it is not merged into the Readonly of the others',
        source: dedent`
          type T = { mut_a: number[]; b: string } & { c: number[] };
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly b: string } & Readonly<{ c: readonly number[] }>;
        `,
      },
      {
        name: 'In an intersection under Readonly, it is taken out',
        source: dedent`
          type T = Readonly<{ mut_a: number[]; b: string } & { c: string }>;
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly b: string } & Readonly<{ c: string }>;
        `,
      },
      {
        // Such a `Readonly` is also what earlier versions wrote.
        name: 'A Readonly written around it is taken off',
        source: dedent`
          type T = Readonly<{ mut_a: number[]; b: string[] }>;
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly b: readonly string[] };
        `,
      },
      {
        name: 'Nested Readonly written around it are taken off',
        source: dedent`
          type T = Readonly<Readonly<{ mut_a: number[]; b: string }>>;
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly b: string };
        `,
      },
      {
        name: 'A Readonly written around it in a union is taken off',
        source: dedent`
          type T = Readonly<{ mut_a: number[]; b: string }> | { c: string };
        `,
        expected: dedent`
          type T = { mut_a: number[]; readonly b: string } | Readonly<{ c: string }>;
        `,
      },
      {
        name: 'A Readonly written around it under a Readonly union is taken off',
        source: dedent`
          type T = Readonly<Readonly<{ mut_a: number[] }> | { c: string }>;
        `,
        expected: dedent`
          type T = { mut_a: number[] } | Readonly<{ c: string }>;
        `,
      },
      {
        // That member gets no `readonly` of its own, so the wrapper stays.
        name: 'A member skipped by the ignore comment keeps the Readonly',
        source: dedent`
          type T = Readonly<{
            // transformer-ignore-next-line
            b: string[];
            mut_a: number[];
          }>;
        `,
        expected: dedent`
          type T = Readonly<{
            // transformer-ignore-next-line
            b: string[];
            mut_a: number[];
          }>;
        `,
      },
      {
        name: 'A literal skipped by the ignore comment keeps the Readonly',
        source: dedent`
          type T = Readonly<
            // transformer-ignore-next-line
            { mut_a: number[]; b: string[] }
          >;
        `,
        expected: dedent`
          type T = Readonly<
            // transformer-ignore-next-line
            { mut_a: number[]; b: string[] }
          >;
        `,
      },
      {
        name: 'A literal skipped by the ignore comment in an intersection under Readonly stays under it',
        source: dedent`
          type T = Readonly<
            { c: string } &
            // transformer-ignore-next-line
            { mut_a: number[]; b: string[] }
          >;
        `,
        expected: dedent`
          type T = Readonly<
            { c: string } &
            // transformer-ignore-next-line
            { mut_a: number[]; b: string[] }
          >;
        `,
      },
      {
        name: 'An ignored property skipped by the ignore comment does not keep the Readonly',
        source: dedent`
          type T = {
            // transformer-ignore-next-line
            mut_a: number[];
            b: string[];
          };
        `,
        expected: dedent`
          type T = {
            // transformer-ignore-next-line
            mut_a: number[];
            readonly b: readonly string[];
          };
        `,
      },
      {
        // `Readonly` is what makes a method or an accessor readonly, and
        // neither takes a `readonly` modifier.
        name: 'A literal with a method signature or an accessor is wrapped as before',
        source: dedent`
          type T = { mut_a: number[]; f(): void; b: string[] };
          type U = Readonly<{ mut_a: number[]; get g(): string; set g(v: string) }>;
        `,
        expected: dedent`
          type T = Readonly<{ mut_a: number[]; f(): void; b: readonly string[] }>;
          type U = Readonly<{ mut_a: number[]; get g(): string; set g(v: string) }>;
        `,
      },
      {
        // `Readonly<A> & { ... }` would make an array `A` readonly.
        name: 'In an intersection under Readonly beside a type that may be an array, it stays under it',
        source: dedent`
          type T<A> = Readonly<A & { mut_a: number[]; b: string }>;
        `,
        expected: dedent`
          type T<A> = Readonly<A & { mut_a: number[]; readonly b: string }>;
        `,
      },
      {
        name: 'In an intersection under Readonly beside a primitive, it is taken out',
        source: dedent`
          type T = Readonly<string & { mut_a: number[]; b: string }>;
        `,
        expected: dedent`
          type T = string & { mut_a: number[]; readonly b: string };
        `,
      },
      {
        name: 'An accessor or a method of an ignored prefix is left as written',
        source: dedent`
          type T = { get mut_x(): number[]; set mut_x(v: number[]); mut_f(a: string[]): void; b: string[] };
        `,
        expected: dedent`
          type T = { get mut_x(): number[]; set mut_x(v: number[]); mut_f(a: string[]): void; readonly b: readonly string[] };
        `,
      },
      {
        name: 'A comment after the literal is kept when the Readonly is taken off',
        source: dedent`
          type T = Readonly<{ mut_a: number[]; b: string } /* note */>;
          type U = Readonly<{ mut_a: number[] } // note
          >[];
        `,
        expected: dedent`
          type T = /* note */ { mut_a: number[]; readonly b: string };
          type U =
            // note
            readonly { mut_a: number[] }[];
        `,
      },
      {
        name: 'A Readonly written around a single-member union of a literal with a call signature is kept',
        source: dedent`
          type T = Readonly<| { (): void; mut_a: number[] }>;
        `,
        expected: dedent`
          type T = Readonly<{ (): void; mut_a: number[] }>;
        `,
      },
      {
        name: 'A Readonly written around a literal with a call signature is kept',
        source: dedent`
          type T = Readonly<{ (): void; mut_a: number[]; b: string }>;
        `,
        expected: dedent`
          type T = Readonly<{ (): void; mut_a: number[]; b: string }>;
        `,
      },
      {
        name: 'A member that needs no wrapper does not keep the Readonly',
        source: dedent`
          type T = {
            mut_a: number[];
            mut_f(): void;
            // transformer-ignore-next-line
            readonly b: string;
          };
        `,
        expected: dedent`
          type T = {
            mut_a: number[];
            mut_f(): void;
            // transformer-ignore-next-line
            readonly b: string;
          };
        `,
      },
      {
        name: 'A Readonly written around it under an indexed access is taken off',
        source: dedent`
          type T = Readonly<{ mut_a: number[]; b: string[] }>['b'];
        `,
        expected: dedent`
          type T = { mut_a: number[]; b: readonly string[] }['b'];
        `,
      },
      {
        name: 'A DeepReadonly written explicitly is kept',
        source: dedent`
          type T = DeepReadonly<{ a: { mut_b: number[]; c: string[] } }>;
        `,
        expected: dedent`
          type T = DeepReadonly<{ a: { mut_b: number[]; c: string[] } }>;
        `,
      },
      {
        name: 'Under an indexed access',
        source: dedent`
          type T = { mut_a: number[]; b: string[] }['b'];
        `,
        expected: dedent`
          type T = { mut_a: number[]; b: readonly string[] }['b'];
        `,
      },
      {
        name: 'Without the prefix configured, the literal is wrapped',
        source: dedent`
          type T = { mut_a: number[]; b: string[] };
        `,
        expected: dedent`
          type T = Readonly<{ mut_a: readonly number[]; b: readonly string[] }>;
        `,
        options: { mutableVariablePrefixes: [], mutablePropertyPrefixes: [] },
      },
    ])('$name', testFn);

    test.each([
      dedent`
        type T = {
          a: { mut_b: number[]; c: string[] } | { d: number[] };
          mut_e: { f: string[] };
        };
      `,
      'type T = Readonly<{ mut_a: number[]; b: string }> | { c: string };',
      'type T = Readonly<{ mut_a: number[]; b: string }> & { c: string };',
      'type T = Readonly<{ mut_a: number[] }> | Readonly<{ c: string }>;',
      'type T = Readonly<Readonly<{ mut_a: number[] }> | { c: string }>;',
      'type T = Readonly<{ mut_a: number[]; b: string } & { c: string }>;',
      'type T = { a: string } | { mut_b: number[] } | { c: string };',
      'type T<A> = Readonly<A & { mut_a: number[]; b: string }>;',
      'type T = Readonly<string & { mut_a: number[]; b: string }>;',
      'type T = Readonly<string[] & { mut_a: number[]; b: string }>;',
      'type T = Readonly<(() => void) & { mut_a: number[]; b: string }>;',
      'type T = Readonly<{ mut_a: number[] } & { c: string } & string>;',
      'type T = Readonly<{ mut_a: number[]; b: string } /* note */>;',
      'type T = Readonly<{ mut_a: number[] } // note\n>[];',
      'type T = Readonly<{ mut_a: number[] } /* c */> | { d: string };',
      'type T = Readonly<\n  // transformer-ignore-next-line\n  { mut_a: number[]; b: string[] }\n>;',
    ])(
      'a type literal with an ignored property reaches a fixed point: %s',
      (code) => {
        const once = transformSourceCode(code, false, [
          convertToReadonlyTransformer(),
        ]);

        const twice = transformSourceCode(once, false, [
          convertToReadonlyTransformer(),
        ]);

        expect(twice).toBe(once);
      },
    );
  });

  describe('Call and construct signatures', () => {
    // `Readonly<T>` is a mapped type over `keyof T`, and a call or construct
    // signature is not a property, so wrapping a type literal that carries one
    // silently drops it — the value stops being callable. See #1881.
    test.each([
      {
        name: 'Overloaded call signatures are not wrapped',
        source: dedent`
          const panic: {
            (message: string, options?: { cause?: unknown }): never;
            (error: Error): never;
          } = impl;
        `,
        expected: dedent`
          const panic: {
            (message: string, options?: Readonly<{ cause?: unknown }>): never;
            (error: Error): never;
          } = impl;
        `,
      },
      {
        name: 'A single call signature is not wrapped',
        source: dedent`
          type F = { (arg: number[]): string[] };
        `,
        expected: dedent`
          type F = { (arg: readonly number[]): readonly string[] };
        `,
      },
      {
        name: 'A construct signature is not wrapped',
        source: dedent`
          type C = { new (arg: string[]): { prop: number[] } };
        `,
        expected: dedent`
          type C = { new (arg: readonly string[]): Readonly<{ prop: readonly number[] }> };
        `,
      },
      {
        name: 'Members alongside a call signature are marked readonly in place',
        source: dedent`
          type F = {
            (arg: number[]): void;
            prop: string[];
            [key: string]: unknown;
          };
        `,
        expected: dedent`
          type F = {
            (arg: readonly number[]): void;
            readonly prop: readonly string[];
            readonly [key: string]: unknown;
          };
        `,
      },
      {
        name: 'Members alongside a construct signature are marked readonly in place',
        source: dedent`
          type C = {
            new (arg: string[]): unknown;
            readonly prop: number[];
          };
        `,
        expected: dedent`
          type C = {
            new (arg: readonly string[]): unknown;
            readonly prop: readonly number[];
          };
        `,
      },
      {
        name: 'A callable type literal in a union is left alone',
        source: dedent`
          type T = { (): void } | { a: number[] };
        `,
        expected: dedent`
          type T = { (): void } | Readonly<{ a: readonly number[] }>;
        `,
      },
      {
        name: 'A callable type literal in an intersection is left alone',
        source: dedent`
          type T = { (): void } & { a: number[] };
        `,
        expected: dedent`
          type T = { (): void } & Readonly<{ a: readonly number[] }>;
        `,
      },
      {
        name: 'A nested callable type literal is left alone',
        source: dedent`
          type T = { fn: { (): void }; a: number[] };
        `,
        expected: dedent`
          type T = Readonly<{ fn: { (): void }; a: readonly number[] }>;
        `,
      },
    ])('$name', testFn);

    test('a callable type literal reaches a fixed point', () => {
      const code = dedent`
        const panic: {
          (message: string, options?: { cause?: unknown }): never;
          (error: Error): never;
        } = impl;
      `;

      const once = transformSourceCode(code, false, [
        convertToReadonlyTransformer(),
      ]);

      const twice = transformSourceCode(once, false, [
        convertToReadonlyTransformer(),
      ]);

      expect(twice).toBe(once);
    });
  });

  describe('Generic Types', () => {
    test.each([
      {
        name: 'Generic type parameter in interface',
        source: dedent`
          interface GenericInterface<T> { data: T[]; }
        `,
        expected: dedent`
          interface GenericInterface<T> { readonly data: readonly T[]; }
        `,
      },
      {
        name: 'Generic type parameter in type alias',
        source: dedent`
          type GenericType<T> = { data: T[]; }
        `,
        expected: dedent`
          type GenericType<T> = Readonly<{ data: readonly T[]; }>
        `,
      },
      {
        name: 'Multiple generic type parameters',
        source: dedent`
          type Pair<K, V> = { key: K; value: V[]; }
        `,
        expected: dedent`
          type Pair<K, V> = Readonly<{ key: K; value: readonly V[]; }>;
        `,
      },
      {
        name: 'Generic type with constraints',
        source: dedent`
          type NumberContainer<T extends number> = { values: T[]; }
        `,
        expected: dedent`
          type NumberContainer<T extends number> = Readonly<{ values: readonly T[]; }>;
        `,
      },
      {
        name: 'Generic type with default',
        source: dedent`
          type Container<T = string> = { items: T[]; }
        `,
        expected: dedent`
          type Container<T = string> = Readonly<{ items: readonly T[]; }>;
        `,
      },
      {
        name: 'Nested generic types',
        source: dedent`
          type NestedContainer<T> = { outer: Array<{ inner: T[] }>; }
        `,
        expected: dedent`
          type NestedContainer<T> = Readonly<{ outer: readonly Readonly<{ inner: readonly T[]; }>[]; }>;
        `,
      },
      {
        name: 'Generic type with union',
        source: dedent`
          type Result<T, E> = { data: T; } | { error: E; }
        `,
        expected: dedent`
          type Result<T, E> = Readonly<{ data: T; } | { error: E; }>
        `,
      },
      {
        name: 'Generic type with intersection',
        source: dedent`
          type WithId<T> = { id: string; } & T
        `,
        expected: dedent`
          type WithId<T> = Readonly<{ id: string; }> & T
        `,
      },
      {
        name: 'Generic DeepReadonly usage',
        source: dedent`
          type DeepReadonlyGeneric<T> = DeepReadonly<T>
        `,
        expected: dedent`
          type DeepReadonlyGeneric<T> = DeepReadonly<T>
        `,
      },
      {
        name: 'Complex generic with conditional types',
        source: dedent`
          type MaybeArray<T> = T extends any[] ? T : T[]
        `,
        expected: dedent`
          type MaybeArray<T> = T extends readonly any[] ? T : readonly T[];
        `,
      },
    ])('$name', testFn);
  });

  describe('Canonical readonly forms are stable', () => {
    // Verify canonical forms are stable
    test.each([
      {
        name: 'readonly T[] is unchanged',
        source: dedent`
          type T = readonly string[]
        `,
        expected: dedent`
          type T = readonly string[]
        `,
      },
      {
        name: 'readonly [T1, T2] is unchanged',
        source: dedent`
          type T = readonly [string, number]
        `,
        expected: dedent`
          type T = readonly [string, number]
        `,
      },
      {
        name: 'readonly [T1, ...T2[]] is unchanged',
        source: dedent`
          type T = readonly [string, ...number[]]
        `,
        expected: dedent`
          type T = readonly [string, ...number[]]
        `,
      },
      {
        name: 'ReadonlySet<T> is unchanged',
        source: dedent`
          type T = ReadonlySet<number>
        `,
        expected: dedent`
          type T = ReadonlySet<number>
        `,
      },
      {
        name: 'ReadonlyMap<K, V> is unchanged',
        source: dedent`
          type T = ReadonlyMap<string, boolean>
        `,
        expected: dedent`
          type T = ReadonlyMap<string, boolean>
        `,
      },
      {
        name: 'Readonly<{ a: T }> is unchanged',
        source: dedent`
          type T = Readonly<{ a: string }>
        `,
        expected: dedent`
          type T = Readonly<{ a: string }>
        `,
      },
      {
        name: 'Interface with readonly member is unchanged // Interface itself should not be transformed',
        source: dedent`
          interface I { readonly prop: number; }
        `,
        expected: dedent`
          interface I { readonly prop: number; }
        `,
      },
      {
        name: 'Complex nested readonly is unchanged',
        source: dedent`
          type T = ReadonlyMap<string, readonly Readonly<{ p: readonly boolean[] }>[]>;
        `,
        expected: dedent`
          type T = ReadonlyMap<string, readonly Readonly<{ p: readonly boolean[] }>[]>;
        `,
      },
    ])('$name', testFn);
  });

  describe('Other syntax elements', () => {
    test.each([
      {
        name: 'Typeof on array variable',
        source: dedent`
          const arr = [1, 2];
          type ArrType = typeof arr;
        `,
        expected: dedent`
          const arr = [1, 2];
          type ArrType = typeof arr;
        `,
      },
      {
        name: 'Typeof on object variable',
        source: dedent`
          const obj = { data: [1] };
          type ObjType = typeof obj;
        `,
        expected: dedent`
          const obj = { data: [1] };
          type ObjType = typeof obj;
        `,
      },
      {
        name: 'Indexed access type',
        source: dedent`
          type PropType<T, K extends keyof T> = T[K];
          type A = PropType<{ p: number[] }, "p">;
        `,
        expected: dedent`
          type PropType<T, K extends keyof T> = T[K];
          type A = PropType<Readonly<{ p: readonly number[] }>, "p">;
        `,
      },
      {
        name: 'Indexed access type with array/tuple',
        source: dedent`
          type ElementType<T extends any[]> = T[number]; type B = ElementType<string[][]>;
        `,
        expected: dedent`
          type ElementType<T extends readonly any[]> = T[number]; type B = ElementType<readonly (readonly string[])[]>;
        `,
      },
      {
        name: 'Conditional type',
        source: dedent`
          type Check<T> = T extends string[] ? { value: T } : { error: Error }; type C = Check<number[][]>;
        `,
        expected: dedent`
          type Check<T> = T extends readonly string[] ? Readonly<{ value: T }> : Readonly<{ error: Error }>; type C = Check<readonly (readonly number[])[]>;
        `,
      },
      {
        name: 'Conditional type with complex branches',
        source: dedent`
          type ComplexCondition<T> = T extends Map<string, number[]> ? Set<T>[] : Array<Map<string, T>>;
        `,
        expected: dedent`
          type ComplexCondition<T> = T extends ReadonlyMap<string, readonly number[]> ? readonly ReadonlySet<T>[] : readonly ReadonlyMap<string, T>[];
        `,
      },
      {
        name: 'Conditional type with infer',
        source: dedent`
          type InferArrayItem<T> = T extends (infer I)[] ? { item: I[] } : never; type D = InferArrayItem<Date[]>;
        `,
        expected: dedent`
          type InferArrayItem<T> = T extends readonly (infer I)[] ? Readonly<{ item: readonly I[] }> : never; type D = InferArrayItem<readonly Date[]>;
        `,
      },
      {
        name: 'Conditional type with infer in return position',
        source: dedent`
          type UnwrapArray<T> = T extends Array<infer U> ? U[] : T
        `,

        expected: dedent`
          type UnwrapArray<T> = T extends readonly (infer U)[] ? readonly U[] : T;
        `,
      },
      {
        name: 'Conditional type with infer used in object',
        source: dedent`
          type InferToObject<T> = T extends Set<infer I> ? { item: I[] } : never;
        `,
        expected: dedent`
          type InferToObject<T> = T extends ReadonlySet<infer I> ? Readonly<{ item: readonly I[] }> : never;
        `,
      },
      {
        name: 'Type assertion <T>',
        source: dedent`
          let x = <Map<string, number[]>>{}
        `,
        expected: dedent`
          let x = <ReadonlyMap<string, readonly number[]>>{}
        `,
      },
      {
        name: 'Recursive type alias (linked list)',
        source: dedent`
          type List<T> = { value: T, next: List<T> | null };
          let list: List<number[]>;
        `,
        expected: dedent`
          type List<T> = Readonly<{ value: T, next: List<T> | null }>;
          let list: List<readonly number[]>;
        `,
      },
      {
        name: 'Recursive type alias (tree)',
        source: dedent`
          type Tree<T> = { value: T; children: Tree<T>[] }; let tree: Tree<{ id: number[] }>;
        `,
        expected: dedent`
          type Tree<T> = Readonly<{ value: T; children: readonly Tree<T>[] }>; let tree: Tree<Readonly<{ id: readonly number[] }>>;
        `,
      },
      {
        name: 'Code with comments near types',
        source: dedent`
          // Single line comment
          type /* Block Comment */ WithComments = {
            prop1: string[]; // Trailing comment
            /* Another block */
            prop2: /* member type comment */ Readonly< /* member type inner comment */ number[]>;
            /* End block */
          };
        `,
        expected: dedent`
          // Single line comment
          type /* Block Comment */ WithComments = Readonly<{
            prop1: readonly string[]; // Trailing comment
            /* Another block */
            prop2: /* member type comment */ /* member type inner comment */ readonly number[];
            /* End block */
          }>;
        `,
      },

      {
        name: 'Class implements clause',
        source: dedent`
          interface IBox<T> { value: T[]; }
          class BoxImpl implements IBox<string[]> {
            value: string[];
            constructor() { this.value = []; }
          }
        `,
        expected: dedent`
          interface IBox<T> { readonly value: readonly T[]; }
          class BoxImpl implements IBox<readonly string[]> {
            readonly value: readonly string[];
            constructor() { this.value = []; }
          }
        `,
      },
      {
        name: 'Class extends with generics',
        source: dedent`
          class Base<T> { item: T[] }
          class Derived extends Base<string[]> {}
        `,
        expected: dedent`
          class Base<T> { readonly item: readonly T[] }
          class Derived extends Base<readonly string[]> {}
        `,
      },
      {
        name: 'Function type variable',
        source: dedent`
          let foo: () => number
        `,
        expected: dedent`
          let foo: () => number
        `,
      },
      {
        name: 'Destructuring assignment with tuple type',
        source: dedent`
          const [x, y]: [number[], number[]] = [[1, 2, 3], [4, 5, 6]]
        `,
        expected: dedent`
          const [x, y]: readonly [readonly number[], readonly number[]] = [[1, 2, 3], [4, 5, 6]];
        `,
      },
      {
        name: 'Namespace containing type alias',
        source: dedent`
          namespace X {
            type TypeAlias = {
              a: number[]
            };
          }
        `,
        expected: dedent`
          namespace X {
            type TypeAlias = Readonly<{
              a: readonly number[]
            }>;
          }
        `,
      },
      {
        name: 'Module containing type alias',
        source: dedent`
          module X {
            type TypeAlias = {
              a: number[]
            };
          }
        `,
        expected: dedent`
          module X {
            type TypeAlias = Readonly<{
              a: readonly number[]
            }>;
          }
        `,
      },
    ])('$name', testFn);
  });

  describe('mutableVariablePrefixes and mutablePropertyPrefixes options', () => {
    test.each([
      {
        name: 'Variable declarations',
        source: dedent`
          const mut_foo: string[] = []
        `,
        expected: dedent`
          const mut_foo: string[] = []
        `,
      },
      {
        name: 'Function declarations',
        source: dedent`
          function mut_foo(a: readonly number[], b: Promise<number[]>) {}
        `,
        expected: dedent`
          function mut_foo(a: readonly number[], b: Promise<number[]>) {}
        `,
      },
      {
        name: 'Type aliases',
        source: dedent`
          type MutableFoo = number[]
        `,
        expected: dedent`
          type MutableFoo = number[]
        `,
      },
      {
        name: 'Ignore variable with prefix',
        source: dedent`
          type T = { mut_value: number[]; normalValue: string[] }
        `,
        expected: dedent`
          type T = {
            mut_value: number[];
            readonly normalValue: readonly string[];
          };
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Multiple ignore prefixes',
        source: dedent`
          type T = { mut_value: number[]; mutable_data: string[]; normalValue: boolean[] };
        `,
        expected: dedent`
          type T = {
            mut_value: number[];
            mutable_data: string[];
            readonly normalValue: readonly boolean[];
          };
        `,
        options: {
          mutableVariablePrefixes: ['mut_', 'mutable_'],
          mutablePropertyPrefixes: ['mut_', 'mutable_'],
        },
      },
      {
        name: 'Ignore prefix in nested properties',
        source: dedent`
          type T = {
            data: {
              mut_items: number[];
              items: string[];
            };
          };
        `,
        expected: dedent`
          type T = Readonly<{
            data: {
              mut_items: number[];
              readonly items: readonly string[];
            };
          }>;
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Ignore prefix in interface',
        source: dedent`
          interface User {
            mut_permissions: string[];
            roles: string[];
          }
        `,
        expected: dedent`
          interface User {
            mut_permissions: string[];
            readonly roles: readonly string[];
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Ignore prefixes for various name node types in interface',
        source: dedent`
          interface I {
            mut_a: string[]; // Identifier
            #mut_x: string[]; // PrivateIdentifier
            "mut_b": string[]; // StringLiteral
            ['mut_c']: string[]; // ComputedPropertyName with StringLiteral
            ['mu'  + 't_d']: string[]; // ComputedPropertyName
          }
        `,
        expected: dedent`
          interface I {
            mut_a: string[]; // Identifier
            #mut_x: string[]; // PrivateIdentifier
            "mut_b": string[]; // StringLiteral
            ['mut_c']: string[]; // ComputedPropertyName with StringLiteral
            readonly ['mu'  + 't_d']: readonly string[]; // ComputedPropertyName
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Ignore prefix with index signature',
        source: dedent`
          type T = {
            mut_items: {
              [key: string]: number[];
            };
          };
        `,
        expected: dedent`
          type T = {
            mut_items: {
              [key: string]: number[];
            };
          };
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Index signature in ignored property',
        source: dedent`
          interface Store {
            mut_data: {
              [key: string]: string[];
            };
          }
        `,
        expected: dedent`
          interface Store {
            mut_data: {
              [key: string]: string[];
            };
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Type alias with ignored prefix',
        source: dedent`
          type MutableConfig = {
            items: string[];
          };
        `,
        expected: dedent`
          type MutableConfig = {
            items: string[];
          };
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Function with ignored prefix',
        source: dedent`
          function mut_process(data: string[]): number[] { return []; }
        `,
        expected: dedent`
          function mut_process(data: string[]): number[] { return []; }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Class with ignored prefix',
        source: dedent`
          class MutableStore {
            items: string[] = [];
          }
        `,
        expected: dedent`
          class MutableStore {
            items: string[] = [];
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Variable declaration with ignored prefix',
        source: dedent`
          const mut_items: string[] = []
        `,
        expected: dedent`
          const mut_items: string[] = []
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Generic type with ignored prefix',
        source: dedent`
          type MutableList<T> = {
            items: T[]
          }
        `,
        expected: dedent`
          type MutableList<T> = {
            items: T[];
          };
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Union type with ignored prefix members',
        source: dedent`
          type Result = MutableSuccess | Error;
          type MutableSuccess = {
            data: string[]
          };
        `,
        expected: dedent`
          type Result = MutableSuccess | Error;
          type MutableSuccess = {
            data: string[];
          };
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Property with ignored prefix in class',
        source: dedent`
          class Store {
            mut_items: string[] = [];
            items: number[] = [];
          }
        `,
        expected: dedent`
          class Store {
            mut_items: string[] = [];
            readonly items: readonly number[] = [];
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Method parameter with ignored prefix',
        source: dedent`
          class Store {
            process(mut_data: string[], data: number[]) {}
          }
        `,
        expected: dedent`
          class Store {
            process(mut_data: string[], data: readonly number[]) {}
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Function expression with ignored prefix',
        source: dedent`
          const fn = function mut_process(data: string[]): number[] { return []; }
        `,
        expected: dedent`
          const fn = function mut_process(data: string[]): number[] { return []; }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Array binding pattern in variable declaration (not implemented)',
        source: dedent`
          const [mut_first, mut_second]: [string[], number[]] = [[], []];
        `,
        expected: dedent`
          const [mut_first, mut_second]: readonly [readonly string[], readonly number[]] = [[], []];
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        // The binding pattern itself is not looked at (see the TODO in
        // `transformNode`); the type literal is left as is for its properties.
        name: 'Object binding pattern in variable declaration (not implemented)',
        source: dedent`
          const { mut_arr, mut_obj }: { mut_arr: string[], mut_obj: number[] } = { mut_arr: [], mut_obj: [] };
        `,
        expected: dedent`
          const { mut_arr, mut_obj }: { mut_arr: string[], mut_obj: number[] } = { mut_arr: [], mut_obj: [] };
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Parameter with ignored prefix in class constructor',
        source: dedent`
          class Example {
            constructor(mut_config: string[]) {}
          }
        `,
        expected: dedent`
          class Example {
            constructor(mut_config: string[]) {}
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Parameter with ignored prefix in type literal method',
        source: dedent`
          type Handler = {
            process(mut_data: string[]): void;
          }
        `,
        expected: dedent`
          type Handler = Readonly<{
            process(mut_data: string[]): void;
          }>;
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Multiple parameters with ignored prefix',
        source: dedent`
          interface API {
            update(mut_id: string, mut_data: object[], data: string[]): void;
          }
        `,
        expected: dedent`
          interface API {
            update(mut_id: string, mut_data: object[], data: readonly string[]): void;
          }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'Arrow function with ignored prefix parameters',
        source: dedent`
          const handler = (mut_event: Event[], event: CustomEvent[]) => {};
        `,
        expected: dedent`
          const handler = (mut_event: Event[], event: readonly CustomEvent[]) => {};
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: '"draft" is not a default prefix',
        source: dedent`
          const handler = (draft: Event[], event: CustomEvent[]) => {};
          type T = { draft: boolean; items: string[] };
        `,
        expected: dedent`
          const handler = (draft: readonly Event[], event: readonly CustomEvent[]) => {};
          type T = Readonly<{ draft: boolean; items: readonly string[] }>;
        `,
      },
      {
        name: '"Mutable" and "mut_" are the default type prefixes',
        source: dedent`
          type MutableFoo = { a: string[] };
          interface MutableBar { a: string[] }
          class MutableBaz { a: string[] = []; }
          const Q = class MutableQ { a: string[] = []; };
          type mut_Qux = { a: string[] };
          type Foo = { a: MutableFoo[] };
        `,
        expected: dedent`
          type MutableFoo = { a: string[] };
          interface MutableBar { a: string[] }
          class MutableBaz { a: string[] = []; }
          const Q = class MutableQ { a: string[] = []; };
          type mut_Qux = { a: string[] };
          type Foo = Readonly<{ a: readonly MutableFoo[] }>;
        `,
      },
      {
        name: 'Variable and property prefixes are separate',
        source: dedent`
          const handler = (draft: Event[]) => {};
          type T = { draft: boolean; items: string[] };
        `,
        expected: dedent`
          const handler = (draft: Event[]) => {};
          type T = Readonly<{ draft: boolean; items: readonly string[] }>;
        `,
        options: { mutableVariablePrefixes: ['draft'] },
      },
      {
        name: 'Each kind of name is matched against its own list: variables',
        source: dedent`
          type mut_T = { a: string[] };
          interface mut_I { a: string[] }
          class mut_C { a: string[] = []; }
          function mut_f(a: string[]): void {}
          const mut_x: string[] = [];
          type U = [mut_a: string[], b: string[]];
          class D { #mut_p: string[] = []; 'mut_q': string[] = []; }
          type V = { mut_r: string[]; s: string[] };
          interface J { mut_a: string[]; f(mut_p: string[]): void }
          type W = { mut_m(): string[]; b: string[] };
          class E { mut_m(x: string[]): string[] { return []; } get mut_g(): string[] { return []; } }
        `,
        expected: dedent`
          type mut_T = Readonly<{ a: readonly string[] }>;
          interface mut_I { readonly a: readonly string[] }
          class mut_C { readonly a: readonly string[] = []; }
          function mut_f(a: string[]): void {}
          const mut_x: string[] = [];
          type U = readonly [mut_a: readonly string[], b: readonly string[]];
          class D { readonly #mut_p: readonly string[] = []; readonly 'mut_q': readonly string[] = []; }
          type V = Readonly<{ mut_r: readonly string[]; s: readonly string[] }>;
          interface J { readonly mut_a: readonly string[]; f(mut_p: string[]): void }
          type W = Readonly<{ mut_m(): readonly string[]; b: readonly string[] }>;
          class E { mut_m(x: readonly string[]): readonly string[] { return []; } get mut_g(): readonly string[] { return []; } }
        `,
        options: {
          mutableVariablePrefixes: ['mut_'],
          mutableTypePrefixes: [],
          mutablePropertyPrefixes: [],
        },
      },
      {
        name: 'Each kind of name is matched against its own list: types',
        source: dedent`
          type mut_T = { a: string[] };
          interface mut_I { a: string[] }
          class mut_C { a: string[] = []; }
          function mut_f(a: string[]): void {}
          const mut_x: string[] = [];
          type U = [mut_a: string[], b: string[]];
          class D { #mut_p: string[] = []; 'mut_q': string[] = []; }
          type V = { mut_r: string[]; s: string[] };
          interface J { mut_a: string[]; f(mut_p: string[]): void }
          type W = { mut_m(): string[]; b: string[] };
          class E { mut_m(x: string[]): string[] { return []; } get mut_g(): string[] { return []; } }
        `,
        expected: dedent`
          type mut_T = { a: string[] };
          interface mut_I { a: string[] }
          class mut_C { a: string[] = []; }
          function mut_f(a: readonly string[]): void {}
          const mut_x: readonly string[] = [];
          type U = readonly [mut_a: readonly string[], b: readonly string[]];
          class D { readonly #mut_p: readonly string[] = []; readonly 'mut_q': readonly string[] = []; }
          type V = Readonly<{ mut_r: readonly string[]; s: readonly string[] }>;
          interface J { readonly mut_a: readonly string[]; f(mut_p: readonly string[]): void }
          type W = Readonly<{ mut_m(): readonly string[]; b: readonly string[] }>;
          class E { mut_m(x: readonly string[]): readonly string[] { return []; } get mut_g(): readonly string[] { return []; } }
        `,
        options: {
          mutableVariablePrefixes: [],
          mutableTypePrefixes: ['mut_'],
          mutablePropertyPrefixes: [],
        },
      },
      {
        name: 'Each kind of name is matched against its own list: properties',
        source: dedent`
          type mut_T = { a: string[] };
          interface mut_I { a: string[] }
          class mut_C { a: string[] = []; }
          function mut_f(a: string[]): void {}
          const mut_x: string[] = [];
          type U = [mut_a: string[], b: string[]];
          class D { #mut_p: string[] = []; 'mut_q': string[] = []; }
          type V = { mut_r: string[]; s: string[] };
          interface J { mut_a: string[]; f(mut_p: string[]): void }
          type W = { mut_m(): string[]; b: string[] };
          class E { mut_m(x: string[]): string[] { return []; } get mut_g(): string[] { return []; } }
        `,
        expected: dedent`
          type mut_T = Readonly<{ a: readonly string[] }>;
          interface mut_I { readonly a: readonly string[] }
          class mut_C { readonly a: readonly string[] = []; }
          function mut_f(a: readonly string[]): void {}
          const mut_x: readonly string[] = [];
          type U = readonly [mut_a: string[], b: readonly string[]];
          class D { #mut_p: string[] = []; 'mut_q': string[] = []; }
          type V = { mut_r: string[]; readonly s: readonly string[] };
          interface J { mut_a: string[]; f(mut_p: readonly string[]): void }
          type W = { mut_m(): string[]; readonly b: readonly string[] };
          class E { mut_m(x: string[]): string[] { return []; } get mut_g(): string[] { return []; } }
        `,
        options: {
          mutableVariablePrefixes: [],
          mutableTypePrefixes: [],
          mutablePropertyPrefixes: ['mut_'],
        },
      },
      {
        name: 'A property prefix with a "#" covers private names only',
        source: dedent`
          class C { #mut_a: string[] = []; mut_b: string[] = []; }
        `,
        expected: dedent`
          class C { #mut_a: string[] = []; readonly mut_b: readonly string[] = []; }
        `,
        options: { mutablePropertyPrefixes: ['#mut_'] },
      },
      {
        name: 'A property prefix does not apply to variables',
        source: dedent`
          const handler = (draft: Event[]) => {};
          type T = { draft: boolean; items: string[] };
        `,
        expected: dedent`
          const handler = (draft: readonly Event[]) => {};
          type T = { draft: boolean; readonly items: readonly string[] };
        `,
        options: { mutablePropertyPrefixes: ['draft'] },
      },
      {
        name: 'A constructor parameter property is a property',
        source: dedent`
          class C {
            draftA: string[] = [];
            constructor(private draftB: string[], readonly draftD: string[], draftC: string[]) {}
          }
        `,
        expected: dedent`
          class C {
            draftA: string[] = [];
            constructor(private draftB: string[], readonly draftD: string[], draftC: readonly string[]) {}
          }
        `,
        options: { mutablePropertyPrefixes: ['draft'] },
      },
      {
        name: 'A constructor parameter that is not a property is a variable',
        source: dedent`
          class C {
            draftA: string[] = [];
            constructor(private draftB: string[], draftC: string[]) {}
          }
        `,
        expected: dedent`
          class C {
            readonly draftA: readonly string[] = [];
            constructor(private readonly draftB: readonly string[], draftC: string[]) {}
          }
        `,
        options: { mutableVariablePrefixes: ['draft'] },
      },
    ])('$name', testFn);

    test('the removed ignorePrefixes option is refused', () => {
      expect(() =>
        convertToReadonlyTransformer(
          // @ts-expect-error removed in 4.0.0
          { ignorePrefixes: ['mut_'] },
        ),
      ).toThrow('mutableVariablePrefixes');
    });

    test('an unset ignorePrefixes option is accepted', () => {
      expect(() =>
        convertToReadonlyTransformer(
          // @ts-expect-error removed in 4.0.0
          { ignorePrefixes: undefined },
        ),
      ).not.toThrow();
    });
  });

  describe('Disable comment handling', () => {
    test.each([
      {
        name: 'Skip Array type with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          type Foo = number[]; // Should not change to readonly number[]
        `,
        expected: dedent`
          // transformer-ignore-next-line
          type Foo = number[]; // Should not change to readonly number[]
        `,
      },
      {
        name: 'Skip Generic Array type with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          type Bar = Array<string>; // Should not change to readonly string[]
        `,
        expected: dedent`
          // transformer-ignore-next-line
          type Bar = Array<string>; // Should not change to readonly string[]
        `,
      },
      {
        name: 'Skip Tuple type with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          type Baz = [number, string]; // Should not change to readonly [...]
        `,
        expected: dedent`
          // transformer-ignore-next-line
          type Baz = [number, string]; // Should not change to readonly [...]
        `,
      },
      {
        name: 'Skip Set type with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          type Qux = Set<number>; // Should not change to ReadonlySet
        `,
        expected: dedent`
          // transformer-ignore-next-line
          type Qux = Set<number>; // Should not change to ReadonlySet
        `,
      },
      {
        name: 'Skip Map type with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          type Quux = Map<string, boolean>; // Should not change to ReadonlyMap
        `,
        expected: dedent`
          // transformer-ignore-next-line
          type Quux = Map<string, boolean>; // Should not change to ReadonlyMap
        `,
      },
      {
        name: 'Skip Interface property with disable comment',
        source: dedent`
          interface MyInterface {
            // transformer-ignore-next-line
            prop: string[]; // This specific property should be skipped
            anotherProp: number[]; // This should still be transformed
          }
        `,
        expected: dedent`
          interface MyInterface {
            // transformer-ignore-next-line
            prop: string[]; // This specific property should be skipped
            readonly anotherProp: readonly number[]; // This should still be transformed
          }
        `,
      },
      {
        name: 'Skip whole Interface with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          interface MyInterface {
            prop: string[]; // Should not change
            anotherProp: number[]; // Should not change
          }
        `,
        expected: dedent`
          // transformer-ignore-next-line
          interface MyInterface {
            prop: string[]; // Should not change
            anotherProp: number[]; // Should not change
          }
        `,
      },
      {
        name: 'Skip Class property with disable comment',
        source: dedent`
          class MyClass {
            // transformer-ignore-next-line
            prop: number[] = []; // This specific property should be skipped
            another: boolean[] = []; // This should still be transformed
          }
        `,
        expected: dedent`
          class MyClass {
            // transformer-ignore-next-line
            prop: number[] = []; // This specific property should be skipped
            readonly another: readonly boolean[] = []; // This should still be transformed
          }
        `,
      },
      {
        name: 'Skip whole Class with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          class MyClass {
            prop: number[] = []; // Should not change
            another: boolean[] = []; // Should not change
          }
        `,
        expected: dedent`
          // transformer-ignore-next-line
          class MyClass {
            prop: number[] = []; // Should not change
            another: boolean[] = []; // Should not change
          }
        `,
      },
      {
        name: 'Skip Function parameter type with disable comment',
        source: dedent`
          function myFunc(
            a: string[], // Should be transformed
            // transformer-ignore-next-line
            b: Map<string, number>, // Should be skipped
            c: Set<boolean> // Should be transformed
          ) {}
        `,
        expected: dedent`
          function myFunc(
            a: readonly string[], // Should be transformed
            // transformer-ignore-next-line
            b: Map<string, number>, // Should be skipped
            c: ReadonlySet<boolean> // Should be transformed
          ) {}
        `,
      },
      {
        name: 'Skip whole Function declaration with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          function myFunc(a: string[], b: Map<string, number>): Set<boolean>[] {} // Should not change
        `,
        expected: dedent`
          // transformer-ignore-next-line
          function myFunc(a: string[], b: Map<string, number>): Set<boolean>[] {} // Should not change
        `,
      },
      {
        name: 'Skip Function return type with disable comment',
        source: dedent`
          function myFunc(
            a: string[] // Param should be transformed
          ):
            // transformer-ignore-next-line
            Set<number>[] {} // Return type should be skipped
        `,
        expected: dedent`
          function myFunc(
            a: readonly string[] // Param should be transformed
          ):
            // transformer-ignore-next-line
            Set<number>[] {} // Return type should be skipped
        `,
      },
      {
        name: 'Skip Type literal with disable comment',
        source: dedent`
          // transformer-ignore-next-line
          type Ignored = { x: number[] }; // Should not change to Readonly<{...}>
        `,
        expected: dedent`
          // transformer-ignore-next-line
          type Ignored = { x: number[] }; // Should not change to Readonly<{...}>
        `,
      },
      {
        name: 'Disable comment only affects next line (mixed constructs)',
        source: dedent`
          type A = number[]; // Should be transformed
          // transformer-ignore-next-line
          type B = string[]; // Should be skipped
          type C = boolean[]; // Should be transformed
        `,
        expected: dedent`
          type A = readonly number[]; // Should be transformed
          // transformer-ignore-next-line
          type B = string[]; // Should be skipped
          type C = readonly boolean[]; // Should be transformed
        `,
      },
      {
        name: 'File scope transformer-ignore',
        source: dedent`
          /* transformer-ignore */
          type A = number[]; // Should be skipped
          type B = string[]; // Should be skipped
          type C = boolean[]; // Should be skipped
        `,
        expected: dedent`
          /* transformer-ignore */
          type A = number[]; // Should be skipped
          type B = string[]; // Should be skipped
          type C = boolean[]; // Should be skipped
        `,
      },
    ])('$name', testFn);
  });

  describe('shouldAvoidParenthesesForReadonly', () => {
    test.each([
      {
        name: 'Type predicate with array - avoid parentheses',
        source: dedent`
          function isStringArray(x: unknown): x is string[] {
            return Array.isArray(x);
          }
        `,
        expected: dedent`
          function isStringArray(x: unknown): x is readonly string[] {
            return Array.isArray(x);
          }
        `,
      },
      {
        name: 'Type predicate with tuple - avoid parentheses',
        source: dedent`
          function isTuple(x: unknown): x is [string, number] {
            return Array.isArray(x) && x.length === 2;
          }
        `,
        expected: dedent`
          function isTuple(x: unknown): x is readonly [string, number] {
            return Array.isArray(x) && x.length === 2;
          }
        `,
      },
      {
        name: 'Type predicate with Readonly<T[]> - avoid parentheses',
        source: dedent`
          function isArray(x: unknown): x is Readonly<string[]> {
            return Array.isArray(x);
          }
        `,
        expected: dedent`
          function isArray(x: unknown): x is readonly string[] {
            return Array.isArray(x);
          }
        `,
      },
      {
        name: 'Type predicate with Readonly<[T, U]> - avoid parentheses',
        source: dedent`
          function isTuple(x: unknown): x is Readonly<[string, number]> {
            return Array.isArray(x);
          }
        `,
        expected: dedent`
          function isTuple(x: unknown): x is readonly [string, number] {
            return Array.isArray(x);
          }
        `,
      },
      {
        name: 'Non-type predicate context - keep parentheses (handled by formatter)',
        source: dedent`
          type T = Readonly<string[]>;
        `,
        expected: dedent`
          type T = readonly string[];
        `,
      },
      {
        name: 'Function return type - keep parentheses (handled by formatter)',
        source: dedent`
          function foo(): Readonly<number[]> {
            return [];
          }
        `,
        expected: dedent`
          function foo(): readonly number[] {
            return [];
          }
        `,
      },
    ])('$name', testFn);
  });

  describe('Error Cases', () => {
    test('Invalid DeepReadonlyTypeName', () => {
      expect(() => {
        // eslint-disable-next-line vitest/no-restricted-vi-methods
        vi.spyOn(console, 'debug').mockImplementation(() => {});

        // eslint-disable-next-line vitest/no-restricted-vi-methods
        vi.spyOn(console, 'log').mockImplementation(() => {});

        const source = dedent`
          type T = number[];
        `;

        transformSourceCode(source, false, [
          convertToReadonlyTransformer({
            DeepReadonly: {
              typeName: 'Readonly',
            },
          }),
        ]);
      }).toThrow(
        'Invalid DeepReadonly typeName "Readonly" passed to convertToReadonlyType',
      );
    });

    test('Unexpected number of type arguments for Array', () => {
      expect(() => {
        // eslint-disable-next-line vitest/no-restricted-vi-methods
        vi.spyOn(console, 'debug').mockImplementation(() => {});

        // eslint-disable-next-line vitest/no-restricted-vi-methods
        vi.spyOn(console, 'log').mockImplementation(() => {});

        const source = dedent`
          type T = Array<number, string>;
        `; // Invalid Array usage

        transformSourceCode(source, false, [convertToReadonlyTransformer()]);
      }).toThrow('Unexpected number of type arguments');
    });
  });
});

const toUnionAndIntersectionTestCase = ({
  title,
  testCase,
}: Readonly<{
  title: (op: 'Union' | 'Intersection') => string;
  testCase: (op: '|' | '&') => Readonly<{
    source: string;
    expected: string;
    debug?: boolean;
  }>;
}>): readonly Readonly<{
  name: string;
  source: string;
  expected: string;
}>[] =>
  (['|', '&'] as const).map((op) => ({
    name: title(op === '&' ? 'Intersection' : 'Union'),
    ...testCase(op),
  }));

describe('idempotency', () => {
  test('a union whose members carry leading whitespace reaches a fixed point', () => {
    // Whitespace in front of a member, joined with a separator that adds its
    // own, compounds when left alone, and a file with `// prettier-ignore` on a
    // long union grows by one space per member on every run — nothing
    // downstream normalizes it back.
    const code = [
      '// prettier-ignore',
      'export type P = ',
      '    (0 |  0.1 |  0.2 |  0.3);',
      '',
    ].join('\n');

    const once = transformSourceCode(code, false, [
      convertToReadonlyTransformer(),
    ]);

    const twice = transformSourceCode(once, false, [
      convertToReadonlyTransformer(),
    ]);

    expect(twice).toBe(once);
  });

  test('comments on union members survive rounds of the codemod and Prettier', async () => {
    // `fix:codemod` runs the codemod and then Prettier. The codemod leaves a
    // union it does not change as written, so each round is Prettier's alone.
    // A comment lost in one round or copied in the next shows up only across
    // several of them.
    const code = dedent`
      export type ProbeStore =
        /** Kept until the browser is closed. */
        | 'session'
        /** Kept until it is forgotten. */
        | 'device';
    `;

    const round = async (src: string): Promise<string> =>
      prettier.format(
        transformSourceCode(src, false, [convertToReadonlyTransformer()]),
        {
          parser: 'typescript',
          plugins: [prettierPluginTypeScript, prettierPluginEstree],
        },
      );

    const round1 = await round(code);

    const round2 = await round(round1);

    const round3 = await round(round2);

    expect(round1).toBe(
      `${dedent`
        export type ProbeStore =
          /** Kept until the browser is closed. */
          | "session"
          /** Kept until it is forgotten. */
          | "device";
      `}\n`,
    );

    expect(round2).toBe(round1);

    expect(round3).toBe(round1);
  });
});

describe('convertToReadonlyTransformer, a mapped type', () => {
  test.each([
    {
      name: 'keeps the comments and the layout it does not change',
      source: dedent`
        type T = {
          // key
          readonly [K in A]?: 1; // value
        };
      `,
      expected: dedent`
        type T = Readonly<{
          // key
          [K in A]?: 1; // value
        }>;
      `,
    },
    {
      name: 'keeps a comment inside the modifier it takes off',
      source: 'type T = { - /* a */ readonly /* b */ [K in A as B]-?: 1 };',
      expected: 'type T = Readonly<{ /* a */ /* b */ [K in A as B]-?: 1 }>;',
    },
  ] as const)('$name', testFn);

  test('is left as written under a `Readonly`, a value of several lines included', () => {
    const source = dedent`
      type T = Readonly<{ [K in A]: Readonly<{
        x: 1;
      }> }>;
    `;

    assert.strictEqual(raw(source), source);
  });
});

describe('convertToReadonlyTransformer, unformatted', () => {
  // What the transformer leaves alone it leaves as written, layout included. What
  // it does write is compared formatted everywhere else: the parentheses in it
  // are for a formatter to take off.
  test.each([
    'type F = () => Promise<void> | void;',
    'function f(): Promise<void> | void {}',
    'type U = string | number;',
    'type I = A & B;',
    'type T = A & (() => void);',
    'type T = A | (B & C);',
    'type T = A | (B & C /* d */);',
    // The groups the transformer sorts members into would put the array last.
    'type T = string | readonly A[] | number;',
    dedent`
      type T =
        | string
        | number;
    `,
    'type T<X> = X extends string | readonly A[] | number | infer U extends string ? U : never;',
  ] as const)(
    'leaves a union or intersection it does not change as written: %s',
    (source) => {
      assert.strictEqual(raw(source), source);
    },
  );
});

/** The output of the transformer, before any formatter. */
const raw = (source: string): string =>
  transformSourceCode(source, false, [convertToReadonlyTransformer()]);

describe('convertToReadonlyTransformer, a type spliced into the one around it', () => {
  test.each([
    {
      name: 'a union with a leading `|` after another member',
      source: dedent`
        type T = string[] | Readonly<
          | { a: 1 }
          | undefined
        >;
      `,
      expected: dedent`
        type T = readonly string[] | (Readonly<{ a: 1 }> | undefined);
      `,
    },
    {
      name: 'a union with a leading `|` merged into a `DeepReadonly`',
      source: dedent`
        type T = DeepReadonly<C> | DeepReadonly<
          | A
          | B
        >;
      `,
      expected: dedent`
        type T = DeepReadonly<C | A
          | B>;
      `,
    },
    {
      name: 'a comment in front of the leading `|` stays',
      source: 'type T = DeepReadonly<C> | DeepReadonly</* a */ | A | B>;',
      expected: 'type T = DeepReadonly<C | /* a */  A | B>;',
    },
    {
      name: 'a union under a nested `DeepReadonly` in an array',
      source: 'type T = DeepReadonly<{ items: DeepReadonly<A | B>[] }>;',
      expected: 'type T = DeepReadonly<{ items: (A | B)[] }>;',
    },
    {
      name: 'a union under a nested `DeepReadonly` in an intersection',
      source: 'type T = DeepReadonly<C & DeepReadonly<A | B>>;',
      expected: 'type T = DeepReadonly<C & (A | B)>;',
    },
    {
      name: 'a union under a nested `DeepReadonly` in a union',
      source: 'type T = DeepReadonly<DeepReadonly<A | B> | C[]>;',
      expected: 'type T = DeepReadonly<(A | B) | C[]>;',
    },
    {
      name: 'a union under a nested `DeepReadonly` in a property',
      source: 'type T = DeepReadonly<{ a: DeepReadonly<A | B> }>;',
      expected: 'type T = DeepReadonly<{ a: A | B }>;',
    },
    {
      name: 'a function type under a nested `DeepReadonly` in an array',
      source: 'type T = DeepReadonly<DeepReadonly<() => void>[]>;',
      expected: 'type T = DeepReadonly<(() => void)[]>;',
    },
    {
      name: 'a function type under a nested `Readonly` in an array',
      source: 'type T = DeepReadonly<Readonly<() => void>[]>;',
      expected: 'type T = DeepReadonly<(() => void)[]>;',
    },
    {
      name: 'a union under a nested `DeepReadonly` in an indexed access',
      source: "type T = DeepReadonly<DeepReadonly<A | B>['x']>;",
      expected: "type T = DeepReadonly<(A | B)['x']>;",
    },
    {
      name: 'a readonly array under a redundant `Readonly` in an optional element',
      source: 'type T = readonly [Readonly<readonly A[]>?];',
      expected: 'type T = readonly [(readonly A[])?];',
    },
    {
      name: 'an `infer` under a nested `Readonly` in an array',
      source:
        'type T<X> = X extends DeepReadonly<Readonly<infer U>[]> ? U : never;',
      expected: 'type T<X> = X extends DeepReadonly<(infer U)[]> ? U : never;',
    },
    {
      name: 'a constrained `infer` under a nested `DeepReadonly` in a union',
      source:
        'type T<X> = X extends DeepReadonly<DeepReadonly<infer U extends string> | B> ? U : never;',
      expected:
        'type T<X> = X extends DeepReadonly<(infer U extends string) | B> ? U : never;',
    },
    {
      name: 'a bare constrained `infer` in a union that is not rewritten',
      source:
        'type T<X> = X extends A | string[] | infer U extends string ? 1 : 2;',
      expected:
        'type T<X> = X extends A | readonly string[] | (infer U extends string) ? 1 : 2;',
    },
    {
      name: 'a readonly array under a redundant `Readonly` in an array',
      source: 'type T = Readonly<readonly A[]>[];',
      expected: 'type T = (readonly (readonly A[])[]);',
    },
    {
      name: 'a comment between a type and the `>` of the wrapper taken off',
      source: dedent`
        type T = DeepReadonly<{
          items: DeepReadonly<
            A | B // c
          >[];
        }>;
      `,
      expected: dedent`
        type T = DeepReadonly<{
          items: (A | B)[]; // c
        }>;
      `,
    },
    {
      name: 'a comment between the last merged type and the `>` of its wrapper',
      source:
        'type T = DeepReadonly<A> | DeepReadonly<B | C /* c */> | number;',
      expected: 'type T = DeepReadonly<A | B | /* c */ C> | number;',
    },
  ] as const)('$name', testFn);

  const withDirective = ([head, tail]: readonly [
    head: string,
    tail: string,
  ]): readonly string[] =>
    (['{ readonly b: C[] }', '[C[]]'] as const).flatMap((type) =>
      (['', ' // why', ' /* why */'] as const).map(
        (after) => dedent`
          type T = ${head}
            // transformer-ignore-next-line
            ${type}${after}
          ${tail};
        `,
      ),
    );

  const directivePlaces = [
    ['DeepReadonly<{ a: DeepReadonly<', '>; }>'],
    ['DeepReadonly<{ a: readonly (', ')[]; }>'],
    ['Readonly<', '>'],
    ['Set<', '>'],
    ['Map<string, ', '>'],
    ['Map<', ', string>'],
    ['Record<string, ', '>'],
    ['Readonly<Record<string, ', '>>'],
  ] as const;

  // With something else in front of it on its line, or a comment between it and
  // the type, the comment would no longer be read as one for the type.
  test.each(
    [
      ...directivePlaces,
      // Prettier moves the comment in front of an element to behind `readonly`.
      ['DeepReadonly<{ a: Array<', '>; }>'] as const,
      ['Array<', '>'] as const,
      ['ReadonlyArray<', '>'] as const,
    ].flatMap(withDirective),
  )(
    'keeps a comment that ignores the next line in front of the type: %s',
    (source) => {
      assert.notMatch(raw(raw(raw(source))), /readonly C\[\]/u);
    },
  );

  test.each(directivePlaces.flatMap(withDirective))(
    'keeps a comment that ignores the next line through Prettier: %s',
    async (source) => {
      const round = (code: string): Promise<string> =>
        prettier.format(raw(code), {
          parser: 'typescript',
          plugins: [prettierPluginTypeScript, prettierPluginEstree],
        });

      assert.notMatch(
        await round(await round(await round(source))),
        /readonly C\[\]/u,
      );
    },
  );

  // Every kind of type a wrapper may hold, under each wrapper taken off, in
  // each position that binds tighter than the kind or leaves it alone.
  const inners = [
    'A',
    'A | B',
    '| A | B',
    'A & B',
    '() => A',
    'new () => A',
    'A extends B ? C : D',
    'keyof A',
    'readonly A[]',
    '[A, B]',
    'readonly [A, B]',
    'infer U',
    'infer U extends B',
    'keyof infer U extends B',
    'A | infer U extends B',
    'A & infer U extends B',
  ] as const;

  const wrappers = ['Readonly', 'DeepReadonly'] as const;

  const positions = [
    (t: string) => `{ p: ${t} }`,
    (t: string) => `${t}[]`,
    (t: string) => `readonly ${t}[]`,
    (t: string) => `readonly [${t}, ${t}?, ...${t}[]]`,
    (t: string) => `C | ${t}`,
    (t: string) => `${t} | C`,
    (t: string) => `C & ${t}`,
    (t: string) => `keyof ${t}`,
    (t: string) => `${t}['x']`,
    (t: string) => `C[${t}]`,
    (t: string) => `(${t} extends C ? ${t} : ${t})`,
  ] as const;

  const outers = [
    (t: string) => t,
    (t: string) => `Readonly<${t}>`,
    (t: string) => `DeepReadonly<${t}>`,
  ] as const;

  test.each(
    inners.flatMap((inner) =>
      wrappers.flatMap((wrapper) =>
        outers.flatMap((outer) =>
          positions.map(
            (position) =>
              // `infer` is allowed in an `extends` clause alone.
              `type T<X> = X extends ${outer(position(`${wrapper}<${inner}>`))} ? 1 : 2;` as const,
          ),
        ),
      ),
    ),
  )('writes a type of the same structure: %s', expectSameStructure);

  // In front of a `=>`, `(readonly [A, B])` reads as a parameter list.
  test.each(
    [
      '[A, B]',
      'readonly [A, B]',
      'A[]',
      '(() => A)',
      'keyof A',
      'this',
      'number',
      '{ c: 3 }',
    ].flatMap((inner) =>
      outers
        .flatMap((outer) => [
          outer(inner),
          outer(`Readonly<${inner}>`),
          `C | ${outer(inner)}`,
          `{ a: 1 } | { b: 2 } | ${outer(inner)}`,
          // The author's one pair, around a type that changes, or around one
          // that comes last once the members around it are merged.
          `(Readonly<${outer(inner)}>)`,
          `C | (DeepReadonly<${inner}>)`,
          `{ a: 1 } | (${outer(inner)}) | { b: 2 }`,
          `DeepReadonly<C> & (${outer(inner)}) & DeepReadonly<D>`,
          `(| ${inner})`,
        ])
        .flatMap((type) => [
          `const f = (): ${type} => x;` as const,
          `const f = (x: unknown): x is ${type} => y;` as const,
          `const f = (x: unknown): asserts x is ${type} => y;` as const,
          `const f = a ? (b): ${type} => c : d;` as const,
        ]),
    ),
  )(
    'writes a type of the same structure before a `=>`: %s',
    expectSameStructure,
  );
});

/** The messages of the syntax errors in `source`. */
const syntaxErrors = (source: string): readonly string[] =>
  (
    ts.transpileModule(source, { reportDiagnostics: true }).diagnostics ?? []
  ).map(({ messageText }) =>
    ts.flattenDiagnosticMessageText(messageText, '\n'),
  );

const childrenOf = (node: ts.Node): readonly ts.Node[] => {
  const mut_children: ts.Node[] = [];

  ts.forEachChild(node, (child) => {
    mut_children.push(child);
  });

  return mut_children;
};

/** `T` of `(T)`, `| T`, `readonly T`, `Readonly<T>` and `DeepReadonly<T>`. */
const unwrappedType = (node: ts.Node): ts.Node | undefined =>
  ts.isParenthesizedTypeNode(node) ||
  (ts.isTypeOperatorNode(node) &&
    node.operator === ts.SyntaxKind.ReadonlyKeyword)
    ? node.type
    : ts.isTypeReferenceNode(node) &&
        ['Readonly', 'DeepReadonly'].includes(node.typeName.getText())
      ? node.typeArguments?.[0]
      : ts.isUnionTypeNode(node) && node.types.length === 1
        ? node.types[0]
        : undefined;

/** The members of a union or intersection, those of a nested one included. */
const membersOf = (node: ts.Node, kind: ts.SyntaxKind): readonly ts.Node[] => {
  const unwrapped = unwrappedType(node);

  return unwrapped !== undefined
    ? membersOf(unwrapped, kind)
    : node.kind === kind
      ? childrenOf(node).flatMap((child) => membersOf(child, kind))
      : [node];
};

const nodeStructure = (node: ts.Node): string => {
  const unwrapped = unwrappedType(node);

  if (unwrapped !== undefined) {
    return nodeStructure(unwrapped);
  }

  const children =
    ts.isUnionTypeNode(node) || ts.isIntersectionTypeNode(node)
      ? membersOf(node, node.kind).map(nodeStructure).toSorted()
      : childrenOf(node).map(nodeStructure);

  return `${ts.SyntaxKind[node.kind]}${
    ts.isTypeOperatorNode(node) ? `:${ts.SyntaxKind[node.operator]}` : ''
  }(${Arr.isEmpty(children) ? node.getText() : children.join(', ')})`;
};

/**
 * The structure of the types in `source` without what the transformer may
 * change: parentheses, `readonly`, `Readonly`, `DeepReadonly`, and the order and
 * nesting of a union's or intersection's members.
 */
const structureOf = (source: string): string =>
  nodeStructure(
    ts.createSourceFile('a.ts', source, ts.ScriptTarget.Latest, true),
  );

const expectSameStructure = (source: string): void => {
  const output = raw(source);

  assert.deepStrictEqual(syntaxErrors(output), []);

  assert.strictEqual(structureOf(output), structureOf(source));

  // A file nothing formats (`// prettier-ignore`) must settle too. Two runs,
  // since a `Readonly` taken off can leave another one redundant.
  const settled = raw(output);

  assert.strictEqual(raw(settled), settled);
};

describe('convertToReadonlyTransformer, a property typed `unique symbol`', () => {
  // TypeScript requires such a property to be `readonly` itself (TS1330), which
  // `Readonly<...>` around the literal does not make it.
  test.each([
    {
      name: 'a literal holding one is left as written',
      source: 'type Tag = { readonly tag: unique symbol };',
      expected: 'type Tag = { readonly tag: unique symbol };',
    },
    {
      name: 'the other members of such a literal are made readonly one by one',
      source: 'type Tag = { readonly tag: unique symbol; b: number[] };',
      expected:
        'type Tag = { readonly tag: unique symbol; readonly b: readonly number[] };',
    },
    {
      name: 'a `Readonly` written around such a literal is taken off',
      source: 'type Tag = Readonly<{ readonly tag: unique symbol }>;',
      expected: 'type Tag = { readonly tag: unique symbol };',
    },
    {
      name: 'such a literal in a union is not merged into a `Readonly`',
      source: 'type T = { readonly tag: unique symbol } | string;',
      expected: 'type T = { readonly tag: unique symbol } | string;',
    },
    {
      name: 'a literal with a method keeps its `Readonly` and the property its modifier',
      source: 'type T = { readonly tag: unique symbol; f(): void };',
      expected:
        'type T = Readonly<{ readonly tag: unique symbol; f(): void }>;',
    },
  ] as const)('$name', testFn);
});
