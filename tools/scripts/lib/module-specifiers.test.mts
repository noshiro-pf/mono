import dedent from 'dedent';
import { moduleSpecifiersOf } from './module-specifiers.mjs';

describe(moduleSpecifiersOf, () => {
  test('reads every form that names a module, in the order written', () => {
    assert.deepStrictEqual(
      moduleSpecifiersOf(dedent`
        import './a.mjs';
        import b from './b.mjs';
        import type { C } from './c.mjs';
        import d = require('./d.mjs');
        export { e } from './e.mjs';
        export * from './f.mjs';
        export * as g from './g.mjs';
        export type * as H from './h.mjs';
        export type I = import('./i.mjs').I;
        export type J = typeof import('./j.mjs');
        const k = async () => { await import('./k.mjs'); };
        const l = require('./l.mjs');
      `),
      'abcdefghijkl'.split('').map((name) => `./${name}.mjs`),
    );
  });

  test('reads a module augmented, and a call seen through wrappers', () => {
    assert.deepStrictEqual(
      moduleSpecifiersOf(dedent`
        export {};
        declare module './a.mjs' { interface A {} }
        declare namespace B {}
        const c = import('./c.mjs' as string);
        const d = (require)!('./d.mjs');
      `),
      ['./a.mjs', './c.mjs', './d.mjs'],
    );
  });

  test('reads JSX by the name of the file', () => {
    assert.deepStrictEqual(
      moduleSpecifiersOf(
        dedent`
          const C = () => (<A><B x={import('./b.mjs')}>hello world</B></A>);
          export * from './z.mjs';
        `,
        'a.tsx',
      ),
      ['./b.mjs', './z.mjs'],
    );
  });

  test('leaves out what names no module, or none a reader can tell', () => {
    assert.deepStrictEqual(
      moduleSpecifiersOf(dedent`
        // import './comment.mjs';
        const text = "import './string.mjs';";
        const path = './x.mjs';
        const a = import(path);
        const b = loader.require('./method.mjs');
        export const c = 1;
        export { c as d };
      `),
      [],
    );
  });

  test('leaves out a module a script declares', () => {
    assert.deepStrictEqual(
      moduleSpecifiersOf("declare module 'a' { export const b: 1; }"),
      [],
    );
  });
});
