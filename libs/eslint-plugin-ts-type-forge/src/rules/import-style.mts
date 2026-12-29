import type { TSESLint } from '@typescript-eslint/utils';
import { getImportDeclarations, getImportedLocalName } from 'eslint-rule-forge';
import { Arr } from 'ts-data-forge';
import { TS_TYPE_FORGE_MODULE, type ReservedTypeName } from './constants.mjs';
import { foreignDefinitionsOf } from './reserved-type-names.mjs';

/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

/** `JSONSchema4`, reached through the public rule-module types. */
type JsonSchema = Exclude<
  TSESLint.RuleModule<string, readonly unknown[]>['meta']['schema'],
  readonly unknown[]
>;

export type ImportStyle = 'global' | 'named';

export const DEFAULT_IMPORT_STYLE: ImportStyle = 'named';

export const IMPORT_STYLE_SCHEMA_PROPERTY: JsonSchema = {
  type: 'string',
  enum: ['global', 'named'],
  description: [
    'How the ts-type-forge type is brought into scope.',
    "'named' (default) makes the autofix import the type from",
    `\`${TS_TYPE_FORGE_MODULE}\` when the name is not imported yet,`,
    "adding it to an existing import of the module where there is one; 'global' assumes the",
    'ambient globals of `ts-type-forge/global` and never touches',
    'imports.',
  ].join(' '),
};

/**
 * Resolves how a ts-type-forge type name should be written in this file, and
 * whether the fix has to add an import for it.
 *
 * Returns `undefined` when the name the fix would write (the canonical one, or
 * the local name of an existing ts-type-forge import of it) is bound to
 * something else anywhere in the file ({@link foreignDefinitionsOf}): at the top
 * level or by a type parameter, type alias or interface around the rewrite, it
 * would make the rewritten type resolve to the wrong declaration, and elsewhere
 * a rename of that binding could. `no-reserved-type-name` reports the binding.
 */
export const resolveTypeName = (
  sourceCode: Readonly<TSESLint.SourceCode>,
  canonicalName: ReservedTypeName,
  importStyle: ImportStyle,
): Readonly<{ localName: string; needsImport: boolean }> | undefined => {
  const importedLocalName = getImportedLocalName(
    getImportDeclarations(sourceCode.ast, TS_TYPE_FORGE_MODULE),
    canonicalName,
  );

  const localName = importedLocalName ?? canonicalName;

  return Arr.isNonEmpty(
    foreignDefinitionsOf(sourceCode, localName, canonicalName),
  )
    ? undefined
    : {
        localName,
        needsImport: importedLocalName === undefined && importStyle === 'named',
      };
};
