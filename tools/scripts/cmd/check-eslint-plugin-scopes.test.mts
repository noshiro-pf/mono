import { Arr } from 'ts-data-forge';
import type { ReadonlyRecord } from 'ts-type-forge';
import type { EslintPluginScope } from '../../configs/eslint-plugin-scopes.mjs';
import {
  findScopeProblems,
  packagesNamedIn,
  ruleNamesIn,
} from './check-eslint-plugin-scopes.mjs';

const knownPackages: ReadonlySet<string> = new Set<string>([
  'firebase-functions',
  'prettier',
  'react',
  '@scope/lib',
  'lib',
  'eslint-plugin-react',
  'tsx',
]);

const namedIn = (sourceText: string): readonly string[] =>
  packagesNamedIn(sourceText, knownPackages).map(({ name }) => name);

const rulesFile = (...names: readonly string[]): string =>
  `export const generalRules = { ${names.map((name) => `'${name}': x`).join(', ')} };` as const;

describe(packagesNamedIn, () => {
  test('reads a module specifier a rule compares with', () => {
    assert.deepStrictEqual(
      namedIn(
        [
          "const isIt = (s: string) => s === 'react';",
          "const isSub = (s: string) => s.startsWith('firebase-functions/');",
          "const scoped = '@scope/lib/sub';",
        ].join('\n'),
      ),
      ['react', 'firebase-functions', '@scope/lib'],
    );
  });

  test.each([
    String.raw`/[\\/]node_modules[\\/]firebase-functions[\\/]/u`,
    String.raw`/node_modules(?:\/|\\)(?:@types\/)?firebase-functions$/u`,
    String.raw`/^(?:firebase-functions|other)(?:\/|$)/u`,
    String.raw`/^firebase-functions\b/u`,
    String.raw`/^firebase\-functions/u`,
    String.raw`/\Wfirebase-functions\W/u`,
    "'firebase-functions-'",
    '/^firebase-functions-(?:v1|v2)$/u',
    String.raw`/^(?:@other|firebase-functions)\//u`,
    String.raw`/node_modules\\firebase-functions\\/u`,
    String.raw`'node_modules\\firebase-functions\\v1'`,
    '/node_modules.firebase-functions./u',
    "'Return the promise of a firebase-functions.https handler.'",
    "new RegExp('^firebase-functions/', 'u')",
    "`ImportDeclaration[source.value='firebase-functions']`",
    "'ImportDeclaration[source.value=/^firebase-functions/]'",
    "'Return the promise from a firebase-functions handler.'",
  ])('reads %s', (expression) => {
    assert.deepStrictEqual(namedIn(`const a = ${expression};`), [
      'firebase-functions',
    ]);
  });

  test.each([
    String.raw`/[\\/]@scope[\\/]lib[\\/]/u`,
    String.raw`/@scope(?:\/|\\)lib/u`,
    "'@scope/lib/sub'",
  ])('reads %s, not the package named like its last part', (expression) => {
    assert.deepStrictEqual(namedIn(`const a = ${expression};`), ['@scope/lib']);
  });

  test('reads the types of a package as the package', () => {
    assert.deepStrictEqual(
      namedIn(
        "const a = ['/node_modules/@types/react/index.d.ts', '@types/scope__lib'];",
      ),
      ['react', '@scope/lib'],
    );
  });

  test('leaves out an import, a comment, part of a name and an ESLint package', () => {
    assert.deepStrictEqual(
      namedIn(
        [
          "import { memo } from 'react';",
          "import type * as F from 'firebase-functions';",
          "export { x } from '@scope/lib';",
          "type R = import('react').ReactNode;",
          "// a comment with 'react' in it",
          "const other = ['react-like', 'preact', 'React'];",
          "const plugin = 'eslint-plugin-react';",
          "const files = ['**/*.tsx', './react', '../react', 'react.config.mts'];",
          String.raw`const relative = /^\.\/react/u;`,
          String.raw`const config = /(?:^|\/)react\.config\.[cm]?ts$/u;`,
          "const url = 'https://react.dev/reference';",
          "const unknown = ['@other/react', '/node_modules/@other/react/'];",
        ].join('\n'),
      ),
      [],
    );
  });

  test('gives the line', () => {
    assert.deepStrictEqual(
      packagesNamedIn("\n\nconst a = 'react';", knownPackages),
      [{ name: 'react', line: 3 }],
    );
  });
});

describe(ruleNamesIn, () => {
  test('reads the keys of the exported rules, a spread as it is written', () => {
    assert.deepStrictEqual(
      ruleNamesIn(
        [
          'const other = { no: 1 };',
          'export const xRules = {',
          '  ...standaloneRules,',
          "  'no-a': noA,",
          '  b: movedRule(noB, { ruleId: "x/b" }),',
          '  [RULE_C]: noC,',
          "} as const satisfies ESLintPlugin['rules'];",
        ].join('\n'),
      ),
      ['...standaloneRules', 'no-a', 'b', '[RULE_C]'],
    );
  });
});

describe(findScopeProblems, () => {
  const dir = 'libs/eslint-plugin-general/src';

  const topicScope = {
    kind: 'any project',
    topics: { language: 'the language' },
    rules: { 'no-a': 'language' },
  } as const satisfies EslintPluginScope;

  const problemsOf = (
    scopes: ReadonlyRecord<string, EslintPluginScope>,
    sources: ReadonlyRecord<string, string>,
  ): readonly string[] => findScopeProblems({ scopes, sources, knownPackages });

  test('accepts a plugin whose every rule has a topic', () => {
    assert.deepStrictEqual(
      problemsOf(
        { [dir]: topicScope },
        { [`${dir}/rules/rules.mts`]: rulesFile('no-a') },
      ),
      [],
    );
  });

  test('asks what a new rule is about', () => {
    const problems = problemsOf(
      { [dir]: topicScope },
      { [`${dir}/rules/rules.mts`]: rulesFile('no-a', 'no-b') },
    );

    assert.isTrue(Arr.isFixedLengthArray(1, problems));

    expect(problems[0]).toContain('no-b');

    expect(problems[0]).toContain('language (the language)');
  });

  test('reports a topic the plugin does not have, and a rule it does not have', () => {
    assert.deepStrictEqual(
      problemsOf(
        {
          [dir]: {
            kind: 'any project',
            topics: topicScope.topics,
            rules: { 'no-a': 'cloud', 'no-gone': 'language' },
          },
        },
        { [`${dir}/rules/rules.mts`]: rulesFile('no-a') },
      ),
      [
        `${dir}: the topic of \`no-a\`, "cloud", is none of: language (the language)`,
        `${dir}: \`no-gone\` is listed, and the plugin has no such rule`,
      ],
    );
  });

  test('reports a rule about a package in a plugin that is not for it', () => {
    const source = "export const isF = (s) => s === 'firebase-functions';";

    assert.deepStrictEqual(
      problemsOf(
        {
          [dir]: topicScope,
          'libs/eslint-plugin-react/src': {
            kind: 'package',
            packages: ['react'],
          },
        },
        {
          [`${dir}/rules/rules.mts`]: rulesFile('no-a'),
          [`${dir}/rules/no-a.mts`]: source,
          'libs/eslint-plugin-react/src/rules/rules.mts': rulesFile('no-b'),
          'libs/eslint-plugin-react/src/rules/no-b.mts': `const r = 'react';\n${source}`,
        },
      ),
      [
        `${dir}/rules/no-a.mts:1 names the package \`firebase-functions\`, and the plugin is for no package`,
        'libs/eslint-plugin-react/src/rules/no-b.mts:2 names the package `firebase-functions`, and the plugin is for react',
      ],
    );
  });

  test('accepts a package named for a reason, until no rule names it', () => {
    const scopes = {
      [dir]: { ...topicScope, packages: { prettier: 'its configuration' } },
    } as const;

    const rules = { [`${dir}/rules/rules.mts`]: rulesFile('no-a') } as const;

    assert.deepStrictEqual(
      problemsOf(scopes, {
        ...rules,
        [`${dir}/rules/no-a.mts`]: "f('prettier');",
      }),
      [],
    );

    assert.deepStrictEqual(problemsOf(scopes, rules), [
      `${dir}: \`prettier\` is listed, and no rule names it`,
    ]);
  });

  test('reports a plugin for any project whose rules are not where they are read', () => {
    assert.deepStrictEqual(
      problemsOf(
        { [dir]: { ...topicScope, rules: {} } },
        { [`${dir}/plugin.mts`]: 'export const plugin = { rules: {} };' },
      ),
      [`${dir}: no rule was found in rules/rules.mts`],
    );
  });

  test('reports a plugin with no scope, and a scope with no plugin', () => {
    assert.deepStrictEqual(
      problemsOf(
        {
          'libs/eslint-plugin-gone/src': {
            kind: 'package',
            packages: [],
          },
        },
        { [`${dir}/rules/rules.mts`]: rulesFile('no-a') },
      ),
      [
        `${dir}: has no scope; say what the plugin is for`,
        'libs/eslint-plugin-gone/src: has a scope and no rules',
      ],
    );
  });
});
