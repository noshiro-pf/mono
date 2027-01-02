import type { ReadonlyRecord } from 'ts-type-forge';
import { tsDataForgeRules } from './rules/index.mjs';
import type { ESLintFlatConfig, ESLintPlugin } from './types.mjs';

/**
 * Every rule this plugin ships, at `error`.
 *
 * The `satisfies` clause below is keyed off {@link tsDataForgeRules}, so
 * leaving a rule out, naming one that does not exist, or setting one to
 * anything but `error` fails to type-check. That is the whole check; no test
 * repeats it.
 */
const recommendedRules = {
  'ts-data-forge/prefer-canonical-array-slicing': 'error',
  'ts-data-forge/prefer-canonical-length-cast': 'error',
  'ts-data-forge/prefer-canonical-length-guard': 'error',
  'ts-data-forge/prefer-arr-generate': 'error',
  'ts-data-forge/prefer-arr-is-array': 'error',
  'ts-data-forge/prefer-arr-scan': 'error',
  'ts-data-forge/prefer-arr-sum': 'error',
  'ts-data-forge/prefer-arr-uniq': 'error',
  'ts-data-forge/prefer-as-int': 'error',
  'ts-data-forge/prefer-is-non-null-object': 'error',
  'ts-data-forge/prefer-range-for-loop': 'error',
  'ts-data-forge/prefer-is-record-and-has-key': 'error',
  'ts-data-forge/prefer-num-safe-parse-int': 'error',
  'ts-data-forge/prefer-num-safe-parse-float': 'error',
  'ts-data-forge/no-mixed-subpath-import': 'error',
  'ts-data-forge/no-side-effect-import': 'error',
  'ts-data-forge/no-unnecessary-type-guard': 'error',
  'ts-data-forge/prefer-comparison-over-nullish-guard': 'error',
  'ts-data-forge/prefer-obj-over-entries-round-trip': 'error',
  'ts-data-forge/prefer-pipe-map-nullable': 'error',
} as const satisfies ReadonlyRecord<
  `ts-data-forge/${keyof typeof tsDataForgeRules}`,
  'error'
>;

const recommendedConfig = {
  name: 'ts-data-forge/recommended',
  plugins: {
    // Resolved lazily so that this config registers the *same* object that
    // `eslintPluginTsDataForge` refers to. ESLint rejects a plugin name that
    // maps to two different objects with `Cannot redefine plugin`, which is
    // what a user combining this preset with their own
    // `plugins: { 'ts-data-forge': eslintPluginTsDataForge }` entry would hit
    // if the preset embedded a separate copy of the plugin.
    get 'ts-data-forge'(): ESLintPlugin {
      return eslintPluginTsDataForge;
    },
  },
  rules: recommendedRules,
} as const satisfies ESLintFlatConfig;

export const eslintPluginTsDataForge = {
  meta: {
    name: 'eslint-plugin-ts-data-forge',
  },
  rules: tsDataForgeRules,
  configs: {
    /** Enables every rule of this plugin at `error`. */
    recommended: recommendedConfig,
  },
} as const satisfies ESLintPlugin;
