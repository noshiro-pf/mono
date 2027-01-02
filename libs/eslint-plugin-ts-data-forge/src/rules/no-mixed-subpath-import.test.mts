import parser from '@typescript-eslint/parser';
import { RuleTester } from '@typescript-eslint/rule-tester';
import { TSESLint } from '@typescript-eslint/utils';
import dedent from 'dedent';
import { noMixedSubpathImport } from './no-mixed-subpath-import.mjs';
import { preferArrIsArray } from './prefer-arr-is-array.mjs';

const tester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: { ecmaVersion: 2020, sourceType: 'module' },
  },
});

describe('no-mixed-subpath-import', () => {
  tester.run('no-mixed-subpath-import', noMixedSubpathImport, {
    valid: [
      {
        name: 'accepts the root alone',
        code: dedent`
          import { Arr, Num } from 'ts-data-forge';

          const sum = Num.abs(Arr.sum(xs));
        `,
      },
      {
        name: 'accepts the subpaths alone',
        code: dedent`
          import * as Arr from 'ts-data-forge/array';
          import * as Num from 'ts-data-forge/number';

          const sum = Num.abs(Arr.sum(xs));
        `,
      },
      {
        name: 'accepts an export with no subpath of its own beside a subpath',
        code: dedent`
          import { hasKey, Obj } from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';

          const ok = hasKey(Obj.pick(x, ['a']), 'a') && Arr.isNonEmpty(xs);
        `,
      },
      {
        name: 'accepts a type-only import of the namespace, which is erased',
        code: dedent`
          import type { Arr } from 'ts-data-forge';
          import { type Num } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';

          type Sum = typeof Arr.sum;
          type Abs = typeof Num.abs;
        `,
      },
      {
        name: 'accepts the root beside a type-only import of a subpath',
        code: dedent`
          import { Arr } from 'ts-data-forge';
          import type * as A from 'ts-data-forge/array';
          import { type sum } from 'ts-data-forge/array';

          const ok = Arr.isNonEmpty(xs);
        `,
      },
      {
        name: 'accepts the root beside a subpath import that binds nothing',
        code: dedent`
          import { Arr } from 'ts-data-forge';
          import 'ts-data-forge/array';
          import {} from 'ts-data-forge/array';

          const ok = Arr.isNonEmpty(xs);
        `,
      },
      {
        name: 'accepts a namespace import of the root that reads neither export',
        code: dedent`
          import * as tdf from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';

          const ok = tdf.isString(x) && Arr.isNonEmpty(xs);
          type Sum = typeof tdf.Arr.sum;
        `,
      },
      {
        name: 'accepts the property of something that shadows the namespace import',
        code: dedent`
          import * as tdf from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';

          const f = (tdf: Lib) => tdf.Arr.sum(xs);
        `,
      },
      {
        name: 'leaves the namespaces of other modules alone',
        code: dedent`
          import { Arr } from 'ts-data-forge-extras';
          import * as A from 'ts-data-forge/array';

          const ok = Arr.isNonEmpty(xs) && A.isNonEmpty(xs);
        `,
      },
    ],
    invalid: [
      {
        name: 'takes the namespace from the subpath some functions come from',
        code: dedent`
          import { Arr } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';

          const sum = isNonEmpty(xs) ? Arr.sum(xs) : 0;
        `,
        output: dedent`
          import * as Arr from 'ts-data-forge/array';
          import { isNonEmpty } from 'ts-data-forge/array';

          const sum = isNonEmpty(xs) ? Arr.sum(xs) : 0;
        `,
        errors: [
          {
            messageId: 'useSubpath',
            data: {
              exportName: 'Arr',
              moduleName: 'ts-data-forge',
              subpath: 'ts-data-forge/array',
              imported: 'ts-data-forge/array',
              localName: 'Arr',
            },
          },
        ],
      },
      {
        name: 'reports an export whose own subpath is another one',
        code: dedent`
          import { Num } from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';

          const sum = Num.abs(Arr.sum(xs));
        `,
        output: dedent`
          import * as Num from 'ts-data-forge/number';
          import * as Arr from 'ts-data-forge/array';

          const sum = Num.abs(Arr.sum(xs));
        `,
        errors: [
          {
            messageId: 'useSubpath',
            data: {
              exportName: 'Num',
              moduleName: 'ts-data-forge',
              subpath: 'ts-data-forge/number',
              imported: 'ts-data-forge/array',
              localName: 'Num',
            },
          },
        ],
      },
      {
        name: 'keeps the local name of an alias',
        code: dedent`
          import { Arr as ArrayUtils } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';

          const sum = isNonEmpty(xs) ? ArrayUtils.sum(xs) : 0;
        `,
        output: dedent`
          import * as ArrayUtils from 'ts-data-forge/array';
          import { isNonEmpty } from 'ts-data-forge/array';

          const sum = isNonEmpty(xs) ? ArrayUtils.sum(xs) : 0;
        `,
        errors: [
          {
            messageId: 'useSubpath',
            data: {
              exportName: 'Arr',
              moduleName: 'ts-data-forge',
              subpath: 'ts-data-forge/array',
              imported: 'ts-data-forge/array',
              localName: 'ArrayUtils',
            },
          },
        ],
      },
      {
        name: 'keeps the other names of the declaration, and their comments',
        code: dedent`
          import { Arr, hasKey /* a guard */ } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';

          const ok = isNonEmpty(xs) && hasKey(x, 'a') && Arr.sum(xs) > 0;
        `,
        output: dedent`
          import { hasKey /* a guard */ } from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';
          import { isNonEmpty } from 'ts-data-forge/array';

          const ok = isNonEmpty(xs) && hasKey(x, 'a') && Arr.sum(xs) > 0;
        `,
        errors: [{ messageId: 'useSubpath' }],
      },
      {
        name: 'removes the last name of the declaration',
        code: dedent`
          import { hasKey, Arr } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';

          const ok = isNonEmpty(xs) && hasKey(x, 'a') && Arr.sum(xs) > 0;
        `,
        output: dedent`
          import { hasKey } from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';
          import { isNonEmpty } from 'ts-data-forge/array';

          const ok = isNonEmpty(xs) && hasKey(x, 'a') && Arr.sum(xs) > 0;
        `,
        errors: [{ messageId: 'useSubpath' }],
      },
      {
        name: 'removes the last name before a trailing comma',
        code: dedent`
          import {
            hasKey,
            Arr,
          } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        output: dedent`
          import {
            hasKey,
            } from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        errors: [{ messageId: 'useSubpath' }],
      },
      {
        name: 'keeps the default import beside the only name in the braces',
        code: dedent`
          import D, { Arr } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        output: dedent`
          import D, {  } from 'ts-data-forge';
          import * as Arr from 'ts-data-forge/array';
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        errors: [{ messageId: 'useSubpath' }],
      },
      {
        name: 'takes one pass for each name of a declaration',
        code: dedent`
          import { Arr, Num } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        output: [
          dedent`
            import { Num } from 'ts-data-forge';
            import * as Arr from 'ts-data-forge/array';
            import { isNonEmpty } from 'ts-data-forge/array';
          `,
          dedent`
            import * as Num from 'ts-data-forge/number';
            import * as Arr from 'ts-data-forge/array';
            import { isNonEmpty } from 'ts-data-forge/array';
          `,
        ],
        errors: [{ messageId: 'useSubpath' }, { messageId: 'useSubpath' }],
      },
      {
        name: 'reports an import without `type` that only types read',
        code: dedent`
          import { Arr } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';

          type Sum = typeof Arr.sum;
        `,
        output: dedent`
          import * as Arr from 'ts-data-forge/array';
          import { isNonEmpty } from 'ts-data-forge/array';

          type Sum = typeof Arr.sum;
        `,
        errors: [{ messageId: 'useSubpath' }],
      },
      {
        name: 'keeps what stands above and after an import it replaces',
        code: dedent`
          'use client';
          // @ts-expect-error
          import { Arr } from 'ts-data-forge'; // the root
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        output: dedent`
          'use client';
          // @ts-expect-error
          import * as Arr from 'ts-data-forge/array'; // the root
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        errors: [{ messageId: 'useSubpath' }],
      },
    ],
  });
});

describe('no-mixed-subpath-import reports without a fix', () => {
  tester.run('no-mixed-subpath-import', noMixedSubpathImport, {
    valid: [],
    invalid: [
      {
        name: 'where the file imports the subpath under another name',
        code: dedent`
          import { Arr } from 'ts-data-forge';
          import * as A from 'ts-data-forge/array';

          const ok = A.isNonEmpty(xs) && Arr.sum(xs) > 0;
        `,
        output: null,
        errors: [
          {
            messageId: 'useImportedSubpath',
            data: {
              exportName: 'Arr',
              moduleName: 'ts-data-forge',
              subpath: 'ts-data-forge/array',
              localName: 'A',
            },
          },
        ],
      },
      {
        name: 'for reads through a namespace import of the root',
        code: dedent`
          import * as tdf from 'ts-data-forge';
          import * as A from 'ts-data-forge/array';

          const ok = A.isNonEmpty(xs) && tdf.Arr.sum(xs) > 0 && tdf['Num'].abs(x) > 0;
        `,
        output: null,
        errors: [
          {
            messageId: 'useImportedSubpath',
            data: {
              exportName: 'Arr',
              moduleName: 'ts-data-forge',
              subpath: 'ts-data-forge/array',
              localName: 'A',
            },
          },
          {
            messageId: 'useSubpath',
            data: {
              exportName: 'Num',
              moduleName: 'ts-data-forge',
              subpath: 'ts-data-forge/number',
              imported: 'ts-data-forge/array',
              localName: 'Num',
            },
          },
        ],
      },
      {
        name: 'where a comment ends the line the import would be added after',
        code: dedent`
          import { Arr, hasKey } from 'ts-data-forge'; // the root
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        output: null,
        errors: [{ messageId: 'useSubpath' }],
      },
      {
        name: 'where a comment stands in the import to replace',
        code: dedent`
          import { /* arrays */ Arr } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        output: null,
        errors: [{ messageId: 'useSubpath' }],
      },
      ...[
        'export { Arr };',
        'const { sum } = Arr;',
        'use(Arr);',
        'use(Arr[name]);',
        'const ok = Arr.isNonEmpty(xs) && use({ Arr });',
      ].map((use) => ({
        name: `where the export is used whole: ${use}`,
        code: dedent`
          import { Arr } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';

          ${use}
        `,
        output: null,
        errors: [{ messageId: 'useSubpath' as const }],
      })),
      ...[
        'Arr /* arrays */ as B, hasKey',
        'hasKey, Arr as /* arrays */ B',
        '/* arrays */ Arr as B, hasKey',
        'Arr as B, /* arrays */ hasKey',
        'hasKey, Arr as B /* arrays */',
      ].map((names) => ({
        name: `where a comment touches the name to remove: ${names}`,
        code: dedent`
          import { ${names} } from 'ts-data-forge';
          import { isNonEmpty } from 'ts-data-forge/array';
        `,
        output: null,
        errors: [{ messageId: 'useSubpath' as const }],
      })),
    ],
  });
});

describe('no-mixed-subpath-import through type wrappers', () => {
  tester.run('no-mixed-subpath-import', noMixedSubpathImport, {
    valid: [],
    invalid: [
      '(tdf as typeof tdf).Arr.sum(xs)',
      '(tdf satisfies object).Arr.sum(xs)',
      'tdf!.Arr.sum(xs)',
      '(<typeof tdf>tdf).Arr.sum(xs)',
      '((tdf)).Arr.sum(xs)',
      'tdf?.Arr.sum(xs)',
      '(tdf.Arr satisfies object).sum(xs)',
    ].map((read) => ({
      name: `reads ${read} as the root's namespace`,
      code: dedent`
        import * as tdf from 'ts-data-forge';
        import * as Arr from 'ts-data-forge/array';

        const sum = Arr.isNonEmpty(xs) ? ${read} : 0;
      `,
      output: null,
      errors: [{ messageId: 'useImportedSubpath' as const }],
    })),
  });
});

test('the fix of another rule adds the subpath import rather than write what this one reports', () => {
  const linter = new TSESLint.Linter();

  const { output, messages } = linter.verifyAndFix(
    dedent`
      import * as tdf from 'ts-data-forge';
      import { isNonEmpty } from 'ts-data-forge/array';

      const ok = Array.isArray(x) && isNonEmpty(x) && tdf.isString(y);
    `,
    [
      {
        plugins: {
          t: {
            rules: {
              'no-mixed-subpath-import': noMixedSubpathImport,
              'prefer-arr-is-array': preferArrIsArray,
            },
          },
        },
        rules: {
          't/no-mixed-subpath-import': 'error',
          't/prefer-arr-is-array': 'error',
        },
      },
    ],
    {},
  );

  assert.deepStrictEqual(messages, []);

  assert.strictEqual(
    output,
    dedent`
      import * as tdf from 'ts-data-forge';
      import { isNonEmpty } from 'ts-data-forge/array';
      import * as Arr from 'ts-data-forge/array';

      const ok = Arr.isArray(x) && isNonEmpty(x) && tdf.isString(y);
    `,
  );
});
