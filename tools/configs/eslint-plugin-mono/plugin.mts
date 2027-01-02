import type { TSESLint } from '@typescript-eslint/utils';
import type { ReadonlyRecord } from 'ts-type-forge';
import { noUnreturnedPromiseInCloudFunction } from './no-unreturned-promise-in-cloud-function.mjs';

/**
 * ESLint rules for this repository alone, published nowhere. A rule that fits
 * no published plugin comes here rather than into the nearest one
 * (`docs/writing-lint-rules.md`, `tools/configs/eslint-plugin-scopes.mts`).
 *
 * Nothing turns these on by itself: the `eslint.config.mts` of each package a
 * rule is for registers the plugin and names the rule. `check-changed` lints no
 * package for a change under `tools/configs/`, so after changing a rule run
 * `check:lint` in the packages that turn it on.
 *
 * ```ts
 * {
 *   plugins: { mono: eslintPluginMono },
 *   rules: { 'mono/no-unreturned-promise-in-cloud-function': 'error' },
 * }
 * ```
 */
export const eslintPluginMono = {
  meta: {
    name: 'eslint-plugin-mono',
  },
  rules: {
    'no-unreturned-promise-in-cloud-function':
      noUnreturnedPromiseInCloudFunction,
  },
} as const satisfies Readonly<{
  meta: Readonly<{ name: string }>;
  rules: ReadonlyRecord<
    string,
    TSESLint.RuleModule<string, readonly unknown[]>
  >;
}>;
