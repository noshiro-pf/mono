import {
  AST_NODE_TYPES,
  type TSESLint,
  type TSESTree,
} from '@typescript-eslint/utils';
import type { DeepReadonly } from 'ts-type-forge';
import { hasForeignBinding } from './bindings.mjs';
import { isTypeWrapper, skipTypeWrappers } from './type-wrappers.mjs';

/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

/**
 * Every `import … from '<moduleName>'` declaration in the file, not only the
 * first: `import type { A } from 'm'` and `import { b } from 'm'` are two
 * declarations, and a name imported by either is in scope.
 */
export const getImportDeclarations = (
  program: TSESTree.Program,
  moduleName: string,
): readonly TSESTree.ImportDeclaration[] =>
  program.body.filter(
    (node): node is TSESTree.ImportDeclaration =>
      node.type === AST_NODE_TYPES.ImportDeclaration &&
      node.source.value === moduleName,
  );

/**
 * Whether the file imports a value from `moduleName`: not by `import type`, by
 * `type` specifiers alone, or with no specifier at all.
 */
export const importsValueFrom = (
  program: TSESTree.Program,
  moduleName: string,
): boolean => getImportDeclarations(program, moduleName).some(bindsValue);

/**
 * The exported names `declarations` import by name, whatever they are bound to
 * locally: `import { a, b as c }` gives `a` and `b`.
 */
export const getNamedImports = (
  declarations: DeepReadonly<TSESTree.ImportDeclaration[]>,
): readonly string[] =>
  declarations.flatMap((declaration) =>
    declaration.specifiers.flatMap((specifier) =>
      specifier.type === AST_NODE_TYPES.ImportSpecifier
        ? [importedNameOf(specifier)]
        : [],
    ),
  );

/**
 * The local name `declarations` bind the export `importedName` to, or
 * `undefined` when they do not import it: `'y'` for `import { x as y }`. A fix
 * writes this rather than the exported name, which may not be in scope.
 */
export const getImportedLocalName = (
  declarations: DeepReadonly<TSESTree.ImportDeclaration[]>,
  importedName: string,
): string | undefined =>
  declarations
    .flatMap((declaration) => declaration.specifiers)
    .find(
      (specifier) =>
        specifier.type === AST_NODE_TYPES.ImportSpecifier &&
        importedNameOf(specifier) === importedName,
    )?.local.name;

/** What {@link buildCalleeResolver}'s resolver says a callee calls. */
export type ResolvedCallee = Readonly<{
  /** The exported name, whatever the callee calls it locally. */
  canonicalName: string;

  /**
   * The identifier to rewrite to change what is called: the callee itself for a
   * named import, the property for a namespace import.
   */
  propertyNode: TSESTree.Identifier;

  /** Whether the call goes through a namespace import (`m.f(...)`). */
  isNamespace: boolean;

  /**
   * The identifier whose binding decides what is called: the callee itself for
   * a named or default import, the namespace object for a namespace
   * import — inside the type wrappers either is read through. Whether
   * something nearer shadows it is {@link isShadowedCallee}'s to say.
   */
  bindingNode: TSESTree.Identifier;
}>;

/**
 * Builds a function that says which export of the module `declarations`
 * import a callee calls, or `undefined` when it calls none of them. It knows
 * named imports, aliased ones (`import { f as g }` → `g(...)` calls `f`),
 * default imports (`import d` → `d(...)` calls `default`) and namespace
 * imports (`import * as m` → `m.f(...)`), and reads both the callee
 * and a namespace object through their type wrappers:
 * `(f as (u: unknown) => boolean)(x)` and `(m as typeof m).f(x)` still call
 * `f`.
 */
export const buildCalleeResolver = (
  declarations: DeepReadonly<TSESTree.ImportDeclaration[]>,
): ((callee: TSESTree.Expression) => ResolvedCallee | undefined) => {
  const specifiers = declarations.flatMap(
    (declaration) => declaration.specifiers,
  );

  const namespaceNames: ReadonlySet<string> = new Set(
    specifiers.flatMap((specifier) =>
      specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier
        ? [specifier.local.name]
        : [],
    ),
  );

  const localToCanonical: ReadonlyMap<string, string> = new Map(
    specifiers.flatMap((specifier) =>
      specifier.type === AST_NODE_TYPES.ImportSpecifier
        ? [[specifier.local.name, importedNameOf(specifier)] as const]
        : specifier.type === AST_NODE_TYPES.ImportDefaultSpecifier
          ? [[specifier.local.name, 'default'] as const]
          : [],
    ),
  );

  const resolve = (callee: TSESTree.Expression): ResolvedCallee | undefined => {
    if (isTypeWrapper(callee)) {
      return resolve(callee.expression);
    }

    if (callee.type === AST_NODE_TYPES.Identifier) {
      const canonicalName = localToCanonical.get(callee.name);

      return canonicalName === undefined
        ? undefined
        : {
            canonicalName,
            propertyNode: callee,
            isNamespace: false,
            bindingNode: callee,
          };
    }

    if (
      callee.type !== AST_NODE_TYPES.MemberExpression ||
      callee.computed ||
      callee.property.type !== AST_NODE_TYPES.Identifier
    ) {
      return undefined;
    }

    const object = skipTypeWrappers(callee.object);

    return object.type === AST_NODE_TYPES.Identifier &&
      namespaceNames.has(object.name)
      ? {
          canonicalName: callee.property.name,
          propertyNode: callee.property,
          isNamespace: true,
          bindingNode: object,
        }
      : undefined;
  };

  return resolve;
};

/**
 * Whether what `resolved` names is shadowed where it is read: its
 * {@link ResolvedCallee.bindingNode} resolves to something other than an import
 * from `moduleNames` — a parameter, a local, an import from another module
 * ({@link hasForeignBinding}). `buildCalleeResolver` matches the callee's
 * spelling against the file's imports, so a rule calls this before it acts on
 * the export it resolved.
 */
export const isShadowedCallee = (
  sourceCode: TSESLint.SourceCode,
  resolved: ResolvedCallee,
  moduleNames: string | readonly string[],
): boolean =>
  hasForeignBinding(
    sourceCode,
    resolved.bindingNode,
    resolved.bindingNode.name,
    moduleNames,
  );

/**
 * A fix that inserts `import { <specifiers> } from '<moduleName>';` at the top
 * of the file, after its directive prologue (`'use client';` stays a
 * directive), or no fix when `specifiers` is empty. Each specifier is written
 * as given, so `type T` imports a type.
 *
 * Use it only when the file does not import from `moduleName` by name;
 * {@link bindValueImports} adds to an existing declaration instead, which keeps
 * `import-x/no-duplicates` satisfied, and falls back to this. An import sorter
 * orders the declaration afterwards. Put every name one report needs into a
 * single call: ESLint merges the fixes of one report into one edit, and two
 * fixes inserting at the same place conflict, so that one of them is dropped.
 */
export const buildNamedImportFix = (
  fixer: TSESLint.RuleFixer,
  program: TSESTree.Program,
  moduleName: string,
  specifiers: readonly string[],
): readonly TSESLint.RuleFix[] => {
  if (specifiers.length === 0) {
    return [] as const;
  }

  const declaration =
    `import { ${specifiers.join(', ')} } from '${moduleName}';` as const;

  const lastDirective = program.body
    .filter(
      (statement): statement is TSESTree.ExpressionStatement =>
        statement.type === AST_NODE_TYPES.ExpressionStatement &&
        statement.directive !== undefined,
    )
    .at(-1);

  if (lastDirective === undefined) {
    return [fixer.insertTextBefore(program, `${declaration}\n`)] as const;
  }

  return [
    fixer.insertTextAfter(
      lineEndOf(program, lastDirective),
      `\n${declaration}`,
    ),
  ] as const;
};

/**
 * The local names `moduleName`'s exports `exportNames` are bound to as values
 * once `edits` are made, in the same order, or `undefined` when one of them
 * cannot be bound.
 *
 * - Imported as a value: that local name, and no edit.
 * - Imported by `import { type x }`: the edit drops `type`, keeping a comment
 *   after it.
 * - Not imported: the edit adds it to the braces of the first import from the
 *   module that has a value specifier, or else of the first other one with
 *   braces that is not `import type`, empty braces included (`import {}`,
 *   `import D, {}`).
 *   Adding it there rather than in a new declaration keeps
 *   `import-x/no-duplicates` satisfied. Failing that, it goes into new braces
 *   after a lone default import (`import D, { x }`), and when the module has
 *   neither, a new declaration goes after the directive prologue
 *   ({@link buildNamedImportFix}).
 * - Refused when an import already binds the name to something else
 *   (`import type { x }`, `import { y as x }`, `import { x } from 'other'`),
 *   where adding it would be a duplicate binding.
 *
 * ESLint's default parser leaves `importKind` out, which counts as a value
 * import. Every name a fix writes is bound by that fix's own edits rather than
 * left to another report's: an editor applies one fix at a time, and a fix that
 * loses a conflict with another in the same pass is dropped. Fixes that all add
 * a name overlap, so `--fix` applies one per pass, and the rest in the next, by
 * when the file imports it. Whether something other than an import binds the
 * name where it is written is the caller's to check
 * ({@link hasForeignBinding}).
 *
 * `equivalentModules` name the modules that export some of `moduleName`'s
 * exports as the same declarations ({@link EquivalentModule}). An import of one
 * of those from such a module counts as an import from `moduleName`: its local
 * name is written, and a name still to add goes into its braces when the file
 * imports nothing from `moduleName` itself and the module exports every name to
 * add.
 *
 * `namespaceSubpaths` name the exports of `moduleName` that are also the
 * namespace of a module of their own ({@link NamespaceSubpath}): such an export
 * is written by the local name of a namespace import of that module, and one
 * still to add is added as one (`import * as Arr from 'ts-data-forge/array'`)
 * when the file imports a value from any subpath of `moduleName` already.
 */
export const bindValueImports = (
  sourceCode: TSESLint.SourceCode,
  moduleName: string,
  exportNames: readonly string[],
  equivalentModules: readonly EquivalentModule[] = [],
  namespaceSubpaths: readonly NamespaceSubpath[] = [],
): ValueImportBinding | undefined =>
  bindNames(
    sourceCode,
    moduleName,
    exportNames,
    undefined,
    equivalentModules,
    namespaceSubpaths,
    true,
  );

/**
 * {@link bindValueImports} for the code at a node, which writes an export
 * through a namespace import of the module (`ns.f` after
 * `import * as ns from '<moduleName>'`) rather than importing it by name beside
 * the namespace. Gives, for a node, what a fix there writes, or `undefined`
 * when no fix can: an import binds a name to something else, or something other
 * than an import from the module takes a name the fix writes where the node is
 * ({@link hasForeignBinding}).
 *
 * - An export imported as a value is written by its local name, as
 *   {@link bindValueImports} writes it.
 * - Any other, one imported only by `import { type x }` included, goes through
 *   the first namespace import that is not `import type * as`, with no edit.
 * - Where a local binding shadows the namespace's name, every export is bound
 *   as {@link bindValueImports} binds it instead.
 * - A namespace import of one of `equivalentModules` serves as well, after
 *   `moduleName`'s own, when that module exports every one of `exportNames`.
 * - An export of `namespaceSubpaths` is written by the local name of the
 *   namespace import of its own module, as {@link bindValueImports} writes it. In
 *   a file that imports a value from any subpath of `moduleName` it is added from
 *   its own rather than written `ns.x`, unless its name is taken or an import
 *   from `moduleName` brings it in as a type.
 *
 * Each choice is worked out once, however many nodes ask.
 */
export const bindValueImportsAt = (
  sourceCode: TSESLint.SourceCode,
  moduleName: string,
  exportNames: readonly string[],
  equivalentModules: readonly EquivalentModule[] = [],
  namespaceSubpaths: readonly NamespaceSubpath[] = [],
): ((node: TSESTree.Node) => ValueImportBinding | undefined) => {
  const namespaceModules = [
    moduleName,
    ...equivalentModules
      .filter((equivalent) => exportsAll(equivalent, exportNames))
      .map((equivalent) => equivalent.moduleName),
  ] as const;

  const viaNamespaces = namespaceModules.flatMap((namespaceModule) => {
    const namespaceName = getImportDeclarations(sourceCode.ast, namespaceModule)
      .filter((declaration) => !isTypeOnlyDeclaration(declaration))
      .flatMap((declaration) => declaration.specifiers)
      .find(
        (specifier) =>
          specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier,
      )?.local.name;

    return namespaceName === undefined
      ? []
      : // First with the subpath's namespace, or what a file that imports a subpath
        // adds from one, then, where that name is taken, through the module's.
        ([true, false] as const).map((mayTakeSubpath) =>
          bindNames(
            sourceCode,
            moduleName,
            exportNames,
            namespaceName,
            equivalentModules,
            namespaceSubpaths,
            mayTakeSubpath,
          ),
        );
  });

  const byName = bindNames(
    sourceCode,
    moduleName,
    exportNames,
    undefined,
    equivalentModules,
    namespaceSubpaths,
    true,
  );

  const importedFrom = [
    moduleName,
    ...equivalentModules.map((equivalent) => equivalent.moduleName),
    ...namespaceSubpaths.map((subpath) => subpath.moduleName),
  ] as const;

  const holdsAt = (
    binding: BoundNames | undefined,
    node: TSESTree.Node,
  ): binding is BoundNames =>
    binding?.boundNames.every(
      (name) => !hasForeignBinding(sourceCode, node, name, importedFrom),
    ) ?? false;

  return (node) =>
    viaNamespaces.find((binding) => holdsAt(binding, node)) ??
    (holdsAt(byName, node) ? byName : undefined);
};

/**
 * The edits that import `moduleName`'s types `names` the file does not import
 * yet: added to an existing `import type { … }` from the module (`, X`), else
 * as `type X` to another import from it, chosen as {@link bindValueImports}
 * chooses one, and only failing those as a new
 * `import { type X } from '<module>'` after the directive prologue. Adding to
 * an existing declaration keeps `import-x/no-duplicates` satisfied. Whether the
 * file binds a name to something else is the caller's to check.
 */
export const addTypeImports = (
  fixer: TSESLint.RuleFixer,
  sourceCode: TSESLint.SourceCode,
  moduleName: string,
  names: readonly string[],
): readonly TSESLint.RuleFix[] => {
  if (names.length === 0) {
    return [];
  }

  const declarations = getImportDeclarations(sourceCode.ast, moduleName);

  const typeOnlyFix = firstFix(
    declarations.filter(isTypeOnlyDeclaration),
    (declaration) => addToImportBraces(fixer, sourceCode, declaration, names),
  );

  return typeOnlyFix !== undefined
    ? [typeOnlyFix]
    : addToFirstHost(
        fixer,
        sourceCode,
        moduleName,
        hostsFor(declarations),
        names.map((name) => `type ${name}`),
      );
};

/**
 * Adds `specifiers` to the `{ … }` of `declaration`: after its last named
 * specifier, or inside empty braces (`import d, {} from …`). `undefined` when
 * the declaration has no braces (a default or namespace import alone) or there
 * is nothing to add. The braces of import attributes (`with { … }`) are not
 * taken for them.
 */
export const addToImportBraces = (
  fixer: TSESLint.RuleFixer,
  sourceCode: TSESLint.SourceCode,
  declaration: TSESTree.ImportDeclaration,
  specifiers: readonly string[],
): TSESLint.RuleFix | undefined => {
  if (specifiers.length === 0) {
    return undefined;
  }

  const lastNamed = declaration.specifiers
    .filter(
      (specifier): specifier is TSESTree.ImportSpecifier =>
        specifier.type === AST_NODE_TYPES.ImportSpecifier,
    )
    .at(-1);

  if (lastNamed !== undefined) {
    return fixer.insertTextAfter(lastNamed, `, ${specifiers.join(', ')}`);
  }

  const openingBrace = sourceCode.getFirstToken(declaration, {
    filter: (token) =>
      token.value === '{' && token.range[1] <= declaration.source.range[0],
  });

  return openingBrace === null
    ? undefined
    : fixer.insertTextAfter(openingBrace, ` ${specifiers.join(', ')} `);
};

/**
 * The range a fix removes to drop the inline `type` of `specifier`
 * (`import { type A }`, `export { type A }`): from `type` up to whatever
 * follows it, a comment included, so that the comment stays. `undefined` when
 * the specifier has no inline `type`.
 */
export const inlineTypeQualifierRange = (
  sourceCode: TSESLint.SourceCode,
  specifier: TSESTree.ExportSpecifier | TSESTree.ImportSpecifier,
): TSESTree.Range | undefined => {
  if (
    (specifier.type === AST_NODE_TYPES.ImportSpecifier
      ? specifier.importKind
      : specifier.exportKind) !== 'type'
  ) {
    return undefined;
  }

  // An inline-`type` specifier starts with its qualifier.
  const qualifier = sourceCode.getFirstToken(specifier);

  if (qualifier === null) {
    return undefined;
  }

  const next = sourceCode.getTokenAfter(qualifier, { includeComments: true });

  return next === null ? undefined : [qualifier.range[0], next.range[0]];
};

/** The exported name `specifier` imports: `x` for `import { x as y }`. */
export const importedNameOf = (
  specifier: DeepReadonly<TSESTree.ImportSpecifier>,
): string =>
  specifier.imported.type === AST_NODE_TYPES.Identifier
    ? specifier.imported.name
    : specifier.imported.value;

/**
 * A module that exports some of another module's exports as the same
 * declarations, under the same names — a re-export, as ts-data-forge exports
 * ts-std-forge's `isRecord` — so that a file importing one of `exportNames` from
 * it already has what a fix would import from the other.
 */
export type EquivalentModule = Readonly<{
  moduleName: string;

  /** The exports it shares with the other module. */
  exportNames: readonly string[];
}>;

/**
 * An export of a module that is also the namespace of a module of its own —
 * ts-data-forge's `Arr`, which `ts-data-forge/array` is as a whole — so that
 * `import * as Arr from 'ts-data-forge/array'` binds what `import { Arr } from
 * 'ts-data-forge'` does.
 */
export type NamespaceSubpath = Readonly<{
  /** The export of the module (`'Arr'`). */
  exportName: string;

  /** The module that is that export as a namespace (`'ts-data-forge/array'`). */
  moduleName: string;
}>;

/** Whether `equivalent` exports every one of `names`. */
const exportsAll = (
  equivalent: EquivalentModule,
  names: readonly string[],
): boolean => names.every((name) => equivalent.exportNames.includes(name));

/** The first fix `toFix` gives for `declarations`, trying them in order. */
const firstFix = (
  declarations: readonly TSESTree.ImportDeclaration[],
  toFix: (
    declaration: TSESTree.ImportDeclaration,
  ) => TSESLint.RuleFix | undefined,
): TSESLint.RuleFix | undefined => {
  for (const declaration of declarations) {
    const fix = toFix(declaration);

    if (fix !== undefined) {
      return fix;
    }
  }

  return undefined;
};

/**
 * Adds `specifiers` to the braces of the first of `hosts` that has them, else
 * puts braces after a lone default import among them (`import D, { x }`): a
 * second declaration beside it would be a duplicate. Failing both, a new
 * declaration importing them from `moduleName`.
 */
const addToFirstHost = (
  fixer: TSESLint.RuleFixer,
  sourceCode: TSESLint.SourceCode,
  moduleName: string,
  hosts: readonly TSESTree.ImportDeclaration[],
  specifiers: readonly string[],
): readonly TSESLint.RuleFix[] => {
  const intoBraces = firstFix(hosts, (declaration) =>
    addToImportBraces(fixer, sourceCode, declaration, specifiers),
  );

  if (intoBraces !== undefined) {
    return [intoBraces];
  }

  const defaultHost = hosts.find(
    (declaration) =>
      declaration.specifiers.length === 1 &&
      declaration.specifiers[0]?.type === AST_NODE_TYPES.ImportDefaultSpecifier,
  )?.specifiers[0];

  return defaultHost !== undefined
    ? [fixer.insertTextAfter(defaultHost, `, { ${specifiers.join(', ')} }`)]
    : buildNamedImportFix(fixer, sourceCode.ast, moduleName, specifiers);
};

/** `import type …`. */
const isTypeOnlyDeclaration = (
  declaration: TSESTree.ImportDeclaration,
): boolean => declaration.importKind === 'type';

/** Whether `declaration` binds a name that is not a type. */
const bindsValue = (declaration: TSESTree.ImportDeclaration): boolean =>
  !isTypeOnlyDeclaration(declaration) &&
  declaration.specifiers.some(
    (specifier) =>
      specifier.type !== AST_NODE_TYPES.ImportSpecifier ||
      specifier.importKind !== 'type',
  );

/** The declaration is not `import type`. */
const isNotTypeOnly = ({ declaration }: NamedSpecifier): boolean =>
  !isTypeOnlyDeclaration(declaration);

/** Neither `specifier` nor its declaration says `type`. */
const isValueImport = ({ declaration, specifier }: NamedSpecifier): boolean =>
  isNotTypeOnly({ declaration, specifier }) && specifier.importKind !== 'type';

/**
 * The declarations a name can be added to, in the order to try them: those that
 * are not `import type`, the ones with a value specifier first, since one
 * holding only `type` specifiers is erased (and flagged by
 * `no-import-type-side-effects`) unless a value joins it.
 */
const hostsFor = (
  declarations: readonly TSESTree.ImportDeclaration[],
): readonly TSESTree.ImportDeclaration[] => {
  const notTypeOnly = declarations.filter(
    (declaration) => !isTypeOnlyDeclaration(declaration),
  );

  const hasValueSpecifier = (
    declaration: TSESTree.ImportDeclaration,
  ): boolean =>
    declaration.specifiers.some(
      (specifier) =>
        specifier.type === AST_NODE_TYPES.ImportSpecifier &&
        isValueImport({ declaration, specifier }),
    );

  return [
    ...notTypeOnly.filter(hasValueSpecifier),
    ...notTypeOnly.filter((declaration) => !hasValueSpecifier(declaration)),
  ];
};

const bindingOf = (
  sourceCode: TSESLint.SourceCode,
  allImports: readonly TSESTree.ImportDeclaration[],
  named: readonly NamedSpecifier[],
  exportName: string,
  namespaceName: string | undefined,
  subpathNamespaceName: string | undefined,
):
  | Readonly<{
      localName: string;
      boundName: string;
      isAdded: boolean;
      edits: (fixer: TSESLint.RuleFixer) => readonly TSESLint.RuleFix[];
    }>
  | undefined => {
  const matching = named.filter(
    ({ specifier }) => importedNameOf(specifier) === exportName,
  );

  const value = matching.find(isValueImport);

  if (value !== undefined) {
    return {
      localName: value.specifier.local.name,
      boundName: value.specifier.local.name,
      isAdded: false,
      edits: () => [],
    };
  }

  // `import * as Arr from 'ts-data-forge/array'` is `Arr` itself.
  if (subpathNamespaceName !== undefined) {
    return {
      localName: subpathNamespaceName,
      boundName: subpathNamespaceName,
      isAdded: false,
      edits: () => [],
    };
  }

  if (namespaceName !== undefined) {
    return {
      localName: `${namespaceName}.${exportName}`,
      boundName: namespaceName,
      isAdded: false,
      edits: () => [],
    };
  }

  const inlineType = matching.find(isNotTypeOnly)?.specifier;

  if (inlineType !== undefined) {
    const qualifierRange = inlineTypeQualifierRange(sourceCode, inlineType);

    return qualifierRange === undefined
      ? undefined
      : {
          localName: inlineType.local.name,
          boundName: inlineType.local.name,
          isAdded: false,
          edits: (fixer) => [fixer.removeRange(qualifierRange)],
        };
  }

  const isTaken = allImports.some((declaration) =>
    declaration.specifiers.some(
      (specifier) => specifier.local.name === exportName,
    ),
  );

  return isTaken
    ? undefined
    : {
        localName: exportName,
        boundName: exportName,
        isAdded: true,
        edits: () => [],
      };
};

/**
 * The module whose import `toAdd` joins: `moduleName` when the file imports
 * from it, else the first of `equivalentModules` the file imports from that
 * exports all of `toAdd`, else `moduleName`, in a new declaration.
 */
const hostModuleFor = (
  program: TSESTree.Program,
  moduleName: string,
  declarations: readonly TSESTree.ImportDeclaration[],
  equivalentModules: readonly EquivalentModule[],
  toAdd: readonly string[],
): Readonly<{
  moduleName: string;
  hosts: readonly TSESTree.ImportDeclaration[];
}> => {
  const own = { moduleName, hosts: hostsFor(declarations) } as const;

  if (own.hosts.length > 0) {
    return own;
  }

  return (
    equivalentModules
      .filter((equivalent) => exportsAll(equivalent, toAdd))
      .map((equivalent) => ({
        moduleName: equivalent.moduleName,
        hosts: hostsFor(getImportDeclarations(program, equivalent.moduleName)),
      }))
      .find(({ hosts }) => hosts.length > 0) ?? own
  );
};

/** The named specifiers of `declarations` whose export `isShared` accepts. */
const namedIn = (
  declarations: readonly TSESTree.ImportDeclaration[],
  isShared: (exportName: string) => boolean,
): readonly NamedSpecifier[] =>
  declarations.flatMap((declaration) =>
    declaration.specifiers.flatMap((specifier) =>
      specifier.type === AST_NODE_TYPES.ImportSpecifier &&
      isShared(importedNameOf(specifier))
        ? [{ declaration, specifier }]
        : [],
    ),
  );

/**
 * The local name of the first namespace import of `moduleName` that is not
 * `import type * as`, if any.
 */
const namespaceImportOf = (
  program: TSESTree.Program,
  moduleName: string,
): string | undefined =>
  getImportDeclarations(program, moduleName)
    .filter((declaration) => !isTypeOnlyDeclaration(declaration))
    .flatMap((declaration) => declaration.specifiers)
    .find(
      (specifier) => specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier,
    )?.local.name;

/**
 * What a statement to go on the line after `node` is inserted after: the last
 * comment that follows `node` on its line before any code does, or `node`. A
 * comment such as `// eslint-disable-line` is about that line.
 */
const lineEndOf = (
  program: TSESTree.Program,
  node: TSESTree.Node,
): TSESTree.Comment | TSESTree.Node => {
  const nextToken = (program.tokens ?? []).find(
    (token) => token.range[0] >= node.range[1],
  );

  return (
    (program.comments ?? [])
      .filter(
        (comment) =>
          comment.range[0] >= node.range[1] &&
          comment.loc.start.line === node.loc.end.line &&
          (nextToken === undefined || comment.range[0] < nextToken.range[0]),
      )
      .at(-1) ?? node
  );
};

/**
 * The edit that adds `import * as X from '<subpath>'` for each of `subpaths`,
 * after the file's last import: the file has one, the subpath import that chose
 * this form, and a new declaration there cannot meet one
 * {@link buildNamedImportFix} puts at the top.
 */
const addNamespaceImports = (
  fixer: TSESLint.RuleFixer,
  program: TSESTree.Program,
  allImports: readonly TSESTree.ImportDeclaration[],
  subpaths: readonly NamespaceSubpath[],
): readonly TSESLint.RuleFix[] => {
  const last = allImports.at(-1);

  return last === undefined || subpaths.length === 0
    ? []
    : [
        fixer.insertTextAfter(
          lineEndOf(program, last),
          subpaths
            .map(
              ({ exportName, moduleName }) =>
                `\nimport * as ${exportName} from '${moduleName}';`,
            )
            .join(''),
        ),
      ];
};

/**
 * {@link bindValueImports}, writing an export no value import binds through the
 * namespace import `namespaceName` when there is one. `boundNames` are the
 * names the written text starts with, which something at the node must not
 * shadow. `mayTakeSubpath` lets an export be taken from its subpath though
 * `namespaceName` is there.
 */
const bindNames = (
  sourceCode: TSESLint.SourceCode,
  moduleName: string,
  exportNames: readonly string[],
  namespaceName: string | undefined,
  equivalentModules: readonly EquivalentModule[],
  namespaceSubpaths: readonly NamespaceSubpath[],
  mayTakeSubpath: boolean,
): BoundNames | undefined => {
  const program = sourceCode.ast;

  const subpathOf = (exportName: string): NamespaceSubpath | undefined =>
    namespaceSubpaths.find((subpath) => subpath.exportName === exportName);

  const allImports = program.body.filter(
    (node): node is TSESTree.ImportDeclaration =>
      node.type === AST_NODE_TYPES.ImportDeclaration,
  );

  const declarations = getImportDeclarations(program, moduleName);

  // `moduleName`'s own imports first, so that they are the ones written.
  const named = [
    ...namedIn(declarations, () => true),
    ...equivalentModules.flatMap((equivalent) =>
      namedIn(
        getImportDeclarations(program, equivalent.moduleName),
        (exportName) => equivalent.exportNames.includes(exportName),
      ),
    ),
  ] as const;

  // A file that imports a value from a subpath of the module already (`import *
  // as Num from 'ts-data-forge/number'`) takes what a fix adds the same way,
  // where the export has a subpath of its own.
  const importsSubpath = allImports.some(
    (declaration) =>
      bindsValue(declaration) &&
      (declaration.source.value.startsWith(`${moduleName}/`) ||
        namespaceSubpaths.some(
          (subpath) => subpath.moduleName === declaration.source.value,
        )),
  );

  // `ns.Arr` is the whole of `Arr`, which such a file avoids: there the export is
  // added from its subpath, unless an import from the module brings it in as a
  // type.
  const avoidsNamespace = (exportName: string): boolean =>
    mayTakeSubpath &&
    importsSubpath &&
    subpathOf(exportName) !== undefined &&
    named.every(({ specifier }) => importedNameOf(specifier) !== exportName);

  const bindings = exportNames.map((exportName) => {
    const subpath = subpathOf(exportName);

    return bindingOf(
      sourceCode,
      allImports,
      named,
      exportName,
      avoidsNamespace(exportName) ? undefined : namespaceName,
      subpath === undefined || !mayTakeSubpath
        ? undefined
        : namespaceImportOf(program, subpath.moduleName),
    );
  });

  if (bindings.includes(undefined)) {
    return undefined;
  }

  const defined = bindings.filter((b) => b !== undefined);

  const viaSubpath = (localName: string): NamespaceSubpath | undefined =>
    importsSubpath ? subpathOf(localName) : undefined;

  const toAdd = defined.flatMap((b) =>
    b.isAdded && viaSubpath(b.localName) === undefined ? [b.localName] : [],
  );

  const subpathsToAdd = defined.flatMap((b) => {
    const subpath = b.isAdded ? viaSubpath(b.localName) : undefined;

    return subpath === undefined ? [] : [subpath];
  });

  const host = hostModuleFor(
    program,
    moduleName,
    declarations,
    equivalentModules,
    toAdd,
  );

  return {
    localNames: defined.map((b) => b.localName),
    boundNames: defined.map((b) => b.boundName),
    edits: (fixer) => [
      ...defined.flatMap((b) => b.edits(fixer)),
      ...(toAdd.length === 0
        ? []
        : addToFirstHost(
            fixer,
            sourceCode,
            host.moduleName,
            host.hosts,
            toAdd,
          )),
      ...addNamespaceImports(fixer, program, allImports, subpathsToAdd),
    ],
  };
};

/** What {@link bindValueImports} and {@link bindValueImportsAt} give. */
export type ValueImportBinding = Readonly<{
  /**
   * What to write for each export, in the order of the export names asked for:
   * a local name, or `ns.x` through a namespace import.
   */
  localNames: readonly string[];

  /** The edits that bring every one of them into scope. */
  edits: (fixer: TSESLint.RuleFixer) => readonly TSESLint.RuleFix[];
}>;

/** What {@link bindNames} gives. */
type BoundNames = ValueImportBinding &
  Readonly<{
    /** The name each of `localNames` starts with. */
    boundNames: readonly string[];
  }>;

type NamedSpecifier = Readonly<{
  declaration: TSESTree.ImportDeclaration;
  specifier: TSESTree.ImportSpecifier;
}>;
