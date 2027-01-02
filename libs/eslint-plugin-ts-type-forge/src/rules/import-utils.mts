import type { TSESLint } from '@typescript-eslint/utils';
import { addTypeImports } from 'eslint-rule-forge';
import { TS_TYPE_FORGE_MODULE } from './constants.mjs';

/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

/**
 * The edits that import the ts-type-forge types `names` the file does not
 * import yet, as `addTypeImports` places them.
 *
 * Fixes that add an import overlap, so `--fix` applies one per pass, and the
 * rest in later passes, by when the file imports their names (see
 * `resolveTypeName`).
 */
export const buildTypeImportFix = (
  fixer: TSESLint.RuleFixer,
  sourceCode: Readonly<TSESLint.SourceCode>,
  names: readonly string[],
): readonly TSESLint.RuleFix[] =>
  addTypeImports(fixer, sourceCode, TS_TYPE_FORGE_MODULE, names);
