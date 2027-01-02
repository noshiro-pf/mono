import {
  genericArrowTrailingComma,
  noCallSignatureMember,
  noClass,
  noConstructorCall,
  noDecorator,
  noEnum,
  noGlobalTypeShadow,
  noInOperator,
  noInternalModuleImport,
  noLetWithoutMutPrefix,
  noMixedStarExport,
  noNamespaceObjectUse,
  noNewArray,
  noNullInType,
  noSetter,
  noThis,
  noThrow,
  noTry,
  noUsing,
  preferArrowFunction,
  requireAsConst,
  requireReadonlyType,
} from './rules/index.mjs';

/**
 * The sumi JS plugin for oxlint: the language rules oxlint has no native
 * equivalent for. Loaded by `oxlintrc.jsonc` through `jsPlugins` (from the
 * built `dist/plugin/plugin.mjs`), and referenced there as `sumi/<rule>`.
 *
 * The default export is the plugin protocol (ESLint v9 shape).
 */
export const sumiPlugin = {
  meta: { name: 'sumi' },
  rules: {
    'generic-arrow-trailing-comma': genericArrowTrailingComma,
    'no-call-signature-member': noCallSignatureMember,
    'no-class': noClass,
    'no-constructor-call': noConstructorCall,
    'no-decorator': noDecorator,
    'no-enum': noEnum,
    'no-global-type-shadow': noGlobalTypeShadow,
    'no-internal-module-import': noInternalModuleImport,
    'no-namespace-object-use': noNamespaceObjectUse,
    'no-null-in-type': noNullInType,
    'no-in-operator': noInOperator,
    'no-let-without-mut-prefix': noLetWithoutMutPrefix,
    'no-mixed-star-export': noMixedStarExport,
    'no-new-array': noNewArray,
    'no-setter': noSetter,
    'no-this': noThis,
    'no-throw': noThrow,
    'no-try': noTry,
    'no-using': noUsing,
    'prefer-arrow-function': preferArrowFunction,
    'require-as-const': requireAsConst,
    'require-readonly-type': requireReadonlyType,
  },
} as const;

export default sumiPlugin;
