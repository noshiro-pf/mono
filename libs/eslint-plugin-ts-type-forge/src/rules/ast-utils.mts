import {
  AST_NODE_TYPES,
  TSESLint,
  type TSESTree,
} from '@typescript-eslint/utils';
import { Arr, hasKey, isNonNullObject, isRecord } from 'ts-data-forge';

/* eslint-disable @typescript-eslint/prefer-readonly-parameter-types */

export type UniformTupleShape = Readonly<{
  /** The node an autofix must replace: the tuple, or the `readonly` operator. */
  node: TSESTree.Node;
  isReadonly: boolean;
  /** Source text of the (single, shared) element type. */
  elementText: string;
  /** Number of leading fixed-position elements. */
  fixedCount: number;
  /** Whether a trailing `...V[]` rest element is present. */
  hasRest: boolean;
}>;

/**
 * Recognizes a tuple whose every position has the *same* element type — the
 * hand-rolled spelling of ts-type-forge's length-constrained tuple family:
 *
 * | shape                | meaning                    |
 * | :------------------- | :------------------------- |
 * | `[V, ..., V]`        | `FixedLengthTuple<N, V>`   |
 * | `[V, ..., V, ...V[]]`| `MinLengthTuple<N, V>`     |
 *
 * Returns `undefined` for anything else. Deliberately narrow:
 *
 * - Element types are compared by normalized source text, so heterogeneous
 *   tuples are never matched.
 * - Optional (`[V?]`) and labelled (`[head: V]`) members are skipped, since
 *   rewriting them would drop information.
 * - A tuple that is only a rest element (`[...V[]]`) is not a length
 *   constraint at all.
 * - A tuple inside the `extends` clause of a conditional type is a match
 *   pattern, not a type (see {@link isInConditionalTypeExtendsClause}).
 */
export const analyzeUniformTuple = (
  tuple: TSESTree.TSTupleType,
  sourceCode: TSESLint.SourceCode,
): UniformTupleShape | undefined => {
  if (isInConditionalTypeExtendsClause(tuple)) {
    return undefined;
  }

  const { parent } = tuple;

  const isReadonly =
    parent.type === AST_NODE_TYPES.TSTypeOperator &&
    parent.operator === 'readonly';

  const elements = tuple.elementTypes;

  const last = elements.at(-1);

  const hasRest = last?.type === AST_NODE_TYPES.TSRestType;

  const leading = hasRest ? Arr.butLast(elements) : elements;

  if (
    Arr.isEmpty(leading) ||
    leading.some(
      (element) =>
        element.type === AST_NODE_TYPES.TSRestType ||
        element.type === AST_NODE_TYPES.TSOptionalType ||
        element.type === AST_NODE_TYPES.TSNamedTupleMember,
    )
  ) {
    return undefined;
  }

  const restElementType =
    last !== undefined && hasRest
      ? getArrayElementType(last.typeAnnotation)
      : undefined;

  if (hasRest && restElementType === undefined) {
    return undefined;
  }

  const [head] = leading;

  if (head === undefined) {
    return undefined;
  }

  const elementText = sourceCode.getText(head);

  const expected = normalizeWhitespace(elementText);

  const others = [
    ...Arr.tail(leading),
    ...(restElementType === undefined ? [] : [restElementType]),
  ];

  if (
    others.some(
      (element) =>
        normalizeWhitespace(sourceCode.getText(element)) !== expected,
    )
  ) {
    return undefined;
  }

  return closesDeclarationCycle(tuple, sourceCode)
    ? undefined
    : {
        node: isReadonly ? parent : tuple,
        isReadonly,
        elementText,
        fixedCount: leading.length,
        hasRest,
      };
};

/**
 * Whether `node` sits inside the `extends` clause of a conditional type, where
 * a tuple is a *match pattern* rather than a type.
 *
 * `[A, B] extends [true, true]` matches element-wise even while `A` and `B` are
 * still generic. The canonical spellings resolve through a mapped type
 * (`MutableFixedLengthTuple<N, V>` is `Mutable<FixedLengthTuple<N, V>>`), and
 * against one of those the checker defers the whole conditional instead —
 * yielding `boolean` where the tuple pattern yielded `true` or `false`, which
 * silently widens everything downstream. So those positions are left alone.
 */
const isInConditionalTypeExtendsClause = (node: TSESTree.Node): boolean => {
  // The root has no parent, so it terminates the walk.
  if (node.type === AST_NODE_TYPES.Program) {
    return false;
  }

  const { parent } = node;

  return (
    (parent.type === AST_NODE_TYPES.TSConditionalType &&
      parent.extendsType === node) ||
    isInConditionalTypeExtendsClause(parent)
  );
};

/** The names a binding pattern binds (`a`, `[a, b]`, `{ a, b: c }`, …). */
const bindingNames = (pattern: TSESTree.Node): readonly string[] => {
  if (pattern.type === AST_NODE_TYPES.Identifier) {
    return [pattern.name];
  }

  if (pattern.type === AST_NODE_TYPES.ArrayPattern) {
    return pattern.elements.flatMap((element) =>
      element === null ? [] : bindingNames(element),
    );
  }

  if (pattern.type === AST_NODE_TYPES.ObjectPattern) {
    return pattern.properties.flatMap((property) =>
      property.type === AST_NODE_TYPES.Property
        ? bindingNames(property.value)
        : bindingNames(property),
    );
  }

  return pattern.type === AST_NODE_TYPES.RestElement
    ? bindingNames(pattern.argument)
    : pattern.type === AST_NODE_TYPES.AssignmentPattern
      ? bindingNames(pattern.left)
      : [];
};

/**
 * Whether `node` is a declaration the reference graph has a node for: `type
 * X`, `interface X`, a class, a function, `enum X`, `import X = …`, a
 * specifier of `import … from 'm'`, a variable declarator, a `namespace` and a
 * `declare module` (or `declare global`).
 */
const isDeclaration = (node: TSESTree.Node): boolean =>
  node.type === AST_NODE_TYPES.TSTypeAliasDeclaration ||
  node.type === AST_NODE_TYPES.TSInterfaceDeclaration ||
  node.type === AST_NODE_TYPES.TSImportEqualsDeclaration ||
  node.type === AST_NODE_TYPES.TSEnumDeclaration ||
  node.type === AST_NODE_TYPES.TSModuleDeclaration ||
  node.type === AST_NODE_TYPES.ClassDeclaration ||
  node.type === AST_NODE_TYPES.ClassExpression ||
  node.type === AST_NODE_TYPES.FunctionDeclaration ||
  node.type === AST_NODE_TYPES.TSDeclareFunction ||
  node.type === AST_NODE_TYPES.VariableDeclarator ||
  ((node.type === AST_NODE_TYPES.ImportSpecifier ||
    node.type === AST_NODE_TYPES.ImportDefaultSpecifier ||
    node.type === AST_NODE_TYPES.ImportNamespaceSpecifier) &&
    // Always so at run time; the parser's types also allow an
    // `ExportNamedDeclaration`, whose `source` may be null.
    node.parent.type === AST_NODE_TYPES.ImportDeclaration);

/** The declarations `node` sits in (itself included), from the innermost out. */
const enclosingDeclarations = (
  node: TSESTree.Node,
): readonly TSESTree.Node[] =>
  node.type === AST_NODE_TYPES.Program
    ? []
    : isDeclaration(node)
      ? Arr.toUnshifted(node)(enclosingDeclarations(node.parent))
      : enclosingDeclarations(node.parent);

/** The class `node` sits in, if any. */
const enclosingClass = (node: TSESTree.Node): TSESTree.Node | undefined => {
  if (node.type === AST_NODE_TYPES.Program) {
    return undefined;
  }

  const { parent } = node;

  return parent.type === AST_NODE_TYPES.ClassDeclaration ||
    parent.type === AST_NODE_TYPES.ClassExpression
    ? parent
    : enclosingClass(parent);
};

/** `['A', 'B', 'C']` of `A.B.C`. */
const qualifiedParts = (name: TSESTree.EntityName): readonly string[] =>
  name.type === AST_NODE_TYPES.Identifier
    ? [name.name]
    : name.type === AST_NODE_TYPES.TSQualifiedName
      ? Arr.toPushed(qualifiedParts(name.left), name.right.name)
      : [];

/**
 * The name a declaration other than a variable declares, as code reads it: a
 * dotted `namespace A.B` by its first part, `A`.
 */
const declaredName = (node: TSESTree.Node): string | undefined => {
  if (
    node.type === AST_NODE_TYPES.TSTypeAliasDeclaration ||
    node.type === AST_NODE_TYPES.TSInterfaceDeclaration ||
    node.type === AST_NODE_TYPES.TSEnumDeclaration ||
    node.type === AST_NODE_TYPES.TSImportEqualsDeclaration
  ) {
    return node.id.name;
  }

  if (
    node.type === AST_NODE_TYPES.ClassDeclaration ||
    node.type === AST_NODE_TYPES.FunctionDeclaration ||
    node.type === AST_NODE_TYPES.TSDeclareFunction
  ) {
    return node.id?.name;
  }

  return node.type === AST_NODE_TYPES.TSModuleDeclaration &&
    node.id.type !== AST_NODE_TYPES.Literal
    ? qualifiedParts(node.id)[0]
    : undefined;
};

/** What holds statements that other blocks may add declarations to. */
type Block = TSESTree.Program | TSESTree.TSModuleDeclaration;

/** The name an `export { … }` writes, as an identifier or a string. */
const moduleExportName = (
  node: TSESTree.Identifier | TSESTree.StringLiteral,
): string => (node.type === AST_NODE_TYPES.Identifier ? node.name : node.value);

/**
 * The declarations directly in `block`, exported or not, by the names they
 * declare (and are exported as); a `namespace` by its first part. Read once per
 * block.
 */
const declarationsIn = (
  block: Block,
): ReadonlyMap<string, readonly TSESTree.Node[]> => {
  const cached = declarationsInCache.get(block);

  if (cached !== undefined) {
    return cached;
  }

  const mut_byName = new Map<string, TSESTree.Node[]>();

  const add = (name: string, declaration: TSESTree.Node): void => {
    const mut_declarations = mut_byName.get(name) ?? [];

    mut_declarations.push(declaration);

    mut_byName.set(name, mut_declarations);
  };

  const statements =
    block.type === AST_NODE_TYPES.Program ? block.body : block.body?.body;

  for (const statement of statements ?? []) {
    const declaration =
      statement.type === AST_NODE_TYPES.ExportNamedDeclaration ||
      statement.type === AST_NODE_TYPES.ExportDefaultDeclaration
        ? statement.declaration
        : statement;

    if (declaration?.type === AST_NODE_TYPES.VariableDeclaration) {
      for (const declarator of declaration.declarations) {
        for (const name of bindingNames(declarator.id)) {
          add(name, declarator);
        }
      }
    } else if (declaration !== null) {
      const name = declaredName(declaration);

      if (name !== undefined) {
        add(name, declaration);
      }
    }
  }

  // `export { Q0 as Q }` declares `Q` for the other blocks, and so does
  // `export { Q }` of a `Q` from further out.
  for (const statement of statements ?? []) {
    if (statement.type === AST_NODE_TYPES.ExportNamedDeclaration) {
      for (const specifier of statement.specifiers) {
        const name = moduleExportName(specifier.exported);

        if (
          name !== moduleExportName(specifier.local) ||
          !mut_byName.has(name)
        ) {
          add(name, specifier);
        }
      }
    }
  }

  declarationsInCache.set(block, mut_byName);

  return mut_byName;
};

const declarationsInCache = new WeakMap<
  Block,
  ReadonlyMap<string, readonly TSESTree.Node[]>
>();

const literalText = (node: TSESTree.Node): string | undefined =>
  node.type === AST_NODE_TYPES.Literal && typeof node.value === 'string'
    ? node.value
    : undefined;

/**
 * The names read off `node` after it, in `N.X.Y` (a type name or a member
 * chain) and by a string literal in `N['X']` and `(typeof N)['X']`, as far as
 * they are known: `['X', 'Y']`.
 */
const memberNamesAfter = (node: TSESTree.Node): readonly string[] => {
  const { parent } = node;

  if (parent?.type === AST_NODE_TYPES.TSTypeQuery) {
    return memberNamesAfter(parent);
  }

  const name =
    parent?.type === AST_NODE_TYPES.TSQualifiedName && parent.left === node
      ? parent.right.name
      : parent?.type === AST_NODE_TYPES.MemberExpression &&
          parent.object === node
        ? !parent.computed && parent.property.type === AST_NODE_TYPES.Identifier
          ? parent.property.name
          : literalText(parent.property)
        : parent?.type === AST_NODE_TYPES.TSIndexedAccessType &&
            parent.objectType === node &&
            parent.indexType.type === AST_NODE_TYPES.TSLiteralType
          ? literalText(parent.indexType.literal)
          : undefined;

  return parent === undefined || name === undefined
    ? []
    : Arr.toUnshifted(name)(memberNamesAfter(parent));
};

/**
 * A declaration as far as a dotted name has read it: `partsLeft` is what is
 * still to be read of its own name, `['B', 'C']` of a `namespace A.B.C` that `A`
 * has reached and nothing of any other declaration. What an `export { … }` names
 * is not followed: it stands for its whole block, which refers to it, and has no
 * `partsLeft`.
 */
type Reached = Readonly<{
  declaration: TSESTree.Node;
  partsLeft: readonly string[] | undefined;
}>;

/** `declaration`, reached by the (first part of the) name it declares. */
const reachedByName = (declaration: TSESTree.Node): Reached => {
  if (declaration.type === AST_NODE_TYPES.ExportSpecifier) {
    return {
      declaration: enclosingDeclarations(declaration)[0] ?? declaration,
      partsLeft: undefined,
    };
  }

  const parts =
    declaration.type === AST_NODE_TYPES.TSModuleDeclaration &&
    declaration.id.type !== AST_NODE_TYPES.Literal
      ? qualifiedParts(declaration.id)
      : [];

  const partsLeft = Arr.tail(parts);

  return { declaration, partsLeft };
};

/**
 * What `name` read off the `reached` declarations leads to, if they are
 * namespaces: the next part of a dotted one's own name, or the members of the
 * body that declare it.
 */
const membersOf = (
  reached: readonly Reached[],
  name: string,
): readonly Reached[] =>
  reached.flatMap(({ declaration, partsLeft }) =>
    partsLeft === undefined
      ? []
      : Arr.isNonEmpty(partsLeft)
        ? partsLeft[0] === name
          ? [{ declaration, partsLeft: partsLeft.slice(1) }]
          : []
        : declaration.type === AST_NODE_TYPES.TSModuleDeclaration
          ? (declarationsIn(declaration).get(name) ?? []).map(reachedByName)
          : [],
  );

/**
 * `reached` followed into their members along `names`: `N.X` leads to the member
 * `X` of a `namespace N`, rather than to all of `N`, as far as a namespace
 * declares the next name; where none does (`v.x` of a variable), the
 * declarations reached so far. One that is no namespace may be what the name is
 * read off though a namespace merges with it or is beside it in another block,
 * so it is kept where the name can mean it (`canBe`).
 */
const followMembers = (
  reached: readonly Reached[],
  names: readonly string[],
  canBe: (declaration: TSESTree.Node) => boolean,
): readonly TSESTree.Node[] => {
  const [name, ...rest] = names;

  const members = name === undefined ? [] : membersOf(reached, name);

  return Arr.isNonEmpty(members)
    ? [
        ...reached
          .filter(
            ({ declaration, partsLeft }) =>
              partsLeft === undefined ||
              (declaration.type !== AST_NODE_TYPES.TSModuleDeclaration &&
                canBe(declaration)),
          )
          .map(({ declaration }) => declaration),
        ...followMembers(members, rest, canBe),
      ]
    : reached.map(({ declaration }) => declaration);
};

/**
 * Whether `identifier` heads a dotted type name (`N.X`, not `typeof N.x`), which
 * an interface's `extends` writes as a member chain. Its parts but the last can
 * only be what {@link isNamespaceLike} holds for.
 */
const headsTypeName = (identifier: TSESTree.Node): boolean => {
  const { parent } = identifier;

  return (
    (parent?.type === AST_NODE_TYPES.TSQualifiedName &&
      (headsTypeName(parent) ||
        (parent.parent.type !== AST_NODE_TYPES.TSQualifiedName &&
          parent.parent.type !== AST_NODE_TYPES.TSTypeQuery))) ||
    (parent?.type === AST_NODE_TYPES.MemberExpression &&
      (headsTypeName(parent) ||
        parent.parent.type === AST_NODE_TYPES.TSInterfaceHeritage))
  );
};

/** Whether `declaration` can be the `N` of a type `N.X`, as an import may. */
const isNamespaceLike = (declaration: TSESTree.Node): boolean =>
  declaration.type === AST_NODE_TYPES.TSModuleDeclaration ||
  declaration.type === AST_NODE_TYPES.TSEnumDeclaration ||
  declaration.type === AST_NODE_TYPES.TSImportEqualsDeclaration ||
  declaration.type === AST_NODE_TYPES.ImportSpecifier ||
  declaration.type === AST_NODE_TYPES.ImportDefaultSpecifier ||
  declaration.type === AST_NODE_TYPES.ImportNamespaceSpecifier;

/**
 * Whether `declaration` can be what `reference` names, by where it stands: the
 * head of a dotted type name, a type, or a value. TypeScript passes by a
 * declaration of the name without that meaning, and the scope manager not
 * always.
 */
const canBeNamedBy = (
  reference: TSESLint.Scope.Reference,
  declaration: TSESTree.Node,
): boolean =>
  // An export or an import alias carries every meaning of the name.
  reference.identifier.parent.type === AST_NODE_TYPES.ExportSpecifier ||
  reference.identifier.parent.type ===
    AST_NODE_TYPES.TSImportEqualsDeclaration ||
  (headsTypeName(reference.identifier)
    ? isNamespaceLike(declaration)
    : reference.isTypeReference && !reference.isValueReference
      ? declaration.type !== AST_NODE_TYPES.TSModuleDeclaration &&
        declaration.type !== AST_NODE_TYPES.VariableDeclarator &&
        declaration.type !== AST_NODE_TYPES.FunctionDeclaration &&
        declaration.type !== AST_NODE_TYPES.TSDeclareFunction
      : !reference.isValueReference ||
        reference.isTypeReference ||
        // An interface may be the instance type of the class it merges with.
        declaration.type !== AST_NODE_TYPES.TSTypeAliasDeclaration);

/**
 * What a name is looked up in around `node`, from the innermost out: each
 * `namespace` it sits in, by the names that reach it (`path`) from the file or
 * from the `declare module` or `declare global` it is written in (`root`), and
 * that `root` itself. A namespace is every block written under its path, and a
 * `declare module` or `declare global` every block of its name, since TypeScript
 * merges them, while the scope manager keeps each block a scope of its own.
 */
const enclosingContainers = (
  node: TSESTree.Node,
): readonly Readonly<{
  /** The block of it `node` sits in. */
  block: Block;
  root: Block;
  path: readonly string[];
}>[] => {
  if (node.type === AST_NODE_TYPES.Program) {
    return [{ block: node, root: node, path: [] }];
  }

  const outer = enclosingContainers(node.parent);

  if (node.type !== AST_NODE_TYPES.TSModuleDeclaration) {
    return outer;
  }

  if (node.id.type === AST_NODE_TYPES.Literal || node.kind === 'global') {
    return Arr.toUnshifted({ block: node, root: node, path: [] })(outer);
  }

  const around = outer[0];

  // `namespace A.B` is a block of `A` and of `A.B`.
  return around === undefined
    ? outer
    : [
        ...qualifiedParts(node.id)
          .map((_, index, parts) => ({
            block: node,
            root: around.root,
            path: [...around.path, ...parts.slice(0, index + 1)],
          }))
          .toReversed(),
        ...outer,
      ];
};

/**
 * The declaration a definition of the scope manager stands for: the node it
 * names when that is one the graph keys (`isDeclaration`), else the nearest one
 * around it (an enum member's enum). A parameter, a type parameter, the key of a
 * mapped type and an implicit global lead nowhere: they hold no declaration of
 * their own.
 */
const declarationOf = (
  definition: TSESLint.Scope.Definition,
): TSESTree.Node | undefined => {
  const { type, node } = definition;

  if (
    type === TSESLint.Scope.DefinitionType.Parameter ||
    type === TSESLint.Scope.DefinitionType.ImplicitGlobalVariable ||
    type === TSESLint.Scope.DefinitionType.CatchClause ||
    node.type === AST_NODE_TYPES.TSTypeParameter ||
    node.type === AST_NODE_TYPES.TSMappedType
  ) {
    return undefined;
  }

  return isDeclaration(node) ? node : enclosingDeclarations(node)[0];
};

const isNode = (value: unknown): value is TSESTree.Node =>
  isNonNullObject(value) &&
  typeof (value as Readonly<{ type?: unknown }>).type === 'string';

/**
 * The child nodes of `node`.
 *
 * Children are found through the parser's visitor keys, so only the properties
 * that actually hold one are read. Reading every own property instead works
 * too, and is the fallback for a parser that declares no keys for a node type,
 * but it allocates an entry pair per property and walks `loc` / `range` as well
 * — on the generated rule-type files that alone was most of the cost.
 */
const childrenOf = (
  node: TSESTree.Node,
  sourceCode: TSESLint.SourceCode,
): readonly TSESTree.Node[] => {
  if (!isRecord(node)) {
    return [];
  }

  const keys =
    sourceCode.visitorKeys[node.type] ??
    Object.keys(node).filter((key) => key !== 'parent');

  return keys.flatMap((key) => {
    const value: unknown = hasKey(node, key) ? node[key] : undefined;

    return Arr.isArray(value)
      ? value.filter(isNode)
      : isNode(value)
        ? [value]
        : [];
  });
};

/**
 * The file's `declare module 'm'` by name, exact ones and `*` patterns (longest
 * prefix first), and its `declare global` blocks, the `global` ones in a
 * `declare module` among them. Read once per file.
 */
const moduleDeclarations = (program: TSESTree.Program): ModuleDeclarations => {
  const mut_byName = new Map<string, readonly TSESTree.TSModuleDeclaration[]>();

  const mut_globals: TSESTree.TSModuleDeclaration[] = [];

  for (const statement of program.body) {
    const declaration =
      statement.type === AST_NODE_TYPES.ExportNamedDeclaration
        ? statement.declaration
        : statement;

    if (declaration?.type !== AST_NODE_TYPES.TSModuleDeclaration) {
      continue;
    }

    if (declaration.kind === 'global') {
      mut_globals.push(declaration);
    } else if (declaration.id.type === AST_NODE_TYPES.Literal) {
      const name = declaration.id.value;

      mut_byName.set(
        name,
        Arr.toPushed(mut_byName.get(name) ?? [], declaration),
      );

      for (const member of declaration.body?.body ?? []) {
        if (
          member.type === AST_NODE_TYPES.TSModuleDeclaration &&
          member.kind === 'global'
        ) {
          mut_globals.push(member);
        }
      }
    }
  }

  const names = Array.from(mut_byName.keys());

  return {
    byName: mut_byName,
    patterns: names
      .filter((name) => name.includes('*'))
      .toSorted((a, b) => b.indexOf('*') - a.indexOf('*')),
    globals: mut_globals,
  };
};

type ModuleDeclarations = Readonly<{
  byName: ReadonlyMap<string, readonly TSESTree.TSModuleDeclaration[]>;
  patterns: readonly string[];
  globals: readonly TSESTree.TSModuleDeclaration[];
}>;

/**
 * The `declare module 'm' { … }` of the file that `specifier` resolves to, by
 * its exact name or a `*` pattern (`'*.css'`), if any.
 */
const declaredModulesFor = (
  modules: ModuleDeclarations,
  specifier: string,
): readonly TSESTree.Node[] => {
  // An exact name wins over a pattern, and of patterns the longest prefix
  // (`patterns` is sorted so), as TypeScript resolves them.
  const name =
    !specifier.includes('*') && modules.byName.has(specifier)
      ? specifier
      : modules.patterns.find((pattern) => {
          const star = pattern.indexOf('*');

          return (
            specifier.length >= pattern.length - 1 &&
            specifier.startsWith(pattern.slice(0, star)) &&
            specifier.endsWith(pattern.slice(star + 1))
          );
        });

  return name === undefined ? [] : (modules.byName.get(name) ?? []);
};

/** `'m'` of `import('m')`. */
const importTypeSpecifier = (
  node: TSESTree.TSImportType,
): string | undefined => {
  // `source` is newer than `argument`, and the parser is the project's own: an
  // older one fills in only `argument`.
  const source: unknown = node.source;

  if (
    isRecord(source) &&
    hasKey(source, 'value') &&
    typeof source.value === 'string'
  ) {
    return source.value;
  }

  // eslint-disable-next-line @typescript-eslint/no-deprecated -- read for a parser that predates `source`
  const { argument } = node;

  return argument.type === AST_NODE_TYPES.TSLiteralType &&
    argument.literal.type === AST_NODE_TYPES.Literal &&
    typeof argument.literal.value === 'string'
    ? argument.literal.value
    : undefined;
};

/**
 * The module a node names as a whole, if it is one that does: `import('m')`
 * (a type or an expression, its name written as a string or a template literal
 * with no substitution), `import x = require('m')`, a specifier of `import …
 * from 'm'` and `export … from 'm'`. A `declare module 'm'` of this file is
 * one node of the graph, which every one of them leads to.
 */
const moduleSpecifierOf = (node: TSESTree.Node): string | undefined => {
  if (node.type === AST_NODE_TYPES.TSImportType) {
    return importTypeSpecifier(node);
  }

  if (node.type === AST_NODE_TYPES.TSImportEqualsDeclaration) {
    return node.moduleReference.type ===
      AST_NODE_TYPES.TSExternalModuleReference
      ? node.moduleReference.expression.value
      : undefined;
  }

  if (
    (node.type === AST_NODE_TYPES.ImportSpecifier ||
      node.type === AST_NODE_TYPES.ImportDefaultSpecifier ||
      node.type === AST_NODE_TYPES.ImportNamespaceSpecifier) &&
    node.parent.type === AST_NODE_TYPES.ImportDeclaration
  ) {
    return node.parent.source.value;
  }

  if (node.type === AST_NODE_TYPES.ImportExpression) {
    const { source } = node;

    const specifier =
      source.type === AST_NODE_TYPES.Literal && typeof source.value === 'string'
        ? source.value
        : source.type === AST_NODE_TYPES.TemplateLiteral &&
            Arr.isEmpty(source.expressions)
          ? source.quasis[0]?.value.cooked
          : undefined;

    return specifier ?? undefined;
  }

  return (node.type === AST_NODE_TYPES.ExportAllDeclaration ||
    node.type === AST_NODE_TYPES.ExportNamedDeclaration) &&
    node.source !== null
    ? node.source.value
    : undefined;
};

/** Whether `node` sits in a class's `implements` clause. */
const isInImplements = (node: TSESTree.Node): boolean => {
  if (node.type === AST_NODE_TYPES.Program) {
    return false;
  }

  const { parent } = node;

  return (
    parent.type === AST_NODE_TYPES.TSClassImplements ||
    ((parent.type === AST_NODE_TYPES.TSQualifiedName ||
      parent.type === AST_NODE_TYPES.MemberExpression ||
      parent.type === AST_NODE_TYPES.TSTypeReference) &&
      isInImplements(parent))
  );
};

const thisHead = (node: TSESTree.Node): TSESTree.Node | undefined =>
  node.type === AST_NODE_TYPES.ThisExpression
    ? node
    : node.type === AST_NODE_TYPES.TSQualifiedName
      ? thisHead(node.left)
      : node.type === AST_NODE_TYPES.MemberExpression
        ? thisHead(node.object)
        : undefined;

/** The head of `this.x.y` in a `typeof`, whose `this` leads to the class. */
const isTypeofThis = (node: TSESTree.Node): boolean =>
  node.type === AST_NODE_TYPES.TSTypeQuery &&
  thisHead(node.exprName) !== undefined;

/** Whether `node` is `outer` or sits in it. */
const isWithin = (node: TSESTree.Node, outer: TSESTree.Node): boolean =>
  node.range[0] >= outer.range[0] && node.range[1] <= outer.range[1];

/** Whether the file is a script: nothing at its top level imports or exports. */
const isScript = (program: TSESTree.Program): boolean =>
  program.body.every(
    (statement) =>
      statement.type !== AST_NODE_TYPES.ImportDeclaration &&
      statement.type !== AST_NODE_TYPES.ExportNamedDeclaration &&
      statement.type !== AST_NODE_TYPES.ExportDefaultDeclaration &&
      statement.type !== AST_NODE_TYPES.ExportAllDeclaration &&
      statement.type !== AST_NODE_TYPES.TSExportAssignment &&
      (statement.type !== AST_NODE_TYPES.TSImportEqualsDeclaration ||
        statement.moduleReference.type !==
          AST_NODE_TYPES.TSExternalModuleReference),
  );

/** The names of the global object, which a script's own globals are read off. */
const GLOBAL_OBJECTS: ReadonlySet<string> = new Set<string>([
  'globalThis',
  'window',
  'self',
  'global',
]);

/**
 * Which declarations each declaration of the file leads to, and what each
 * reference in the file leads to (`targets`, keyed by the node that refers).
 *
 * A reference is resolved through `sourceCode.scopeManager`, so a name leads to
 * the declaration it binds to and no other of the same spelling: a local `pair`
 * in one function and a namespace member `Pair` are nodes apart from a
 * top-level `Pair`. TypeScript merges the blocks of a `namespace`, a `declare
 * module` or a `declare global`, which the scope manager keeps apart, so a name
 * read in one leads to the other blocks' declarations of it too
 * (`declaredAround`). A name that leads to a `namespace` is followed into the
 * member a qualified name reads (`followMembers`). One the scope manager leaves
 * unbound is looked up among the file's `declare global` members and, in a
 * script, its top level too, as is `globalThis.X`, and is otherwise followed no
 * further (another module, a global of the environment). A reference in a class's
 * `implements` clause is left out: the instance type does not take its members
 * from it.
 *
 * Besides names, `typeof this.x` leads to the class it sits in, and the module
 * forms of `moduleSpecifierOf` lead to the file's `declare module` of that name.
 *
 * A declaration counts as a whole — an alias's type parameters, an interface's
 * or class's members and heritage clauses, a function's signature and body, a
 * variable's annotation and initializer — so a reference anywhere inside it is
 * an edge from it, and from every declaration around it.
 *
 * Built once per file and cached on the `Program` node: the search below runs
 * per candidate tuple.
 */
const declarationReferenceGraph = (
  program: TSESTree.Program,
  sourceCode: TSESLint.SourceCode,
): ReferenceGraph => {
  const cached = declarationReferenceGraphCache.get(program);

  if (cached !== undefined) {
    return cached;
  }

  const mut_edges = new Map<TSESTree.Node, Set<TSESTree.Node>>();

  const mut_targets = new Map<TSESTree.Node, TSESTree.Node[]>();

  const modules = moduleDeclarations(program);

  const declaredInBlocks = (
    blocks: readonly Block[],
    name: string,
  ): readonly Reached[] =>
    blocks
      .flatMap((block) => declarationsIn(block).get(name) ?? [])
      .map(reachedByName);

  // What a script declares at its top level is global too.
  const globalBlocks: readonly Block[] = isScript(program)
    ? Arr.toPushed(modules.globals, program)
    : modules.globals;

  /** Every block of `root` ({@link enclosingContainers}). */
  const blocksOf = (root: Block): readonly Block[] =>
    root.type !== AST_NODE_TYPES.Program &&
    root.id.type === AST_NODE_TYPES.Literal
      ? (modules.byName.get(root.id.value) ?? [])
      : globalBlocks.includes(root)
        ? globalBlocks
        : [root];

  /**
   * The declarations of `name` in every block of each container around `node`,
   * going no further out than the scope `declaredIn` the scope manager binds
   * the name in, if it does.
   */
  const declaredAround = (
    node: TSESTree.Node,
    name: string,
    declaredIn: TSESTree.Node | undefined,
  ): readonly Reached[] => {
    const containers = enclosingContainers(node);

    const end =
      declaredIn === undefined
        ? containers.length
        : containers.findIndex(({ block }) => isWithin(declaredIn, block));

    // The container bound in counts only if it is bound in directly, not in a
    // function of it.
    return containers
      .filter(
        ({ block }, index) =>
          index < end || (index === end && block === declaredIn),
      )
      .flatMap(({ root, path }) => {
        const [first, ...rest] = Arr.toPushed(path, name);

        return rest.reduce(membersOf, declaredInBlocks(blocksOf(root), first));
      });
  };

  /**
   * What `reference` refers to, before the names read off it: what the scope
   * manager binds it to, and every declaration of the name TypeScript may bind
   * it to instead, or merge with that. Which one it does depends on more than
   * the name (only an exported declaration is seen from another block), so all
   * that have the meaning asked for are taken (`canBeNamedBy`).
   */
  const declarationsOf = (
    reference: TSESLint.Scope.Reference,
  ): readonly Reached[] => {
    const { identifier, resolved } = reference;

    const { name } = identifier;

    const canBe = (declaration: TSESTree.Node): boolean =>
      canBeNamedBy(reference, declaration);

    // None for a global of the environment (`Array`), which resolves to a
    // variable with no definition.
    const bound = (resolved?.defs ?? [])
      .map(declarationOf)
      .filter((declaration) =>
        // A parameter, a type parameter: bound, and leads nowhere.
        declaration === undefined
          ? !headsTypeName(identifier)
          : canBe(declaration),
      );

    // A value passes by a namespace with types alone in it.
    const isBound = reference.isValueReference
      ? bound.some(
          (declaration) =>
            declaration?.type !== AST_NODE_TYPES.TSModuleDeclaration,
        )
      : Arr.isNonEmpty(bound);

    return [
      ...bound
        .filter((declaration) => declaration !== undefined)
        .map(reachedByName),
      ...(resolved !== null && isBound
        ? declaredAround(identifier, name, resolved.scope.block)
        : [
            ...declaredAround(identifier, name, undefined),
            ...declaredInBlocks(globalBlocks, name),
          ]),
    ].filter(
      ({ declaration, partsLeft }) =>
        partsLeft === undefined || canBe(declaration),
    );
  };

  const addReference = (
    from: TSESTree.Node,
    to: readonly TSESTree.Node[],
  ): void => {
    if (Arr.isEmpty(to)) {
      return;
    }

    mut_targets.set(from, [...(mut_targets.get(from) ?? []), ...to]);

    for (const declaration of enclosingDeclarations(from)) {
      const mut_set = mut_edges.get(declaration) ?? new Set<TSESTree.Node>();

      for (const target of to) {
        mut_set.add(target);
      }

      mut_edges.set(declaration, mut_set);
    }
  };

  for (const scope of sourceCode.scopeManager?.scopes ?? []) {
    for (const reference of scope.references) {
      const { identifier } = reference;

      if (isInImplements(identifier)) {
        continue;
      }

      const names = memberNamesAfter(identifier);

      const canBe = (declaration: TSESTree.Node): boolean =>
        canBeNamedBy(reference, declaration);

      const found = declarationsOf(reference);

      if (
        !GLOBAL_OBJECTS.has(identifier.name) ||
        Arr.isNonEmpty(found) ||
        Arr.isNonEmpty(reference.resolved?.defs ?? [])
      ) {
        addReference(identifier, followMembers(found, names, canBe));

        continue;
      }

      // `globalThis.globalThis.X` is `globalThis.X`.
      const ownIndex = names.findIndex((name) => !GLOBAL_OBJECTS.has(name));

      const [first, ...rest] = ownIndex === -1 ? [] : names.slice(ownIndex);

      const skipped = Arr.toUnshifted(identifier.name)(
        names.slice(0, Math.max(ownIndex, 0)),
      );

      addReference(
        identifier,
        first === undefined
          ? // `typeof globalThis` as a whole: any of them.
            globalBlocks
              .flatMap((block) =>
                Array.from(declarationsIn(block).values()).flat(),
              )
              .map((declaration) => reachedByName(declaration).declaration)
              .filter(canBe)
          : [
              ...followMembers(
                [
                  ...declaredInBlocks(globalBlocks, first),
                  // `window` is a `Window` as well.
                  ...(skipped.includes('window') || skipped.includes('self')
                    ? declaredInBlocks(globalBlocks, 'Window')
                    : []),
                ],
                rest,
                canBe,
              ),
              // A `window` the file declares itself.
              ...skipped.flatMap((name, index) =>
                followMembers(
                  declaredInBlocks(globalBlocks, name),
                  names.slice(index),
                  canBe,
                ),
              ),
            ],
      );
    }
  }

  const visit = (node: TSESTree.Node): void => {
    const specifier = moduleSpecifierOf(node);

    if (specifier !== undefined) {
      addReference(node, declaredModulesFor(modules, specifier));
    }

    if (isTypeofThis(node)) {
      const owner = enclosingClass(node);

      if (owner !== undefined) {
        addReference(node, [owner]);
      }
    }

    for (const child of childrenOf(node, sourceCode)) {
      visit(child);
    }
  };

  visit(program);

  const graph: ReferenceGraph = { edges: mut_edges, targets: mut_targets };

  declarationReferenceGraphCache.set(program, graph);

  return graph;
};

const programOf = (node: TSESTree.Node): TSESTree.Program =>
  node.type === AST_NODE_TYPES.Program ? node : programOf(node.parent);

/**
 * Whether the tuple sits in a declaration that its own element type leads back
 * to.
 *
 * A tuple literal is how TypeScript's cycle-breaking works: `type T = readonly
 * [T, T]` resolves, because the element positions are deferred. Rewriting it to
 * `FixedLengthTuple<2, T>` routes the same cycle through a mapped type, which
 * the checker will not compute — `T` becomes an error type, and every use of it
 * silently reads as `any`. `tsc` reports the alias once; the typed linter then
 * reports each use, which is how this was found.
 *
 * The cycle is often indirect. `LambdaApplication = readonly [LambdaTerm,
 * LambdaTerm]` looks fine on its own, and only recurses because `LambdaTerm` is
 * a union that includes `LambdaApplication`. So this follows references through
 * the other declarations in the file (`declarationReferenceGraph`) rather than
 * looking for the enclosing name in the element text.
 *
 * **Any cycle counts, which leaves some rewritable tuples alone.** Not every
 * cycle actually breaks: TypeScript resolves an object type, an array, a tuple
 * and a function type without resolving what is inside them, so `type Pair =
 * FixedLengthTuple<2, Foo>` alongside `type Foo = { p: Pair }` compiles, and so
 * does `type Tree = { kids: FixedLengthTuple<2, Tree> }`. Skipping those
 * constructs while following references was tried and does not hold up — the
 * deferral is undone by anything that asks for the structure, and that can sit
 * anywhere in the file:
 *
 * ```ts
 * type Pair = readonly [Foo, Foo]; // rewriting this breaks Pair and Foo
 * type Foo = Wrapper[number]; // …because of the indexed access here
 * type Wrapper = readonly Pair[];
 * ```
 *
 * Deciding it properly means knowing every use of every alias, which no
 * syntactic rule can do — so a cycle of any shape suppresses the rewrite. The
 * cost is a tuple left spelled out; the alternative is an autofix that turns a
 * type into `any`.
 *
 * The tuple may also sit in an interface, a class, a function or a variable
 * declaration, and a cycle back to any declaration it sits in counts — so
 * `interface Tree { kids: readonly [Tree, Tree] }` and a class method returning
 * `readonly [Vec, Vec]` are left alone too, although their rewrites compile:
 * a member's type is deferred just as an object type's is, and the same
 * reasoning above keeps this from telling the safe cycles from the others.
 */
const closesDeclarationCycle = (
  tuple: TSESTree.TSTupleType,
  sourceCode: TSESLint.SourceCode,
): boolean => {
  const enclosing = new Set<TSESTree.Node>(enclosingDeclarations(tuple));

  if (enclosing.size === 0) {
    return false;
  }

  // With no scope manager the graph would have no edges, and every cycle would
  // go unseen: a rewrite withheld is the safe side.
  if (sourceCode.scopeManager === null) {
    return true;
  }

  const { edges, targets } = declarationReferenceGraph(
    programOf(tuple),
    sourceCode,
  );

  // A search per tuple, over what its elements reach — at worst the whole
  // graph. It stops at the first cycle, and most reach only a few declarations;
  // strongly connected components computed once per file would bound it, if a
  // file turns out to need it.
  const mut_queue: TSESTree.Node[] = [];

  const collect = (node: TSESTree.Node): void => {
    mut_queue.push(...(targets.get(node) ?? []));

    for (const child of childrenOf(node, sourceCode)) {
      collect(child);
    }
  };

  for (const element of tuple.elementTypes) {
    collect(element);
  }

  const mut_seen = new Set<TSESTree.Node>();

  while (true) {
    const next = mut_queue.pop();

    if (next === undefined) {
      return false;
    }

    if (enclosing.has(next)) {
      return true;
    }

    if (mut_seen.has(next)) {
      continue;
    }

    mut_seen.add(next);

    mut_queue.push(...(edges.get(next) ?? []));
  }
};

const declarationReferenceGraphCache = new WeakMap<
  TSESTree.Program,
  ReferenceGraph
>();

type ReferenceGraph = Readonly<{
  /** The declarations each declaration leads to (`declarationReferenceGraph`). */
  edges: ReadonlyMap<TSESTree.Node, ReadonlySet<TSESTree.Node>>;
  /** The declarations each node that refers leads to. */
  targets: ReadonlyMap<TSESTree.Node, readonly TSESTree.Node[]>;
}>;

/** Unwraps `V[]` and `readonly V[]` to `V`. */
const getArrayElementType = (
  node: TSESTree.TypeNode,
): TSESTree.TypeNode | undefined => {
  if (node.type === AST_NODE_TYPES.TSArrayType) {
    return node.elementType;
  }

  return node.type === AST_NODE_TYPES.TSTypeOperator &&
    node.operator === 'readonly' &&
    node.typeAnnotation?.type === AST_NODE_TYPES.TSArrayType
    ? node.typeAnnotation.elementType
    : undefined;
};

const normalizeWhitespace = (text: string): string =>
  text.replaceAll(/\s+/gu, ' ').trim();
