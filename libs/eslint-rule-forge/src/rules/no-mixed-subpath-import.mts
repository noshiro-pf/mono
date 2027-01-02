import {
  AST_NODE_TYPES,
  type TSESLint,
  type TSESTree,
} from '@typescript-eslint/utils';
import {
  getImportDeclarations,
  importedNameOf,
  importsValueFrom,
  type NamespaceSubpath,
} from '../imports.mjs';
import { asNode } from '../nodes.mjs';
import { staticPropertyName } from '../references.mjs';
import { outermostTypeWrapper } from '../type-wrappers.mjs';
import { builtBy } from './rule-factory.mjs';

/**
 * Builds a rule that reports an export of `moduleName` that is a whole module
 * namespace (`import { Arr } from 'ts-data-forge'`) in a file that imports from
 * one of the subpaths (`ts-data-forge/array`). A subpath is imported so that a
 * bundler keeps only the functions called; a bundler that does not see through
 * the re-exported namespace (esbuild) keeps all of it, and the file loses for
 * that export what it took the subpath for. An export whose subpath is another
 * than the one imported is reported too: the file has chosen, and the other
 * fixes of a plugin add it from its subpath as well (`bindValueImports`).
 *
 * The export is read by name and through a namespace import of the module
 * (`ns.Arr`). Type-only imports on either side are erased and do not count. Not
 * followed: a namespace import destructured, passed on whole or aliased
 * (`import Arr = ns.Arr`), and an `export … from` on either side, where what the
 * file offers is at stake rather than what it uses.
 *
 * The fix only rewrites the import of an export taken by name, which leaves
 * every use of it as written. Where the uses would have to change — `ns.Arr`, or
 * a name beside a namespace import of the same subpath — there is none. Nor is
 * there where the export is used whole (`f(Arr)`, `const { sum } = Arr`): all of
 * it is kept from either place, and it may be the subpath import that should go.
 */
export const createNoMixedSubpathImport = ({
  moduleName,
  namespaceSubpaths,
}: Readonly<{
  /** The module whose exports are also subpaths. */
  moduleName: string;

  /** The exports to take from a subpath, and the subpath of each. */
  namespaceSubpaths: readonly NamespaceSubpath[];
}>): TSESLint.RuleModule<'useSubpath' | 'useImportedSubpath', readonly []> =>
  builtBy(createNoMixedSubpathImport, {
    meta: {
      type: 'suggestion',
      docs: {
        description: `In a file that imports from a subpath of \`${moduleName}\`, disallow importing ${namespaceSubpaths
          .map(({ exportName }) => `\`${exportName}\``)
          .join(
            ' or ',
          )} from \`${moduleName}\` itself, which makes esbuild keep the whole of it.`,
      },
      fixable: 'code',
      schema: [],
      messages: {
        useSubpath:
          "`{{exportName}}` from '{{moduleName}}' is the whole of '{{subpath}}', which a bundler may keep entire, while this file imports from '{{imported}}' so that it keeps only what is called. Import it as `import * as {{localName}} from '{{subpath}}'`.",
        useImportedSubpath:
          "`{{exportName}}` from '{{moduleName}}' is the whole of '{{subpath}}', which a bundler may keep entire, while this file imports '{{subpath}}' so that it keeps only what is called. Use that import, `{{localName}}`.",
      },
      defaultOptions: [],
    },

    create: (context) => ({
      'Program:exit': (program) => {
        const { sourceCode } = context;

        const imported = namespaceSubpaths.find((subpath) =>
          importsValueFrom(program, subpath.moduleName),
        )?.moduleName;

        if (imported === undefined) {
          return;
        }

        for (const { node, exportName, localName, fixTo } of valueImportsOf(
          program,
          moduleName,
        ).flatMap((declaration) => usesOf(sourceCode, declaration))) {
          const subpath = namespaceSubpaths.find(
            (candidate) => candidate.exportName === exportName,
          )?.moduleName;

          if (subpath === undefined) {
            continue;
          }

          const existing = namespaceImportOf(program, subpath);

          context.report(
            existing === undefined
              ? {
                  node,
                  messageId: 'useSubpath',
                  data: {
                    exportName,
                    moduleName,
                    subpath,
                    imported,
                    localName,
                  },
                  fix:
                    fixTo(`import * as ${localName} from '${subpath}';`) ??
                    null,
                }
              : {
                  node,
                  messageId: 'useImportedSubpath',
                  data: {
                    exportName,
                    moduleName,
                    subpath,
                    localName: existing,
                  },
                },
          );
        }
      },
    }),
  });

/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

/** A place that takes an export from the module itself. */
type Use = Readonly<{
  node: TSESTree.Node;
  exportName: string;

  /** What the file calls the export, or would call its own import of it. */
  localName: string;

  /**
   * The fix that leaves the export out of the import it comes from and imports
   * it with the statement given instead, if there is one.
   */
  fixTo: (statement: string) => TSESLint.ReportFixFunction | undefined;
}>;

/** The imports of `moduleName` that are not `import type`. */
const valueImportsOf = (
  program: TSESTree.Program,
  moduleName: string,
): readonly TSESTree.ImportDeclaration[] =>
  getImportDeclarations(program, moduleName).filter(
    (declaration) => declaration.importKind !== 'type',
  );

/** The local name of the file's value namespace import of `moduleName`, if any. */
const namespaceImportOf = (
  program: TSESTree.Program,
  moduleName: string,
): string | undefined =>
  valueImportsOf(program, moduleName)
    .flatMap((declaration) => declaration.specifiers)
    .find(
      (specifier) => specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier,
    )?.local.name;

/** The identifiers that refer to what `specifier` binds. */
const referencesOf = (
  sourceCode: TSESLint.SourceCode,
  specifier: TSESTree.ImportClause,
): readonly (TSESTree.Identifier | TSESTree.JSXIdentifier)[] =>
  sourceCode
    .getDeclaredVariables(specifier)
    .flatMap((variable) => variable.references)
    .map((reference) => reference.identifier);

/** The member access on `identifier`, read through its type wrappers. */
const memberAccessOf = (
  identifier: TSESTree.Identifier | TSESTree.JSXIdentifier,
): TSESTree.MemberExpression | undefined => {
  const object: TSESTree.Node = asNode(outermostTypeWrapper(identifier));

  const parent = object.parent;

  return parent?.type === AST_NODE_TYPES.MemberExpression &&
    parent.object === object
    ? parent
    : undefined;
};

/**
 * Whether `identifier` is there for one member of what it names, or for a type
 * (`typeof Arr`), rather than for the whole as a value, which `Arr[name]` needs
 * too.
 */
const readsMember = (
  identifier: TSESTree.Identifier | TSESTree.JSXIdentifier,
): boolean => {
  const member = memberAccessOf(identifier);

  return member !== undefined
    ? staticPropertyName(member) !== undefined
    : identifier.parent.type === AST_NODE_TYPES.TSQualifiedName ||
        identifier.parent.type === AST_NODE_TYPES.TSTypeQuery;
};

/**
 * The range to remove to drop `specifier` from its braces, with the comma that
 * separates it from another; `undefined` when a comment touches it.
 */
const removedRange = (
  sourceCode: TSESLint.SourceCode,
  specifier: TSESTree.ImportSpecifier,
): TSESTree.Range | undefined => {
  const before = sourceCode.getTokenBefore(specifier);

  const after = sourceCode.getTokenAfter(specifier);

  const next =
    after?.value === ',' ? sourceCode.getTokenAfter(after) : undefined;

  if (
    before === null ||
    after === null ||
    next === null ||
    sourceCode.commentsExistBetween(before, next ?? after)
  ) {
    return undefined;
  }

  return next !== undefined
    ? [specifier.range[0], next.range[0]]
    : // Otherwise the braces' only name, after a default import:
      // `import D, { Arr }`.
      before.value === ','
      ? [before.range[0], specifier.range[1]]
      : specifier.range;
};

/**
 * Writes `statement` in place of `declaration` when `specifier` is all it
 * imports, else takes `specifier` out of it and writes `statement` on the line
 * after. `undefined` where a comment would be dropped, or parted from the name
 * or the line it is on.
 */
const replaceSpecifier = (
  sourceCode: TSESLint.SourceCode,
  declaration: TSESTree.ImportDeclaration,
  specifier: TSESTree.ImportSpecifier,
  statement: string,
): TSESLint.ReportFixFunction | undefined => {
  if (declaration.specifiers.length === 1) {
    return sourceCode.getCommentsInside(declaration).length > 0
      ? undefined
      : (fixer) => fixer.replaceText(declaration, statement);
  }

  const range = removedRange(sourceCode, specifier);

  return range === undefined ||
    sourceCode
      .getCommentsAfter(declaration)
      .some((comment) => comment.loc.start.line === declaration.loc.end.line)
    ? undefined
    : (fixer) => [
        fixer.removeRange(range),
        fixer.insertTextAfter(declaration, `\n${statement}`),
      ];
};

/**
 * The exports `declaration`, not an `import type`, takes from the module as
 * values: by name, or read through its namespace.
 */
const usesOf = (
  sourceCode: TSESLint.SourceCode,
  declaration: TSESTree.ImportDeclaration,
): readonly Use[] =>
  declaration.specifiers.flatMap((specifier): readonly Use[] => {
    if (specifier.type === AST_NODE_TYPES.ImportSpecifier) {
      // One without `type` that only types read counts as well: under
      // `verbatimModuleSyntax` it stays in the output, and marking it `type` is
      // `consistent-type-imports`' to ask for.
      return specifier.importKind === 'type'
        ? []
        : [
            {
              node: specifier,
              exportName: importedNameOf(specifier),
              localName: specifier.local.name,
              fixTo: (statement) =>
                referencesOf(sourceCode, specifier).every(readsMember)
                  ? replaceSpecifier(
                      sourceCode,
                      declaration,
                      specifier,
                      statement,
                    )
                  : undefined,
            },
          ];
    }

    return specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier
      ? referencesOf(sourceCode, specifier).flatMap((identifier) => {
          const member = memberAccessOf(identifier);

          const exportName =
            member === undefined ? undefined : staticPropertyName(member);

          return member === undefined || exportName === undefined
            ? []
            : [
                {
                  node: member,
                  exportName,
                  localName: exportName,
                  fixTo: () => undefined,
                },
              ];
        })
      : [];
  });
