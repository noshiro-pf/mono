import type { ReadonlyRecord } from 'ts-type-forge';

/**
 * What each published ESLint plugin of this repository is for, and so which
 * rules it may hold. Keyed by the directory of its source.
 * `check:root:eslint-plugin-scopes` holds the plugins to this table.
 *
 * ## Which plugin a new rule goes in
 *
 * Ask whose code the rule is about, before writing it, and even when an issue
 * names a plugin for it:
 *
 * - **Any TypeScript project's.** One of the topics below says what it is
 *   about, and the rule is useful to a project that has nothing else in common
 *   with this repository: a plugin with {@link TopicScope}.
 * - **The users of one package's.** The plugin for that package, a
 *   {@link PackageScope}.
 * - **Neither**, because no plugin is for that package, or because only this
 *   repository wants the rule: `tools/configs/eslint-plugin-mono/`, which is
 *   published nowhere. Moving a rule out of it later costs nothing; taking one
 *   out of a published plugin is a breaking change.
 *
 * **Do not add a topic or a package to make a rule fit.** One that fits no
 * topic is the rule in the wrong plugin. A plugin's scope is the user's to
 * widen: ask first.
 */
export const eslintPluginScopes: ReadonlyRecord<string, EslintPluginScope> = {
  'libs/eslint-plugin-ts-restrictions/src': {
    kind: 'any project',
    topics: {
      language: 'the syntax and the types of TypeScript itself',
      'built-in object': 'what ECMAScript defines: Array, Date, Promise, Set',
      comment: 'comments and JSDoc',
      'set by the config': 'nothing until a config names what to restrict',
    },
    rules: {
      'check-destructuring-completeness': 'language',
      'explicit-collection-type-arguments': 'built-in object',
      'function-order': 'language',
      'no-clock-read-at-module-load': 'built-in object',
      'no-date-only-string-to-date': 'built-in object',
      'no-detached-jsdoc': 'comment',
      'no-empty-rejection-handler': 'built-in object',
      'no-export-type-side-effects': 'language',
      'no-hidden-type-assertions': 'language',
      'no-negated-comparison': 'language',
      'no-optional-phantom-property': 'language',
      'no-ragged-comment-wrap': 'comment',
      'no-restricted-cast-name': 'set by the config',
      'no-restricted-syntax': 'set by the config',
      'no-string-spread': 'language',
      'no-unnecessary-array-from': 'built-in object',
      'no-unnecessary-coalesce-undefined': 'language',
      'prefer-curried-call': 'language',
      'prefer-dedent': 'language',
      'prefer-logical-over-boolean-ternary': 'language',
      'prefer-non-mutating-array-method': 'built-in object',
      'prefer-nullish-coalescing-when-safe': 'language',
      'prefer-optional-chain-over-ternary': 'language',
      'prefer-range-in-number-line-order': 'language',
      'prefer-ternary': 'language',
      'require-date-setter-day': 'built-in object',
    },
    packages: {
      cspell: 'the directives in comments, which are no prose',
      dedent: '`prefer-dedent` takes any tag, and its message names one',
      eslint: 'the directives in comments, which are no prose',
      oxlint: 'the directives in comments, which are no prose',
      prettier: 'its directives, and the print width its configuration sets',
    },
  },

  'libs/eslint-plugin-ts-ui-restrictions/src': {
    kind: 'any project',
    topics: {
      JSX: 'JSX expressions, whatever renders them',
      'DOM event': 'handlers of the events a browser dispatches',
    },
    rules: {
      'jsx-boolean-logical-operands': 'JSX',
      'require-ime-guard': 'DOM event',
    },
    packages: {
      'synstate-dom':
        'the message of `require-ime-guard` names a helper that guards',
    },
  },

  // eslint-plugin-ts-restrictions, and what only eslint-config-typed has.
  'libs/eslint-config-typed/src/plugins/ts-restrictions': {
    kind: 'any project',
    topics: {
      language: 'the syntax and the types of TypeScript itself',
      'built-in object': 'what ECMAScript defines: Array, Date, Promise, Set',
      moved: 'the old id of a rule another plugin has now',
      'its own entry': 'the rules of a plugin this table has on its own',
    },
    rules: {
      '...standaloneTsRestrictionsRules': 'its own entry',
      'prefer-catch': 'built-in object',
      'prefer-global-this': 'language',
      'jsx-boolean-logical-operands': 'moved',
      'require-ime-guard-on-enter': 'moved',
    },
  },

  // A fork of eslint-plugin-total-functions, its fp-ts rules included.
  'libs/eslint-config-typed/src/plugins/total-functions': {
    kind: 'any project',
    topics: {
      'partial function': 'built-in functions that throw for some arguments',
      'type safety': 'code the type checker accepts and should not',
      'fp-ts': "fp-ts's effects, as the original plugin has them",
      moved: 'the old id of a rule another plugin has now',
    },
    rules: {
      'no-enums': 'type safety',
      'no-hidden-type-assertions': 'moved',
      'no-nested-fp-ts-effects': 'fp-ts',
      'no-partial-array-reduce': 'partial function',
      'no-partial-division': 'partial function',
      'no-partial-string-normalize': 'partial function',
      'no-partial-url-constructor': 'partial function',
      'no-premature-fp-ts-effects': 'fp-ts',
      'no-unsafe-mutable-readonly-assignment': 'type safety',
      'no-unsafe-readonly-mutable-assignment': 'type safety',
      'no-unsafe-type-assertion': 'type safety',
      'require-strict-mode': 'type safety',
    },
    packages: { 'fp-ts': 'the two rules of the original plugin' },
  },

  // A fork of eslint-plugin-strict-dependencies.
  'libs/eslint-config-typed/src/plugins/strict-dependencies': {
    kind: 'any project',
    topics: {
      'set by the config': 'nothing until a config names what to restrict',
    },
    rules: { 'strict-dependencies': 'set by the config' },
  },

  // A fork of eslint-plugin-tree-shakable.
  'libs/eslint-config-typed/src/plugins/tree-shakable': {
    kind: 'any project',
    topics: { import: 'how a module is imported' },
    rules: { 'import-star': 'import' },
  },

  // Helpers, and rules a plugin builds by saying which package they are for. The
  // message of `no-mixed-subpath-import` names a bundler.
  'libs/eslint-rule-forge/src': {
    kind: 'package',
    packages: ['eslint-rule-forge', 'esbuild'],
  },

  'libs/eslint-plugin-immer-coding-style/src': {
    kind: 'package',
    packages: ['immer'],
  },

  'libs/eslint-plugin-react-coding-style/src': {
    kind: 'package',
    packages: ['react'],
  },

  'libs/eslint-plugin-synstate/src': {
    kind: 'package',
    packages: [
      'synstate',
      'synstate-dom',
      'synstate-preact-hooks',
      'synstate-preact-signals',
      'synstate-react-hooks',
      'synstate-react-hooks-compat',
    ],
  },

  'libs/eslint-plugin-synstate-dom-a11y/src': {
    kind: 'package',
    packages: ['synstate-dom'],
  },

  // ts-data-forge re-exports from the other two, whose names its rules treat as
  // its own.
  'libs/eslint-plugin-ts-data-forge/src': {
    kind: 'package',
    packages: ['ts-data-forge', 'ts-std-forge', 'ts-type-forge'],
  },

  'libs/eslint-plugin-ts-fortress/src': {
    kind: 'package',
    packages: ['ts-fortress'],
  },

  'libs/eslint-plugin-ts-std-forge/src': {
    kind: 'package',
    packages: ['ts-std-forge', 'ts-data-forge'],
  },

  'libs/eslint-plugin-ts-type-forge/src': {
    kind: 'package',
    packages: ['ts-type-forge'],
  },

  'libs/eslint-plugin-vitest-coding-style/src': {
    kind: 'package',
    packages: ['vitest'],
  },
} as const;

export type EslintPluginScope = PackageScope | TopicScope;

/** A plugin for the code of whoever uses one package, or one and its family. */
export type PackageScope = Readonly<{
  kind: 'package';

  /** The packages its rules are about: the only ones they may name. */
  packages: readonly string[];
}>;

/** A plugin for any TypeScript project's code, whatever it depends on. */
export type TopicScope = Readonly<{
  kind: 'any project';

  /** What its rules may be about, each topic with what it covers. */
  topics: ReadonlyRecord<string, string>;

  /**
   * Every rule it has, each with the topic it is about. Rules spread into the
   * plugin's (`...otherRules`) are one entry, under that name.
   */
  rules: ReadonlyRecord<string, string>;

  /**
   * The packages a rule names though it is not about them, each with the
   * reason. A rule that is about a package does not belong in such a plugin.
   */
  packages?: ReadonlyRecord<string, string>;
}>;
