import { RuleTester } from '@typescript-eslint/rule-tester';
import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import dedent from 'dedent';
import { Linter } from 'eslint';
import {
  addTypeImports,
  bindValueImports,
  bindValueImportsAt,
  buildCalleeResolver,
  buildNamedImportFix,
  getImportDeclarations,
  getImportedLocalName,
  getNamedImports,
  hasCommentWithin,
  inlineTypeQualifierRange,
  isShadowedCallee,
} from '../src/index.mjs';
import { probeRule, textOf } from './probe-rule.mjs';

const ruleTester = new RuleTester();

ruleTester.run(
  'getImportDeclarations and getNamedImports',
  probeRule((context) =>
    getNamedImports(getImportDeclarations(context.sourceCode.ast, 'm')).join(
      ', ',
    ),
  ),
  {
    valid: [],
    invalid: [
      {
        name: 'reads every declaration from the module, not only the first',
        code: dedent`
          import type { A } from 'm';
          import { b as c, d } from 'm';
          import { e } from 'other';
          import * as m from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'A, b, d' } }],
      },
      {
        name: 'a string export name',
        code: dedent`
          import { 'f' as g } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'f' } }],
      },
    ],
  },
);

ruleTester.run(
  'getImportedLocalName',
  probeRule(
    (context) =>
      getImportedLocalName(
        getImportDeclarations(context.sourceCode.ast, 'm'),
        'f',
      ) ?? '(none)',
  ),
  {
    valid: [],
    invalid: [
      {
        name: 'an alias in a later declaration',
        code: dedent`
          import { a } from 'm';
          import { f as g } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'g' } }],
      },
      {
        name: 'imported from another module',
        code: dedent`
          import { f } from 'other';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: '(none)' } }],
      },
    ],
  },
);

ruleTester.run(
  'buildCalleeResolver',
  probeRule((context, argument) => {
    if (argument.type !== AST_NODE_TYPES.CallExpression) {
      return 'not a call';
    }

    const resolved = buildCalleeResolver(
      getImportDeclarations(context.sourceCode.ast, 'm'),
    )(argument.callee);

    return resolved === undefined
      ? '(none)'
      : `${resolved.canonicalName} ${textOf(context, resolved.propertyNode)} ${resolved.isNamespace} ${textOf(context, resolved.bindingNode)}`;
  }),
  {
    valid: [],
    invalid: [
      ['f(x)', 'f f false f'],
      ['g(x)', 'f g false g'],
      ['(g as (u: unknown) => boolean)(x)', 'f g false g'],
      ['g!(x)', 'f g false g'],
      ['m.f(x)', 'f f true m'],
      ['n.f(x)', 'f f true n'],
      ['(m as typeof m).f(x)', 'f f true m'],
      ['m!.f(x)', 'f f true m'],
      ['d(x)', 'default d false d'],
      ['(d as typeof d)(x)', 'default d false d'],
      ['e(x)', 'default e false e'],
      ['m["f"](x)', '(none)'],
      ['other(x)', '(none)'],
      ['o.f(x)', '(none)'],
      ['p(x)', '(none)'],
    ].map(([call, result]) => ({
      code: dedent`
        import { f, f as g } from 'm';
        import d from 'm';
        import { default as e } from 'm';
        import * as m from 'm';
        import * as n from 'm';
        import * as o from 'other';
        import p from 'other';
        probe(${call});
      `,
      errors: [{ messageId: 'result', data: { result } }],
    })),
  },
);

ruleTester.run(
  'isShadowedCallee',
  probeRule((context, argument) => {
    if (argument.type !== AST_NODE_TYPES.CallExpression) {
      return 'not a call';
    }

    const resolved = buildCalleeResolver(
      getImportDeclarations(context.sourceCode.ast, 'm'),
    )(argument.callee);

    return resolved === undefined
      ? '(none)'
      : isShadowedCallee(context.sourceCode, resolved, 'm').toString();
  }),
  {
    valid: [],
    invalid: [
      {
        name: 'the import itself',
        code: dedent`
          import { f } from 'm';
          probe(f(x));
        `,
        errors: [{ messageId: 'result', data: { result: 'false' } }],
      },
      {
        name: 'a default import',
        code: dedent`
          import f from 'm';
          probe(f(x));
        `,
        errors: [{ messageId: 'result', data: { result: 'false' } }],
      },
      {
        name: 'a parameter shadowing the import',
        code: dedent`
          import { f } from 'm';
          const g = (f: () => void) => probe(f(x));
        `,
        errors: [{ messageId: 'result', data: { result: 'true' } }],
      },
      {
        name: 'a parameter shadowing the namespace object',
        code: dedent`
          import * as m from 'm';
          const g = (m: { f: () => void }) => probe(m.f(x));
        `,
        errors: [{ messageId: 'result', data: { result: 'true' } }],
      },
      {
        name: 'the namespace object read through a type wrapper',
        code: dedent`
          import * as m from 'm';
          probe((m as typeof m).f(x));
        `,
        errors: [{ messageId: 'result', data: { result: 'false' } }],
      },
    ],
  },
);

ruleTester.run(
  'isShadowedCallee with several modules',
  probeRule((context, argument) => {
    if (argument.type !== AST_NODE_TYPES.CallExpression) {
      return 'not a call';
    }

    const resolved = buildCalleeResolver([
      ...getImportDeclarations(context.sourceCode.ast, 'm'),
      ...getImportDeclarations(context.sourceCode.ast, 'n'),
    ])(argument.callee);

    return resolved === undefined
      ? '(none)'
      : isShadowedCallee(context.sourceCode, resolved, ['m', 'n']).toString();
  }),
  {
    valid: [],
    invalid: [
      {
        name: 'an import from either module',
        code: dedent`
          import { g } from 'n';
          probe(g(x));
        `,
        errors: [{ messageId: 'result', data: { result: 'false' } }],
      },
      {
        name: 'a local shadowing it',
        code: dedent`
          import { g } from 'n';
          function h() { const g = () => 0; probe(g(x)); }
        `,
        errors: [{ messageId: 'result', data: { result: 'true' } }],
      },
    ],
  },
);

ruleTester.run(
  'buildNamedImportFix',
  probeRule(
    (_, argument) =>
      argument.type === AST_NODE_TYPES.ArrayExpression ? 'names' : 'none',
    // Once, as a rule does: RuleTester applies fixes until none is left.
    (context, fixer) =>
      getNamedImports(
        getImportDeclarations(context.sourceCode.ast, 'm'),
      ).includes('a')
        ? []
        : buildNamedImportFix(fixer, context.sourceCode.ast, 'm', [
            'a',
            'type B',
          ]),
  ),
  {
    valid: [],
    invalid: [
      {
        name: 'one declaration with every specifier, at the top',
        code: dedent`
          import { c } from 'other';
          probe([]);
        `,
        output: dedent`
          import { a, type B } from 'm';
          import { c } from 'other';
          probe([]);
        `,
        errors: [{ messageId: 'result', data: { result: 'names' } }],
      },
    ],
  },
);

ruleTester.run(
  'buildNamedImportFix after a directive prologue',
  probeRule(
    () => 'names',
    (context, fixer) =>
      getNamedImports(
        getImportDeclarations(context.sourceCode.ast, 'm'),
      ).includes('a')
        ? []
        : buildNamedImportFix(fixer, context.sourceCode.ast, 'm', ['a']),
  ),
  {
    valid: [],
    invalid: [
      {
        name: 'the directives stay first',
        code: dedent`
          'use client';
          'use strict';
          probe(0);
        `,
        output: dedent`
          'use client';
          'use strict';
          import { a } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'names' } }],
      },
      {
        name: 'code on the directive line goes below the import',
        code: "'use client'; probe(/* c */ 0);",
        output: "'use client';\nimport { a } from 'm'; probe(/* c */ 0);",
        errors: [{ messageId: 'result', data: { result: 'names' } }],
      },
      {
        name: 'a comment on the directive line stays on it',
        code: dedent`
          'use client'; // about this line
          probe(0);
        `,
        output: dedent`
          'use client'; // about this line
          import { a } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'names' } }],
      },
    ],
  },
);

const probeBinding = (names: readonly string[]): ReturnType<typeof probeRule> =>
  probeRule(
    (context) =>
      bindValueImports(context.sourceCode, 'm', names)?.localNames.join(', ') ??
      '(none)',
    (context, fixer) =>
      bindValueImports(context.sourceCode, 'm', names)?.edits(fixer) ?? [],
  );

ruleTester.run('bindValueImports', probeBinding(['f']), {
  valid: [],
  invalid: [
    {
      name: 'already imported as a value: its local name and no edit',
      code: dedent`
        import { f as g } from 'm';
        probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: 'g' } }],
    },
    {
      name: 'added to an existing named import from the module',
      code: dedent`
        import { a } from 'm';
        probe(0);
      `,
      output: dedent`
        import { a, f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'the declaration with a value specifier is preferred',
      code: dedent`
        import { type T } from 'm';
        import { a } from 'm';
        probe(0);
      `,
      output: dedent`
        import { type T } from 'm';
        import { a, f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'an inline type specifier loses its type keyword',
      code: dedent`
        import { a, type f } from 'm';
        probe(0);
      `,
      output: dedent`
        import { a, f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'a comment after the type keyword stays',
      code: dedent`
        import { type /* c */ f } from 'm';
        probe(0);
      `,
      output: dedent`
        import { /* c */ f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'refused when a type-only declaration imports it',
      code: dedent`
        import type { f } from 'm';
        probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: '(none)' } }],
    },
    {
      name: 'refused when another import binds the name',
      code: dedent`
        import { g as f } from 'm';
        probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: '(none)' } }],
    },
    {
      name: 'refused when an import from another module binds the name',
      code: dedent`
        import { f } from 'other';
        probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: '(none)' } }],
    },
    {
      name: 'a new declaration when the module has no named import',
      code: dedent`
        import * as m from 'm';
        probe(0);
      `,
      output: dedent`
        import { f } from 'm';
        import * as m from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'braces added to a lone default import from the module',
      code: dedent`
        import D from 'm';
        probe(0);
      `,
      output: dedent`
        import D, { f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'added inside the empty braces of a lone `import {}`',
      code: dedent`
        import {} from 'm';
        probe(0);
      `,
      output: dedent`
        import { f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'added inside the empty braces after a default import',
      code: dedent`
        import D, {} from 'm';
        probe(0);
      `,
      output: dedent`
        import D, { f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'a declaration with a value specifier before earlier empty braces',
      code: dedent`
        import {} from 'm';
        import { a } from 'm';
        probe(0);
      `,
      output: dedent`
        import {} from 'm';
        import { a, f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'existing braces before new ones after a default import',
      code: dedent`
        import D from 'm';
        import { type A } from 'm';
        probe(0);
      `,
      output: dedent`
        import D from 'm';
        import { type A, f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'the braces of import attributes are not the import braces',
      code: dedent`
        import D from 'm' with { type: 'json' };
        probe(0);
      `,
      output: dedent`
        import D, { f } from 'm' with { type: 'json' };
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'the empty braces of `import type {}` do not take a value',
      code: dedent`
        import type {} from 'm';
        probe(0);
      `,
      output: dedent`
        import { f } from 'm';
        import type {} from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
    {
      name: 'a new declaration after a directive',
      code: dedent`
        'use client';
        probe(0);
      `,
      output: dedent`
        'use client';
        import { f } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f' } }],
    },
  ],
});

ruleTester.run(
  'bindValueImports with several names',
  probeBinding(['f', 'h', 'k']),
  {
    valid: [],
    invalid: [
      {
        name: 'every name it has to add goes in one edit',
        code: dedent`
          import { a, type h, k as l } from 'm';
          probe(0);
        `,
        output: dedent`
          import { a, h, k as l, f } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'f, h, l' } }],
      },
      {
        name: 'one name refused refuses them all',
        code: dedent`
          import { a } from 'm';
          import type { k } from 'm';
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: '(none)' } }],
      },
    ],
  },
);

const probeBindingAt = (
  names: readonly string[],
): ReturnType<typeof probeRule> =>
  probeRule(
    (context, argument) =>
      bindValueImportsAt(
        context.sourceCode,
        'm',
        names,
      )(argument)?.localNames.join(', ') ?? '(none)',
    (context, fixer, argument) =>
      bindValueImportsAt(
        context.sourceCode,
        'm',
        names,
      )(argument)?.edits(fixer) ?? [],
  );

ruleTester.run('bindValueImportsAt', probeBindingAt(['f', 'h']), {
  valid: [],
  invalid: [
    {
      name: 'written through a namespace import, with no edit',
      code: dedent`
        import * as ns from 'm';
        probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: 'ns.f, ns.h' } }],
    },
    {
      name: 'a value named import comes before the namespace',
      code: dedent`
        import { f as g } from 'm';
        import * as ns from 'm';
        probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: 'g, ns.h' } }],
    },
    {
      name: 'the namespace comes before dropping `type`',
      code: dedent`
        import { type f } from 'm';
        import * as ns from 'm';
        probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: 'ns.f, ns.h' } }],
    },
    {
      name: 'a namespace import beside a default import',
      code: dedent`
        import D, * as ns from 'm';
        probe(D);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: 'ns.f, ns.h' } }],
    },
    {
      name: '`import type * as` is passed over',
      code: dedent`
        import type * as ns from 'm';
        probe(0);
      `,
      output: dedent`
        import { f, h } from 'm';
        import type * as ns from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f, h' } }],
    },
    {
      name: 'a shadowed namespace falls back to a named import',
      code: dedent`
        import * as ns from 'm';
        const run = (ns: number) => probe(ns);
      `,
      output: dedent`
        import { f, h } from 'm';
        import * as ns from 'm';
        const run = (ns: number) => probe(ns);
      `,
      errors: [{ messageId: 'result', data: { result: 'f, h' } }],
    },
    {
      name: 'a namespace shadowed only as a type is still written',
      code: dedent`
        import * as ns from 'm';
        const run = <ns,>() => probe(0);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: 'ns.f, ns.h' } }],
    },
    {
      name: 'refused where a name it would write is shadowed',
      code: dedent`
        import { f } from 'm';
        const run = (f: number) => probe(f);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: '(none)' } }],
    },
    {
      name: 'refused when both the namespace and the fallback are taken',
      code: dedent`
        import * as ns from 'm';
        const run = (ns: number, f: number) => probe(ns + f);
      `,
      output: null,
      errors: [{ messageId: 'result', data: { result: '(none)' } }],
    },
    {
      name: 'with no namespace import, bound as bindValueImports binds it',
      code: dedent`
        import { a } from 'm';
        probe(0);
      `,
      output: dedent`
        import { a, f, h } from 'm';
        probe(0);
      `,
      errors: [{ messageId: 'result', data: { result: 'f, h' } }],
    },
  ],
});

// `e` re-exports both names `m` exports; `p` only `f`.
const equivalentModules = [
  { moduleName: 'e', exportNames: ['f', 'h'] },
  { moduleName: 'p', exportNames: ['f'] },
] as const;

const probeEquivalentBindingAt = (
  names: readonly string[],
): ReturnType<typeof probeRule> =>
  probeRule(
    (context, argument) =>
      bindValueImportsAt(
        context.sourceCode,
        'm',
        names,
        equivalentModules,
      )(argument)?.localNames.join(', ') ?? '(none)',
    (context, fixer, argument) =>
      bindValueImportsAt(
        context.sourceCode,
        'm',
        names,
        equivalentModules,
      )(argument)?.edits(fixer) ?? [],
  );

ruleTester.run(
  'bindValueImportsAt with equivalent modules',
  probeEquivalentBindingAt(['f', 'h']),
  {
    valid: [],
    invalid: [
      {
        name: "an equivalent module's import is reused, and takes the name to add",
        code: dedent`
          import { f as g } from 'e';
          probe(0);
        `,
        output: dedent`
          import { f as g, h } from 'e';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'g, h' } }],
      },
      {
        name: "the module's own import takes the name to add first",
        code: dedent`
          import { f } from 'e';
          import { a } from 'm';
          probe(0);
        `,
        output: dedent`
          import { f } from 'e';
          import { a, h } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'f, h' } }],
      },
      {
        name: 'a name the equivalent module does not export goes into a new import',
        code: dedent`
          import { f } from 'p';
          probe(0);
        `,
        output: dedent`
          import { h } from 'm';
          import { f } from 'p';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'f, h' } }],
      },
      {
        name: 'refused when a name the module does not share binds it',
        code: dedent`
          import { h } from 'p';
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: '(none)' } }],
      },
      {
        name: "written through an equivalent module's namespace that exports every name",
        code: dedent`
          import * as en from 'e';
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: 'en.f, en.h' } }],
      },
      {
        name: 'a namespace that does not export every name is passed over',
        code: dedent`
          import * as pn from 'p';
          probe(0);
        `,
        output: dedent`
          import { f, h } from 'm';
          import * as pn from 'p';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'f, h' } }],
      },
      {
        name: "the module's own namespace comes first",
        code: dedent`
          import * as en from 'e';
          import * as ns from 'm';
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: 'ns.f, ns.h' } }],
      },
      {
        name: "an equivalent module's inline `type` import is dropped",
        code: dedent`
          import { type f } from 'e';
          probe(0);
        `,
        output: dedent`
          import { f, h } from 'e';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'f, h' } }],
      },
    ],
  },
);

ruleTester.run(
  'addTypeImports',
  probeRule(
    () => 'added',
    // Once, as a rule fixes only what the file does not import yet.
    (context, fixer) =>
      getNamedImports(
        getImportDeclarations(context.sourceCode.ast, 'm'),
      ).includes('T')
        ? []
        : addTypeImports(fixer, context.sourceCode, 'm', ['T', 'U']),
  ),
  {
    valid: [],
    invalid: [
      ["import type { A } from 'm';", "import type { A, T, U } from 'm';"],
      ["import type {} from 'm';", "import type { T, U } from 'm';"],
      ["import { a } from 'm';", "import { a, type T, type U } from 'm';"],
      ["import D, {} from 'm';", "import D, { type T, type U } from 'm';"],
      ["import D from 'm';", "import D, { type T, type U } from 'm';"],
      [
        "import { a } from 'm';\nimport type { A } from 'm';",
        "import { a } from 'm';\nimport type { A, T, U } from 'm';",
      ],
      [
        "import { type V } from 'm';",
        "import { type V, type T, type U } from 'm';",
      ],
      ["import {} from 'm';", "import { type T, type U } from 'm';"],
      [
        "import {} from 'm';\nimport { a } from 'm';",
        "import {} from 'm';\nimport { a, type T, type U } from 'm';",
      ],
      [
        "import { type V } from 'm';\nimport { a } from 'm';",
        "import { type V } from 'm';\nimport { a, type T, type U } from 'm';",
      ],
      [
        "import type D from 'm';",
        // `import type D, { … }` is not allowed.
        "import { type T, type U } from 'm';\nimport type D from 'm';",
      ],
      [
        "import * as m from 'm';",
        "import { type T, type U } from 'm';\nimport * as m from 'm';",
      ],
    ].map(([imports, output]) => ({
      code: `${imports}\nprobe(0);`,
      output: `${output}\nprobe(0);`,
      errors: [{ messageId: 'result', data: { result: 'added' } }],
    })),
  },
);

describe('bindValueImports with the default parser', () => {
  // ESLint's default parser, which reads `.js` and `.mjs` files, leaves out
  // `importKind`: an import is a value import unless it says `type`.
  test('a missing importKind is a value import', () => {
    const linter = new Linter();

    const messages = linter.verify(
      dedent`
        import { f } from 'm';
        probe(0);
      `,
      {
        files: ['**/*.mjs'],
        plugins: {
          // `Linter` takes the plugin as mutable.
          // eslint-disable-next-line total-functions/no-unsafe-type-assertion
          probe: { rules: { probe: probeBinding(['f']) } } as never,
        },
        rules: { 'probe/probe': 'error' },
      },
      'file.mjs',
    );

    assert.deepStrictEqual(
      messages.map(({ message, fix }) => [message, fix] as const),
      [['f', undefined]],
    );
  });
});

ruleTester.run(
  'hasCommentWithin',
  probeRule((context, argument) =>
    hasCommentWithin(context.sourceCode, argument, [argument.range])
      ? 'comment'
      : 'none',
  ),
  {
    valid: [],
    invalid: [
      {
        name: 'a comment inside the range',
        code: 'probe(f(/* c */ x));',
        errors: [{ messageId: 'result', data: { result: 'comment' } }],
      },
      {
        name: 'no comment',
        code: 'probe(f(x)); // c',
        errors: [{ messageId: 'result', data: { result: 'none' } }],
      },
    ],
  },
);

ruleTester.run(
  'buildNamedImportFix with no specifiers',
  probeRule(
    () => 'none',
    (context, fixer) =>
      buildNamedImportFix(fixer, context.sourceCode.ast, 'm', []),
  ),
  {
    valid: [],
    invalid: [
      {
        name: 'no fix',
        code: 'probe(0);',
        output: null,
        errors: [{ messageId: 'result', data: { result: 'none' } }],
      },
    ],
  },
);

ruleTester.run(
  'inlineTypeQualifierRange',
  probeRule((context) => {
    const [declaration] = context.sourceCode.ast.body;

    const specifier =
      declaration?.type === AST_NODE_TYPES.ImportDeclaration ||
      declaration?.type === AST_NODE_TYPES.ExportNamedDeclaration
        ? declaration.specifiers[0]
        : undefined;

    const range =
      specifier?.type === AST_NODE_TYPES.ImportSpecifier ||
      specifier?.type === AST_NODE_TYPES.ExportSpecifier
        ? inlineTypeQualifierRange(context.sourceCode, specifier)
        : undefined;

    return range === undefined
      ? '(none)'
      : JSON.stringify(context.sourceCode.text.slice(...range));
  }),
  {
    valid: [],
    invalid: [
      {
        name: 'an import specifier: `type` and the space after it',
        code: dedent`
          import { type A } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: '"type "' } }],
      },
      {
        name: 'an export specifier: up to a comment, which stays',
        code: dedent`
          export { type /* kept */ A } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: '"type "' } }],
      },
      {
        name: 'a value specifier has none',
        code: dedent`
          import { A } from 'm';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: '(none)' } }],
      },
    ],
  },
);

// `A` of `m` is also the namespace `m/a` is as a whole.
const namespaceSubpaths = [{ exportName: 'A', moduleName: 'm/a' }] as const;

const probeSubpathBindingAt = (
  names: readonly string[],
): ReturnType<typeof probeRule> =>
  probeRule(
    (context, argument) =>
      bindValueImportsAt(
        context.sourceCode,
        'm',
        names,
        [],
        namespaceSubpaths,
      )(argument)?.localNames.join(', ') ?? '(none)',
    (context, fixer, argument) =>
      bindValueImportsAt(
        context.sourceCode,
        'm',
        names,
        [],
        namespaceSubpaths,
      )(argument)?.edits(fixer) ?? [],
  );

ruleTester.run(
  'bindValueImportsAt with namespace subpaths',
  probeSubpathBindingAt(['A']),
  {
    valid: [],
    invalid: [
      {
        name: "the subpath's namespace import is the export, with no edit",
        code: dedent`
          import * as A from 'm/a';
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: 'A' } }],
      },
      {
        name: "an alias of the subpath's namespace is written by its local name",
        code: dedent`
          import * as Ar from 'm/a';
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: 'Ar' } }],
      },
      {
        name: "added from its subpath rather than read through the module's namespace, where the file imports a value from a subpath",
        code: dedent`
          import * as ns from 'm';
          import { x } from 'm/a';
          probe(0);
        `,
        output: dedent`
          import * as ns from 'm';
          import { x } from 'm/a';
          import * as A from 'm/a';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'A' } }],
      },
      {
        name: 'added below a comment that ends the line of the last import',
        code: dedent`
          import { x } from 'm/a'; // about this line
          probe(0);
        `,
        output: dedent`
          import { x } from 'm/a'; // about this line
          import * as A from 'm/a';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'A' } }],
      },
      {
        name: 'added right after the last import where code follows it on its line',
        code: "import { x } from 'm/a'; probe(/* c */ 0);",
        output:
          "import { x } from 'm/a';\nimport * as A from 'm/a'; probe(/* c */ 0);",
        errors: [{ messageId: 'result', data: { result: 'A' } }],
      },
      {
        name: 'added by name beside a type-only import of a subpath',
        code: dedent`
          import { b } from 'm';
          import type { X } from 'm/a';
          probe(0);
        `,
        output: dedent`
          import { b, A } from 'm';
          import type { X } from 'm/a';
          probe(0);
        `,
        errors: [{ messageId: 'result', data: { result: 'A' } }],
      },
      {
        name: "read through the module's namespace where a local binding shadows the subpath's",
        code: dedent`
          import * as ns from 'm';
          import * as A from 'm/a';
          const f = (A) => {
            probe(0);
          };
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: 'ns.A' } }],
      },
      {
        name: "read through the module's namespace where a local binding has the name",
        code: dedent`
          import * as ns from 'm';
          import { x } from 'm/a';
          const f = (A) => {
            probe(0);
          };
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: 'ns.A' } }],
      },
      ...[
        "import type { X } from 'm/a';",
        "import { type X } from 'm/a';",
        "import 'm/a';",
        "import { x } from 'm/a'; import { A } from 'other';",
        "import { x } from 'm/a'; import { type A } from 'm';",
        "import { x } from 'm/a'; import { type A as T } from 'm';",
      ].map((others) => ({
        name: `read through the module's namespace beside: ${others}`,
        code: dedent`
          import * as ns from 'm';
          ${others}
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result' as const, data: { result: 'ns.A' } }],
      })),
      {
        name: 'refused where a local binding shadows the namespace',
        code: dedent`
          import * as A from 'm/a';
          const run = (A: number) => probe(A);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: '(none)' } }],
      },
      {
        name: '`import type * as` of the subpath binds no value, and takes the name',
        code: dedent`
          import type * as A from 'm/a';
          probe(0);
        `,
        output: null,
        errors: [{ messageId: 'result', data: { result: '(none)' } }],
      },
      {
        name: 'added as a namespace import where the file imports another subpath',
        code: dedent`
          import * as B from 'm/b';
          probe(B);
        `,
        output: dedent`
          import * as B from 'm/b';
          import * as A from 'm/a';
          probe(B);
        `,
        errors: [{ messageId: 'result', data: { result: 'A' } }],
      },
      {
        name: 'added by name from the module where the file imports no subpath',
        code: dedent`
          import { f } from 'm';
          probe(f);
        `,
        output: dedent`
          import { f, A } from 'm';
          probe(f);
        `,
        errors: [{ messageId: 'result', data: { result: 'A' } }],
      },
    ],
  },
);
