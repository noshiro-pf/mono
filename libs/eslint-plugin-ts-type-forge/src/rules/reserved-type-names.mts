import {
  AST_NODE_TYPES,
  type TSESLint,
  type TSESTree,
} from '@typescript-eslint/utils';
import { importedNameOf } from 'eslint-rule-forge';
import { Arr } from 'ts-data-forge';
import { TS_TYPE_FORGE_MODULE } from './constants.mjs';

/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

/**
 * Every definition in the file, at any level, that binds `localName` to
 * something other than the ts-type-forge export `canonicalName`: a declaration
 * of any kind (a type alias, an interface, a class, an enum, a type parameter, a
 * variable, a parameter), an import from another module, or another
 * ts-type-forge export imported under the name. An enum member counts too:
 * inside its enum's body a type name resolves to it.
 *
 * `no-reserved-type-name` reports these, and a fix that would write `localName`
 * is withheld while there is one, wherever in the file it is: the name it
 * writes could otherwise be captured, and renaming the reported binding
 * afterwards with an editor's rename would carry the written name along with
 * it.
 *
 * A class or a named function expression is a variable of two scopes, its own
 * and the one around it, with one identifier; each identifier is listed once.
 */
export const foreignDefinitionsOf = (
  sourceCode: Readonly<TSESLint.SourceCode>,
  localName: string,
  canonicalName: string,
): readonly TSESLint.Scope.Definition[] =>
  Arr.uniqBy(
    (definitionsByName(sourceCode).get(localName) ?? []).filter(
      (def) => !isTsTypeForgeImportOf(def, canonicalName),
    ),
    (def) => def.name.range[0],
  );

const mut_definitionsCache = new WeakMap<
  TSESTree.Program,
  ReadonlyMap<string, readonly TSESLint.Scope.Definition[]>
>();

/**
 * The definitions of the file by name, read once per file: the rules ask once
 * per rewrite and per suggested alternative, which a scan of every scope each
 * time would make quadratic in a large file.
 */
const definitionsByName = (
  sourceCode: Readonly<TSESLint.SourceCode>,
): ReadonlyMap<string, readonly TSESLint.Scope.Definition[]> => {
  const cached = mut_definitionsCache.get(sourceCode.ast);

  if (cached !== undefined) {
    return cached;
  }

  const mut_result = new Map<string, TSESLint.Scope.Definition[]>();

  // A parameter of a signature with no body (a function type, a method
  // signature, an overload) counts too, though its name is only a label: a fix
  // that imports the name would leave the label shadowing the type-only import,
  // which `@typescript-eslint/no-shadow` reports where both `ignoreTypeValueShadow` and
  // `ignoreFunctionTypeParameterNameValueShadow` are off, as
  // `eslint-config-typed` has them.
  for (const scope of sourceCode.scopeManager?.scopes ?? []) {
    for (const variable of scope.variables) {
      const mut_defs = mut_result.get(variable.name);

      if (mut_defs === undefined) {
        mut_result.set(variable.name, Array.from(variable.defs));
      } else {
        mut_defs.push(...variable.defs);
      }
    }
  }

  mut_definitionsCache.set(sourceCode.ast, mut_result);

  return mut_result;
};

// A declaration inside `declare module 'ts-type-forge'` is not exempt: every
// reserved name is a type alias there, which does not merge, so redeclaring one
// is a TypeScript error of its own. Nor is a hand-written alias of the same
// type (`type StrictOmit<T, K> = import('ts-type-forge').StrictOmit<T, K>`):
// it is a second binding of the name, and `ts-type-forge/global` already
// provides the globals such a shim would declare.
/** Whether `def` is `import { canonicalName [as …] } from 'ts-type-forge'`. */
const isTsTypeForgeImportOf = (
  def: TSESLint.Scope.Definition,
  canonicalName: string,
): boolean =>
  def.node.type === AST_NODE_TYPES.ImportSpecifier &&
  def.node.parent.type === AST_NODE_TYPES.ImportDeclaration &&
  def.node.parent.source.value === TS_TYPE_FORGE_MODULE &&
  importedNameOf(def.node) === canonicalName;
