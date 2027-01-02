import dedent from 'dedent';
import { collectBarrelViolations, isChecked } from './check-index-barrels.mjs';

describe(isChecked, () => {
  test('reads index files of every extension', () => {
    assert.isTrue(isChecked('libs/x/src/index.mts'));

    assert.isTrue(isChecked('index.ts'));

    assert.isTrue(isChecked('apps/x/src/index.tsx'));

    assert.isTrue(isChecked('apps/x/scripts/index.mjs'));
  });

  test('leaves out other names, experimental/ and the sumi fixtures and demos', () => {
    assert.isFalse(isChecked('libs/x/src/main.mts'));

    assert.isFalse(isChecked('libs/x/src/reindex.mts'));

    assert.isFalse(isChecked('libs/x/src/index.html'));

    assert.isFalse(isChecked('experimental/old/src/index.ts'));

    assert.isFalse(
      isChecked('languages/sumi/conformance/fixtures/modules/a/index.mts'),
    );

    assert.isFalse(isChecked('languages/sumi/cli/demo/b/index.mts'));
  });

  test('reads demo and fixtures directories elsewhere', () => {
    assert.isTrue(isChecked('apps/task-manager/src/demo/index.mts'));

    assert.isTrue(isChecked('libs/x/test/fixtures/index.mts'));
  });
});

describe(collectBarrelViolations, () => {
  test('accepts re-exports and the empty export', () => {
    assert.deepStrictEqual(
      collectBarrelViolations(
        'src/index.mts',
        dedent`
          export * from './a.mjs';
          export * as b from './b.mjs';
          export { c, type D } from './c.mjs';
          export type { E } from './e.mjs';
          export { default } from './f.mjs';
        `,
      ),
      [],
    );

    assert.deepStrictEqual(
      collectBarrelViolations('src/index.mts', 'export {};\n'),
      [],
    );
  });

  test('reports each statement that is not a re-export, with its line', () => {
    assert.deepStrictEqual(
      collectBarrelViolations(
        'src/index.mts',
        dedent`
          #!/usr/bin/env node
          import { main } from './main.mjs';

          export * from './a.mjs';

          await main();
          export const x = 1;
          export { main };
        `,
      ),
      [
        "src/index.mts:2: import { main } from './main.mjs';",
        'src/index.mts:6: await main();',
        'src/index.mts:7: export const x = 1;',
        'src/index.mts:8: export { main };',
      ],
    );
  });

  test('reports only the first line of a statement, without its line ending', () => {
    assert.deepStrictEqual(
      collectBarrelViolations(
        'src/index.mts',
        'export const plugin = {\r\n  rules: {},\r\n};\r\n',
      ),
      ['src/index.mts:1: export const plugin = {'],
    );
  });

  test('reports only the first line of a multi-line statement', () => {
    assert.deepStrictEqual(
      collectBarrelViolations(
        'src/index.mts',
        dedent`
          export const plugin = {
            rules: {},
          };
        `,
      ),
      ['src/index.mts:1: export const plugin = {'],
    );
  });
});
