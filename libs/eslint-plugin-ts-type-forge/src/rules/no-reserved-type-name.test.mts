import parser from '@typescript-eslint/parser';
import { RuleTester } from '@typescript-eslint/rule-tester';
import dedent from 'dedent';
import { noReservedTypeName } from './no-reserved-type-name.mjs';

const tester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: { ecmaVersion: 2020, sourceType: 'module' },
  },
});

describe('no-reserved-type-name', () => {
  tester.run('no-reserved-type-name', noReservedTypeName, {
    valid: [
      {
        name: 'accepts the ts-type-forge import of the name',
        code: dedent`
          import type { MutableRecord } from 'ts-type-forge';
          import { type StrictOmit } from 'ts-type-forge';

          export type A = MutableRecord<string, number>;
          export type B = StrictOmit<{ a: 1 }, 'a'>;
        `,
      },
      {
        name: 'accepts a reference with no binding, as under `importStyle: global`',
        code: dedent`
          export type A = NonEmptyTuple<string>;
        `,
      },
      {
        name: 'accepts a ts-type-forge export imported under another name',
        code: dedent`
          import type { MutableRecord as MRecord } from 'ts-type-forge';

          export type A = MRecord<string, number>;
        `,
      },
      {
        name: 'leaves names no fix writes alone',
        code: dedent`
          type Mutable<T> = { -readonly [K in keyof T]: T[K] };
          type NonEmptyArray<T> = readonly [T, ...T[]];

          export type A = Mutable<NonEmptyArray<string>>;
        `,
      },
      {
        name: 'leaves a binding of a name only imported from ts-type-forge alone',
        code: dedent`
          import type { MutableRecord as MRecord } from 'ts-type-forge';
          import type { MRecord as Other } from './records.mjs';

          export type A = MRecord<string, Other>;
        `,
      },
      {
        name: 'leaves a property or member of the name alone',
        code: dedent`
          export type A = Readonly<{ MutableRecord: number }>;
          export const b = { StrictOmit: 1 } as const;
          export declare const c: { readonly NonEmptyTuple: string };
        `,
      },
    ],
    invalid: [
      {
        name: 'reports a type parameter of the name',
        code: dedent`
          export function f<MutableRecord>(x: MutableRecord): MutableRecord {
            return x;
          }
        `,
        errors: [
          {
            messageId: 'reservedTypeName',
            data: { name: 'MutableRecord' },
            line: 1,
            column: 19,
          },
        ],
      },
      {
        name: 'reports a local type alias, interface, class and enum of the name',
        code: dedent`
          export function f(): void {
            type NonEmptyTuple = string;
            interface StrictPick {
              a: NonEmptyTuple;
            }
            class RelaxedOmit {}
            enum FixedLengthTuple {
              A,
            }
          }
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'NonEmptyTuple' } },
          { messageId: 'reservedTypeName', data: { name: 'StrictPick' } },
          { messageId: 'reservedTypeName', data: { name: 'RelaxedOmit' } },
          {
            messageId: 'reservedTypeName',
            data: { name: 'FixedLengthTuple' },
          },
        ],
      },
      {
        name: 'reports a top-level declaration of the name',
        code: dedent`
          export type ReadonlyRecord<K extends PropertyKey, V> = {
            readonly [P in K]: V;
          };
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'ReadonlyRecord' } },
        ],
      },
      {
        name: 'reports a mapped-type key and an `infer` of the name',
        code: dedent`
          export type A<K extends string> = {
            readonly [MinLengthTuple in K]: MinLengthTuple;
          };
          export type B<T> = T extends readonly (infer StrictExclude)[]
            ? StrictExclude
            : never;
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'MinLengthTuple' } },
          { messageId: 'reservedTypeName', data: { name: 'StrictExclude' } },
        ],
      },
      {
        name: 'reports an import of the name from another module',
        code: dedent`
          import type { MutableNonEmptyTuple } from './tuples.mjs';

          export type A = MutableNonEmptyTuple<string>;
        `,
        errors: [
          {
            messageId: 'reservedTypeName',
            data: { name: 'MutableNonEmptyTuple' },
          },
        ],
      },
      {
        name: 'reports another ts-type-forge export imported under the name',
        code: dedent`
          import type { ReadonlyRecord as MutableRecord } from 'ts-type-forge';

          export type A = MutableRecord<string, number>;
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'MutableRecord' } },
        ],
      },
      {
        name: 'reports an enum member of the name, which a type name inside the enum resolves to',
        code: dedent`
          export enum Kind {
            ReadonlyRecord,
            B,
          }
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'ReadonlyRecord' } },
        ],
      },
      {
        name: 'reports a binding once where the name is reserved and an import name too',
        code: dedent`
          import type { NonEmptyTuple as MutableRecord } from 'ts-type-forge';

          export function g<MutableRecord>(): void {}
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'MutableRecord' } },
          { messageId: 'reservedLocalName', line: 3 },
        ],
      },
      {
        name: 'reports a parameter of a signature with no body',
        code: dedent`
          export type F = (StrictOmit: string) => void;
          export interface I {
            m(RelaxedOmit: string): void;
          }
          export function f(StrictPick: string): void;
          export function f(x: string): void {}
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'StrictOmit' } },
          { messageId: 'reservedTypeName', data: { name: 'RelaxedOmit' } },
          { messageId: 'reservedTypeName', data: { name: 'StrictPick' } },
        ],
      },
      {
        name: 'reports a binding of the name a ts-type-forge type is imported under',
        code: dedent`
          import type { NonEmptyTuple as NET } from 'ts-type-forge';

          export function g<NET>(x: NET): NET {
            return x;
          }
          export type A = NET<string>;
        `,
        errors: [
          {
            messageId: 'reservedLocalName',
            data: { name: 'NET', canonicalName: 'NonEmptyTuple' },
            line: 3,
          },
        ],
      },
      {
        name: 'reports a default or namespace import of the name',
        code: dedent`
          import RelaxedPick from './a.mjs';
          import * as RelaxedExtract from 'ts-type-forge';

          export const a = [RelaxedPick, RelaxedExtract] as const;
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'RelaxedPick' } },
          { messageId: 'reservedTypeName', data: { name: 'RelaxedExtract' } },
        ],
      },
      {
        name: 'reports a value binding of the name',
        code: dedent`
          export const StrictExtract = 1;
          export const f = (MutableFixedLengthTuple: number): number =>
            MutableFixedLengthTuple;
          export const g = ({ a: MutableMinLengthTuple }: { a: number }): number =>
            MutableMinLengthTuple;
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'StrictExtract' } },
          {
            messageId: 'reservedTypeName',
            data: { name: 'MutableFixedLengthTuple' },
          },
          {
            messageId: 'reservedTypeName',
            data: { name: 'MutableMinLengthTuple' },
          },
        ],
      },
      {
        name: 'reports a binding inside `declare module` and `declare global`',
        code: dedent`
          declare module 'x' {
            type RelaxedExclude = string;
          }
          declare global {
            type StrictOmit = number;
          }
          export {};
        `,
        errors: [
          { messageId: 'reservedTypeName', data: { name: 'RelaxedExclude' } },
          { messageId: 'reservedTypeName', data: { name: 'StrictOmit' } },
        ],
      },
      {
        name: 'reports every declaration of a merged name',
        code: dedent`
          interface StrictPick {
            a: 1;
          }
          interface StrictPick {
            b: 2;
          }
          export type A = StrictPick;
        `,
        errors: [
          { messageId: 'reservedTypeName', line: 1 },
          { messageId: 'reservedTypeName', line: 4 },
        ],
      },
    ],
  });
});
