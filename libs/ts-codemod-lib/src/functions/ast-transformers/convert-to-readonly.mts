import {
  Arr,
  expectType,
  ISet,
  isRecord,
  mapNullable,
  pipe,
} from 'ts-data-forge';
import * as tsm from 'ts-morph';
import type {
  DeepReadonly,
  SafeUintWithSmallInt,
  StrictExclude,
  StrictExtract,
} from 'ts-type-forge';
import {
  DEFAULT_MUTABLE_PREFIXES,
  DEFAULT_MUTABLE_TYPE_PREFIXES,
} from '../constants/index.mjs';
import {
  hasCallOrConstructSignature,
  hasDisableNextLineComment,
  isAtomicTypeNode,
  isConditionalTypeDistributionGuard,
  isReadonlyArrayTypeNode,
  isReadonlyTupleOrArrayTypeNode,
  isReadonlyTupleTypeNode,
  isReadonlyTypeReferenceNode,
  removeParentheses,
} from '../functions/index.mjs';
import {
  ensureTsTypeForgeTypeImport,
  referencesTypeName,
  replaceNodeWithDebugPrint,
  replaceNodeWithText,
  typeNameUse,
} from '../utils/index.mjs';
import {
  groupUnionIntersectionTypes,
  invalidDeepReadonlyTypeName,
  isMergeableReadonlyTypeReferenceNode,
  nextReadonlyContext,
  type ReadonlyContext,
} from './readonly-transformer-helpers/index.mjs';
import type { TsMorphTransformer } from './types.mjs';

const TRANSFORMER_NAME = 'convert-to-readonly';

const READONLY_RECORD_NAME = 'ReadonlyRecord';

export const convertToReadonlyTransformer = (
  options?: ReadonlyTransformerOptions,
): TsMorphTransformer => {
  if (
    options?.DeepReadonly?.typeName !== undefined &&
    invalidDeepReadonlyTypeName.has(options.DeepReadonly.typeName)
  ) {
    throw new Error(
      `Invalid DeepReadonly typeName "${options.DeepReadonly.typeName}" passed to convertToReadonlyType`,
    );
  }

  const DeepReadonlyTypeName =
    options?.DeepReadonly?.typeName ?? 'DeepReadonly';

  // Removed in 4.0.0; a caller without types would otherwise lose it silently.
  const untypedOptions: unknown = options;

  if (
    isRecord(untypedOptions) &&
    untypedOptions['ignorePrefixes'] !== undefined
  ) {
    throw new Error(
      `The "ignorePrefixes" option of ${TRANSFORMER_NAME} was replaced by "mutableVariablePrefixes", "mutableTypePrefixes" and "mutablePropertyPrefixes".`,
    );
  }

  const optionsInternal: ReadonlyTransformerOptionsInternal = {
    DeepReadonly: {
      typeName: DeepReadonlyTypeName,
      applyLevel: 'keep',
    },
    ignoreEmptyObjectTypes: options?.ignoreEmptyObjectTypes ?? true,
    mutableVariablePrefixes: ISet.create(
      options?.mutableVariablePrefixes ?? DEFAULT_MUTABLE_PREFIXES,
    ),
    mutableTypePrefixes: ISet.create(
      options?.mutableTypePrefixes ?? DEFAULT_MUTABLE_TYPE_PREFIXES,
    ),
    mutablePropertyPrefixes: ISet.create(
      options?.mutablePropertyPrefixes ?? DEFAULT_MUTABLE_PREFIXES,
    ),
    recordStyle: options?.recordStyle ?? 'ReadonlyRecord',
    importStyle: options?.importStyle ?? 'named',
    debugPrint: options?.debug === true ? console.debug : () => {},
    replaceNode: (node, newNodeText) => {
      const replaceNode =
        options?.debug === true
          ? replaceNodeWithDebugPrint
          : replaceNodeWithText;

      const parent = node.getParent();

      // One pair the author wrote may not do. See `inParentheses`.
      replaceNode(
        node,
        parent?.isKind(tsm.SyntaxKind.ParenthesizedType) === true &&
          !parent.getParent().isKind(tsm.SyntaxKind.ParenthesizedType)
          ? (`(${newNodeText})` as const)
          : newNodeText,
      );
    },
  } as const;

  return {
    name: TRANSFORMER_NAME,
    transform: (sourceAst) => {
      // An import would turn a script into a module, and its declarations would
      // stop being global (a `global.d.ts`); in a file whose top level declares
      // the name as a value or a namespace, it could clash. Either gets the
      // built-in style instead.
      const use =
        optionsInternal.recordStyle === 'ReadonlyRecord' &&
        optionsInternal.importStyle === 'named'
          ? typeNameUse(sourceAst.compilerNode, READONLY_RECORD_NAME)
          : 'write';

      const fileOptions: ReadonlyTransformerOptionsInternal =
        use === 'leave'
          ? ({ ...optionsInternal, recordStyle: 'Readonly<Record>' } as const)
          : optionsInternal;

      for (const node of sourceAst.getChildren()) {
        transformNode(node, initialReadonlyContext, fileOptions);
      }

      if (
        use === 'import' &&
        referencesTypeName(sourceAst.compilerNode, READONLY_RECORD_NAME)
      ) {
        ensureTsTypeForgeTypeImport(sourceAst, READONLY_RECORD_NAME);
      }
    },
  };
};

export type ReadonlyTransformerOptions = DeepReadonly<{
  /**
   * Options for a type utility `DeepReadonly` that recursively applies readonly.
   */
  DeepReadonly?: {
    /**
     * The name of a type utility that recursively applies `Readonly`.
     *
     * @default "DeepReadonly"
     */
    typeName?: string;

    /*
     * Whether to apply `DeepReadonly` aggressively or remove `DeepReadonly` as
     * possible.
     *
     * If `applyLevel` is `"applyAggressively"`, it applies `DeepReadonly` to all
     * nested type literals without external type references. For example, the
     * following conversions are applied:
     *
     * - `number[][]` to be `DeepReadonly<number[][]>`
     * - `number[]` to be `readonly number[]`
     * - `<T>(arg: T[][]) => void` to be `<T>(arg: readonly (readonly T[])[]>) =>
     *   void`
     *
     * If `applyLevel` is `"removeAsPossible"`, the following conversions are applied:
     *
     * - `DeepReadonly<number[][]>` to be `readonly (readonly number[])[]`
     * - `DeepReadonly<{ a: number[] }>` to be `Readonly<{ a: readonly number[]
     *   }>`
     * - `<T>(arg: DeepReadonly<T[][]>) => void` to be `<T>(arg:
     *   DeepReadonly<T[][]>) => void`
     *
     * @default 'keep'
     */
    // TODO
    // applyLevel?: 'applyAggressively' | 'keep' | 'removeAsPossible';
  };

  /**
   * Ignore the readonly conversion for `{}`.
   *
   * @default true
   */
  ignoreEmptyObjectTypes?: boolean;

  /**
   * Prefixes of the names of variables, parameters (but for a constructor
   * parameter property, which `mutablePropertyPrefixes` decides) and functions
   * that are left mutable: their types are not made readonly.
   *
   * @default ['mut_']
   */
  mutableVariablePrefixes?: string[];

  /**
   * Prefixes of the names of type aliases, interfaces, class declarations and
   * named class expressions that are left mutable: their declarations are not
   * made readonly.
   *
   * @default ['Mutable', 'mut_']
   */
  mutableTypePrefixes?: string[];

  /**
   * Prefixes of the names of properties, methods and accessors (of type
   * literals, interfaces and classes, constructor parameter properties
   * included) that are left mutable: they get no `readonly`, and their types
   * are not made readonly. A private name is matched with or after its `#`, so
   * both `mut_` and `#mut_` cover `#mut_x`. Of a named tuple member with such a prefix, only the type
   * is kept; the tuple is still made `readonly`.
   *
   * A type literal with a property, a method or an accessor of such a prefix is
   * not wrapped with `Readonly<...>`, which would make that member readonly
   * too; its other members are marked `readonly` one by one instead, and a
   * `Readonly<...>` written around it is taken off. It is wrapped as before
   * when it also has a member that cannot be marked `readonly` by itself (a
   * method signature or an accessor without such a prefix, or a property or
   * index signature not yet `readonly` that an ignore comment skips), or when
   * it is a member of a `Readonly<...>` intersection beside a type that may be
   * an array.
   *
   * @default ['mut_']
   */
  mutablePropertyPrefixes?: string[];

  /**
   * The output style used when making `Record<K, V>` readonly.
   *
   * - `"ReadonlyRecord"`: Uses the `ReadonlyRecord` type utility provided by
   *   `ts-type-forge` (as the `ts-type-forge/prefer-readonly-or-mutable-record`
   *   ESLint rule suggests). Occurrences of `Readonly<Record<K, V>>` are also
   *   unified to `ReadonlyRecord<K, V>`. How the name is brought into scope
   *   is set by `importStyle`.
   * - `"Readonly<Record>"`: Uses only built-in utility types
   *   (`Readonly<Record<K, V>>`). Occurrences of `ReadonlyRecord<K, V>` are
   *   also unified to `Readonly<Record<K, V>>`.
   *
   * Whichever style is selected, redundant wrappers such as
   * `Readonly<ReadonlyRecord<K, V>>` are normalized to that style as well.
   *
   * @default 'ReadonlyRecord'
   */
  recordStyle?: 'Readonly<Record>' | 'ReadonlyRecord';

  /**
   * How `ReadonlyRecord` is brought into scope with `recordStyle:
   * "ReadonlyRecord"` (the same choice as the `importStyle` option of
   * `eslint-plugin-ts-type-forge`).
   *
   * - `"named"`: When the transformer writes `ReadonlyRecord` into a file that
   *   does not mention the name yet, it also imports it — `import type {
   *   ReadonlyRecord } from 'ts-type-forge';`, merged into an existing named
   *   import of `ts-type-forge` where there is one. A file that already
   *   imports, declares or uses the name (as a global from
   *   `ts-type-forge/global`) is left to resolve it as before. A script (a
   *   file with no import or export), which an import would turn into a
   *   module, and a file whose top level declares the name as a value only,
   *   which an import could clash with, get `Readonly<Record<K, V>>` instead.
   * - `"global"`: Imports are never touched, so `ReadonlyRecord` has to be in
   *   scope already: globally via `ts-type-forge/global`, or by an import the
   *   caller writes itself (as when transforming a file one statement at a
   *   time, where each statement would otherwise get an import of its own).
   *
   * @default 'named'
   */
  importStyle?: 'global' | 'named';

  debug?: boolean;
}>;

type ReadonlyTransformerOptionsInternal = Readonly<{
  DeepReadonly: Readonly<{
    typeName: string;

    // removeAsPossible: 正規化後、 DeepReadonly の子ノードが typeLiteral かまたはその union or intersection であり、 それぞれの TypeLiteral がプリミティブ値のメンバーしか持たない場合。
    applyLevel: 'applyAggressively' | 'keep' | 'removeAsPossible';
  }>;

  ignoreEmptyObjectTypes: boolean;

  mutableVariablePrefixes: ISet<string>;

  mutableTypePrefixes: ISet<string>;

  mutablePropertyPrefixes: ISet<string>;

  recordStyle: 'Readonly<Record>' | 'ReadonlyRecord';

  importStyle: 'global' | 'named';

  debugPrint: (...args: readonly unknown[]) => void;
  replaceNode: (node: tsm.Node, newNodeText: string) => void;
}>;

const initialReadonlyContext: ReadonlyContext = {
  type: 'none',
  indexedAccessDepth: 0,
} as const;

/** Whether a type alias, interface or class name starts with a `mutableTypePrefixes` entry. */
const hasMutableTypeName = (
  name: string | undefined,
  options: ReadonlyTransformerOptionsInternal,
): boolean =>
  name !== undefined &&
  options.mutableTypePrefixes.some((p) => name.startsWith(p));

/**
 * A parameter property is a property of the class, as a `PropertyDeclaration`
 * is; any other parameter is a variable.
 */
const mutablePrefixesOfParameter = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  param: tsm.ParameterDeclaration,
  options: ReadonlyTransformerOptionsInternal,
): ISet<string> =>
  param.isParameterProperty()
    ? options.mutablePropertyPrefixes
    : options.mutableVariablePrefixes;

const transformNode = (
  node: tsm.Node,
  readonlyContext: ReadonlyContext,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  if (
    tsm.Node.isTypeNode(node) ||
    node.isKind(tsm.SyntaxKind.InterfaceDeclaration) ||
    node.isKind(tsm.SyntaxKind.ClassDeclaration)
  ) {
    options.debugPrint();

    options.debugPrint(`transformNode [${node.getKindName()}] `);

    options.debugPrint(node.getFullText());

    options.debugPrint({ readonlyContext });

    options.debugPrint();
  }

  if (hasDisableNextLineComment(node, TRANSFORMER_NAME)) {
    options.debugPrint('skipped by disable-next-line comment');

    return;
  }

  // check for mutableVariablePrefixes
  if (node.isKind(tsm.SyntaxKind.VariableDeclaration)) {
    const nodeName = node.getName();

    if (options.mutableVariablePrefixes.some((p) => nodeName.startsWith(p))) {
      // Skip conversion for variable declarations with ignored prefixes
      // Example: const mut_foo: string[] = []; -> remains as is, without appending `as const`
      options.debugPrint(
        'skipped variable declaration by mutableVariablePrefixes',
      );

      return;
    }

    // TODO: Support mutableVariablePrefixes in ArrayBindingPattern
    // if (ts.isArrayBindingPattern(nodeName)) {
    //   // for (const [i, el] of nodeName.elements.entries())
    // }

    // TODO: Support mutableVariablePrefixes in ObjectBindingPattern
    // if (ts.isObjectBindingPattern(nodeName)) {
    //   // for (const [i, el] of nodeName.elements.entries())
    // }
  }

  // Skip readonly conversion for function declarations with ignored prefixes
  // Example: function mut_foo() {} -> parameters and return types remain as is
  if (
    (node.isKind(tsm.SyntaxKind.FunctionDeclaration) ||
      node.isKind(tsm.SyntaxKind.FunctionExpression)) &&
    options.mutableVariablePrefixes.some(
      (p) => node.getName()?.startsWith(p) === true,
    )
  ) {
    return;
  }

  if (node.isKind(tsm.SyntaxKind.Parameter)) {
    const nodeName = node.getName();

    if (
      mutablePrefixesOfParameter(node, options).some((p) =>
        nodeName.startsWith(p),
      )
    ) {
      // Skip readonly conversion for parameters with mutable prefixes
      // Example: (mut_foo: string[]) => {} -> remains as is, without readonly conversion
      return;
    }

    // TODO: Support mutableVariablePrefixes in ArrayBindingPattern
    // if (ts.isArrayBindingPattern(nodeName)) {
    // }

    // TODO: Support mutableVariablePrefixes in ObjectBindingPattern
    // if (ts.isObjectBindingPattern(nodeName)) {
    // }
  }

  // Skip readonly conversion for type alias declarations with ignored prefixes
  // Example: type MutableFoo = number[]; -> remains as number[] without readonly
  if (
    node.isKind(tsm.SyntaxKind.TypeAliasDeclaration) &&
    hasMutableTypeName(node.getName(), options)
  ) {
    return;
  }

  if (node.isKind(tsm.SyntaxKind.TypeReference)) {
    if (readonlyContext.type === 'readonly') {
      throw new Error(
        'Invalid readonlyContext "readonly" passed to TypeReferenceNode',
      );
    }

    transformTypeReferenceNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.ArrayType)) {
    transformArrayTypeNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.TupleType)) {
    transformTupleTypeNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.RestType)) {
    transformRestTypeNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.TypeOperator)) {
    if (readonlyContext.type === 'readonly') {
      throw new Error(
        'Invalid readonlyContext "readonly" passed to TypeOperatorNode',
      );
    }

    transformTypeOperatorNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.TypeLiteral)) {
    if (readonlyContext.type === 'readonly') {
      throw new Error(
        'Invalid readonlyContext "readonly" passed to TypeLiteralNode',
      );
    }

    transformTypeLiteralNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.IndexedAccessType)) {
    transformIndexedAccessTypeNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.MappedType)) {
    if (readonlyContext.type === 'readonly') {
      throw new Error(
        'Invalid readonlyContext "readonly" passed to MappedTypeNode',
      );
    }

    transformMappedTypeNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.InterfaceDeclaration)) {
    // Skip readonly conversion for interface declarations with ignored prefixes
    // Example: interface MutableInterface {...} -> properties remain without readonly
    if (hasMutableTypeName(node.getName(), options)) {
      return;
    }

    transformInterfaceDeclarationNode(node, options);

    return;
  }

  // Example: const C = class MutableClass {...} -> properties remain without readonly
  if (
    node.isKind(tsm.SyntaxKind.ClassExpression) &&
    hasMutableTypeName(node.getName(), options)
  ) {
    return;
  }

  if (node.isKind(tsm.SyntaxKind.ClassDeclaration)) {
    // Skip readonly conversion for class declarations with ignored prefixes
    // Example: class MutableClass {...} -> properties remain without readonly
    if (hasMutableTypeName(node.getName(), options)) {
      return;
    }

    transformClassDeclarationNode(node, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.IntersectionType)) {
    if (readonlyContext.type === 'readonly') {
      throw new Error(
        'Invalid readonlyContext "readonly" passed to IntersectionTypeNode',
      );
    }

    transformIntersectionTypeNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.UnionType)) {
    if (readonlyContext.type === 'readonly') {
      throw new Error(
        'Invalid readonlyContext "readonly" passed to UnionTypeNode',
      );
    }

    transformUnionTypeNode(node, readonlyContext, options);

    return;
  }

  if (node.isKind(tsm.SyntaxKind.ParenthesizedType)) {
    // NOTE: readonlyContext を不変のままバケツリレーさせるためにこのケースも必要
    // The parentheses stay, redundant or not: a formatter takes them off.
    transformNode(node.getTypeNode(), readonlyContext, options);

    return;
  }

  for (const child of node.getChildren()) {
    transformNode(child, initialReadonlyContext, options);
  }
};

//
// Transformer implementation for each node type
//

/** Renders a readonly `Record<K, V>` in the configured record style. */
const readonlyRecordText = (
  keyText: string,
  valueText: string,
  options: ReadonlyTransformerOptionsInternal,
): string =>
  options.recordStyle === 'ReadonlyRecord'
    ? (`ReadonlyRecord<${keyText}, ${valueText}>` as const)
    : (`Readonly<Record<${keyText}, ${valueText}>>` as const);

/**
 * The comments in `[from, to)` of a source file, each followed by what keeps
 * the next token off it, and nothing else in that range — no token such as a
 * separator or a parenthesis, and no whitespace but the line break in front of a
 * comment that starts a line, which a `// transformer-ignore-next-line` needs.
 */
const commentsBetween = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  sourceFile: tsm.SourceFile,
  from: number,
  to: number,
): string => {
  if (to <= from) {
    return '';
  }

  const scanner = tsm.ts.createScanner(
    tsm.ts.ScriptTarget.Latest,
    false,
    tsm.ts.LanguageVariant.Standard,
    sourceFile.getFullText(),
    undefined,
    from,
    to - from,
  );

  const mut_comments: string[] = [];

  let mut_startsLine = false;

  while (scanner.scan() !== tsm.ts.SyntaxKind.EndOfFileToken) {
    const token = scanner.getToken();

    // A line comment runs to the end of the line, so it takes one along.
    const separator =
      token === tsm.ts.SyntaxKind.SingleLineCommentTrivia
        ? '\n'
        : token === tsm.ts.SyntaxKind.MultiLineCommentTrivia
          ? ' '
          : undefined;

    if (separator !== undefined) {
      const lineBreak =
        mut_startsLine && mut_comments.at(-1)?.endsWith('\n') !== true
          ? '\n'
          : '';

      mut_comments.push(
        `${lineBreak}${scanner.getTokenText()}${separator}` as const,
      );
    }

    mut_startsLine =
      token === tsm.ts.SyntaxKind.NewLineTrivia ||
      (mut_startsLine && token === tsm.ts.SyntaxKind.WhitespaceTrivia);
  }

  return mut_comments.join('');
};

/**
 * `text`, a type, for any place a type can stand. Two pairs of parentheses,
 * because one may not do: in front of the `=>` of an arrow function, whose
 * return type it then is, `(readonly [A, B])` reads as a parameter list.
 */
const inParentheses = (text: string): string => `((${text}))` as const;

/**
 * Whether `type` reads the same wherever a type can stand, with no parentheses
 * around it. Every other kind gets them, needed or not, so a kind missing here
 * costs a pair a formatter takes off, never a change of meaning. The list is no
 * more than what keeps the common members of a type that stays as it is from
 * being written back in parentheses on every run. One pair of parentheses is not
 * enough to be on it: `(A)`, moved in front of a `=>`, reads as a parameter list.
 */
const holdsTogether = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  type: tsm.TypeNode,
): boolean =>
  isAtomicTypeNode(type) ||
  (type.isKind(tsm.SyntaxKind.ParenthesizedType) &&
    type.getTypeNode().isKind(tsm.SyntaxKind.ParenthesizedType)) ||
  type.isKind(tsm.SyntaxKind.TypeReference) ||
  type.isKind(tsm.SyntaxKind.TypeLiteral) ||
  type.isKind(tsm.SyntaxKind.ArrayType) ||
  type.isKind(tsm.SyntaxKind.TupleType);

/**
 * The comments in `[from, to)`, a range around `type`, outside of it. Those in
 * front of `type` come last, so that a `// transformer-ignore-next-line` stays
 * right above it. One above the whole range does not reach past the others: a
 * `// ...` that follows `type` has no safe place behind it.
 */
const commentsAround = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  type: tsm.TypeNode,
  from: number,
  to: number,
): string => {
  const sourceFile = type.getSourceFile();

  return `${commentsBetween(sourceFile, type.getEnd(), to)}${commentsBetween(
    sourceFile,
    from,
    type.getStart(),
  )}` as const;
};

/**
 * `type` as the text that replaces `[from, to)`, a range that holds nothing else
 * but comments and the wrappers, parentheses and separators around `type`: these
 * go, and the comments stay, all in front of it, where the line break a `// ...`
 * ends with is harmless anywhere. In parentheses unless it `holdsTogether`, so
 * that what surrounds the range does not matter.
 */
const spliced = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  type: tsm.TypeNode,
  from: number,
  to: number,
): string =>
  `${commentsAround(type, from, to)}${
    holdsTogether(type) ? type.getText() : inParentheses(type.getText())
  }` as const;

/** `type`, written in place of the `wrapper` it stands in. See `spliced`. */
const inPlaceOf = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  wrapper: tsm.TypeNode,
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  type: tsm.TypeNode,
): string => spliced(type, wrapper.getStart(), wrapper.getEnd());

/**
 * `readonly T` for the array or tuple `T`, written in place of the `wrapper` it
 * stands in, or of `T` itself.
 */
const readonlyInPlaceOf = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  wrapper: tsm.TypeNode,
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  type: tsm.ArrayTypeNode | tsm.TupleTypeNode,
): string =>
  `${commentsAround(type, wrapper.getStart(), wrapper.getEnd())}${inParentheses(`readonly ${type.getText()}`)}` as const;

/**
 * The `index`-th type argument of `node` as written, with the comments after
 * it: those before the `,` that follows it, or before the `>` for the last.
 * They are trivia of that token, so `getFullText()` leaves them out, and a
 * replacement of `node` built from its arguments would drop them.
 */
const typeArgumentText = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeReferenceNode,
  index: number,
): string => {
  const typeArguments = node.getTypeArguments();

  const argument = typeArguments[index];

  if (argument === undefined) {
    return '';
  }

  const next = typeArguments[index + 1];

  const comments = commentsBetween(
    node.getSourceFile(),
    argument.getEnd(),
    // The `,` is the token right before the next argument's leading trivia.
    next === undefined ? node.getEnd() - 1 : next.getFullStart() - 1,
  );

  // The text it goes into supplies its own space, so the one in front would grow
  // on every run. A line break stays: a `// transformer-ignore-next-line` has to
  // start a line.
  const text = argument
    .getFullText()
    .trimEnd()
    .replace(/^[\t ]+/u, '');

  return comments === '' ? text : (`${text} ${comments}` as const);
};

/** `DeepReadonly<T>` |-> `T`, anything else |-> `undefined` */
const getDeepReadonlyTypeArg = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeNode,
  deepReadonlyTypeName: string,
): tsm.TypeNode | undefined => {
  if (!node.isKind(tsm.SyntaxKind.TypeReference)) {
    return undefined;
  }

  const typeName = node.getTypeName();

  const typeArguments = node.getTypeArguments();

  return typeName.isKind(tsm.SyntaxKind.Identifier) &&
    typeName.getText() === deepReadonlyTypeName &&
    Arr.isFixedLengthArray(1, typeArguments)
    ? typeArguments[0]
    : undefined;
};

const checkIfPropertyNameShouldBeIgnored = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  nameNode: tsm.PropertyName,
  options: ReadonlyTransformerOptionsInternal,
): boolean => {
  expectType<typeof nameNode, tsm.PropertyName>('=');

  expectType<
    tsm.PropertyName,
    | tsm.NumericLiteral
    | tsm.BigIntLiteral
    | tsm.NoSubstitutionTemplateLiteral
    | tsm.Identifier
    | tsm.StringLiteral
    | tsm.PrivateIdentifier
    | tsm.ComputedPropertyName // [`mut_x`]: number[]
  >('=');

  return (
    // mut_x: number[]
    (nameNode.isKind(tsm.SyntaxKind.Identifier) &&
      pipe(nameNode.getText()).map((nm) =>
        options.mutablePropertyPrefixes.some((p) => nm.startsWith(p)),
      ).value) ||
    // "mut_x": number[]
    (nameNode.isKind(tsm.SyntaxKind.StringLiteral) &&
      pipe(nameNode.getLiteralValue()).map((nm) =>
        options.mutablePropertyPrefixes.some((p) => nm.startsWith(p)),
      ).value) ||
    //  #memberName: number[] (class only), matched with or after its `#`
    (nameNode.isKind(tsm.SyntaxKind.PrivateIdentifier) &&
      pipe(nameNode.getText()).map((nm) =>
        options.mutablePropertyPrefixes.some(
          (p) => nm.startsWith(p) || nm.startsWith(`#${p}`),
        ),
      ).value) ||
    // ['mut_x']: number[], [`mut_x`]: number[]
    (nameNode.isKind(tsm.SyntaxKind.ComputedPropertyName) &&
      pipe(nameNode.getExpression()).map((exp) => {
        if (
          exp.isKind(tsm.SyntaxKind.StringLiteral) ||
          exp.isKind(tsm.SyntaxKind.NoSubstitutionTemplateLiteral)
        ) {
          const nm = exp.getLiteralValue();

          return options.mutablePropertyPrefixes.some((p) => nm.startsWith(p));
        }

        return false;
      }).value)
  );
};

/**
 * Whether `member` is a property typed `unique symbol`, which TypeScript
 * requires to be `readonly` itself (TS1330): `Readonly<...>` around its literal
 * does not do. Its literal is therefore left unwrapped where it can be (see
 * `isLeftUnwrapped`), and its own `readonly` is never taken off.
 */
const isUniqueSymbolProperty = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  member: tsm.TypeElementTypes,
): boolean => {
  if (!member.isKind(tsm.SyntaxKind.PropertySignature)) {
    return false;
  }

  const type = member.getTypeNode();

  if (type === undefined) {
    return false;
  }

  const unwrapped = removeParentheses(type);

  return (
    unwrapped.isKind(tsm.SyntaxKind.TypeOperator) &&
    unwrapped.getOperator() === tsm.SyntaxKind.UniqueKeyword
  );
};

/**
 * Whether a type literal is left without `Readonly<...>` and marked readonly
 * member by member, because it has a property, a method or an accessor of an
 * ignored prefix (`{ mut_x: X[] }`), which `transformMembers` leaves mutable
 * and `Readonly<T>` would not, or a property typed `unique symbol`, which has
 * to say `readonly` itself (see `isUniqueSymbolProperty`).
 *
 * It keeps its `Readonly<...>` when that would leave another member mutable,
 * since only a property or index signature can be marked `readonly` itself:
 *
 * - a method signature or an accessor, which `Readonly<T>` makes readonly too,
 *   unless its name has an ignored prefix as well;
 * - a property or index signature the ignore comment skips (as
 *   `transformMembers` does), which gets no `readonly` of its own, unless it
 *   is `readonly` already.
 */
const isLeftUnwrapped = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeLiteralNode,
  options: ReadonlyTransformerOptionsInternal,
): boolean => {
  const members = node.getMembers();

  const isMethodOrAccessor = (
    // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
    mb: tsm.TypeElementTypes,
  ): mb is
    | tsm.MethodSignature
    | tsm.GetAccessorDeclaration
    | tsm.SetAccessorDeclaration =>
    mb.isKind(tsm.SyntaxKind.MethodSignature) ||
    mb.isKind(tsm.SyntaxKind.GetAccessor) ||
    mb.isKind(tsm.SyntaxKind.SetAccessor);

  const isIgnoredMember = (
    // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
    mb: tsm.TypeElementTypes,
  ): boolean =>
    (mb.isKind(tsm.SyntaxKind.PropertySignature) || isMethodOrAccessor(mb)) &&
    checkIfPropertyNameShouldBeIgnored(mb.getNameNode(), options);

  const needsReadonlyWrapper = (
    // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
    mb: tsm.TypeElementTypes,
  ): boolean =>
    !isIgnoredMember(mb) &&
    (isMethodOrAccessor(mb) ||
      ((mb.isKind(tsm.SyntaxKind.PropertySignature) ||
        mb.isKind(tsm.SyntaxKind.IndexSignature)) &&
        !mb.hasModifier(tsm.SyntaxKind.ReadonlyKeyword) &&
        hasDisableNextLineComment(mb)));

  return (
    (members.some(isIgnoredMember) || members.some(isUniqueSymbolProperty)) &&
    !members.some(needsReadonlyWrapper)
  );
};

/** Whether `node`, or a parenthesized type around it, carries the ignore comment. */
const hasDisableNextLineCommentAround = (node: tsm.Node): boolean => {
  if (hasDisableNextLineComment(node, TRANSFORMER_NAME)) {
    return true;
  }

  const parent = node.getParent();

  return (
    parent?.isKind(tsm.SyntaxKind.ParenthesizedType) === true &&
    hasDisableNextLineCommentAround(parent)
  );
};

/**
 * Whether a type literal that is already wrapped, or would be merged into the
 * `Readonly<...>` of a union or intersection, is taken out of it. See
 * `isLeftUnwrapped`; in addition, the ignore comment leaves the literal where
 * it is, and taking `Readonly` off one with a call or construct signature would
 * bring back the signature it dropped.
 */
const takesOffReadonly = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeLiteralNode,
  options: ReadonlyTransformerOptionsInternal,
): boolean =>
  isLeftUnwrapped(node, options) &&
  !hasCallOrConstructSignature(node) &&
  !hasDisableNextLineCommentAround(node);

/**
 * - `tr(ReadonlyArray<E>) |-> readonly tr(E)[]`
 * - `tr(Readonly<Readonly<E>>) |-> Readonly<tr(E)>`
 * - `tr(DeepReadonly<Readonly<E>>) |-> DeepReadonly<tr(E)>`
 * - `tr(Readonly<number>) |-> number`
 * - `tr(Readonly<{ mut_x: X; y: Y }>) |-> { mut_x: X; readonly y: tr(Y) }` (see
 *   `isLeftUnwrapped`)
 * - `tr(Readonly<E[]>) |-> readonly tr(E)[]`
 * - `tr(Readonly<[E1, E2, E3]>) |-> readonly [tr(E1), tr(E2), tr(E3)]`
 * - `tr(Readonly<readonly E[]>) |-> readonly tr(E)[]`
 * - `tr(Readonly<readonly [E1, E2, E3]>) |-> readonly [tr(E1), tr(E2), tr(E3)]`
 * - `tr(Readonly<A | readonly E[]>) |-> Readonly<tr(A)> | readonly tr(E)[]>`
 * - `tr(Record<K, V>) |-> Readonly<Record<tr(K), tr(V)>>` (or
 *   `ReadonlyRecord<tr(K), tr(V)>`, depending on the `recordStyle` option;
 *   `Readonly<Record<K, V>>`, `ReadonlyRecord<K, V>` and
 *   `Readonly<ReadonlyRecord<K, V>>` are unified to the same style)
 */
const transformTypeReferenceNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeReferenceNode,
  readonlyContext: StrictExclude<
    ReadonlyContext,
    Readonly<{ type: 'readonly'; indexedAccessDepth: SafeUintWithSmallInt }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  const typeNameStr = node.getTypeName().getText();

  const typeArguments = node.getTypeArguments();

  // Array<T> / ReadonlyArray<T> to readonly T[]
  if (typeNameStr === 'Array' || typeNameStr === 'ReadonlyArray') {
    if (!Arr.isFixedLengthArray(1, typeArguments)) {
      throw new Error(
        `Unexpected number of type arguments "${typeArguments.length}" for ${typeNameStr}.`,
      );
    }

    // Recursive processing
    transformNode(
      typeArguments[0],
      {
        type: 'none',
        indexedAccessDepth: readonlyContext.indexedAccessDepth,
      },
      options,
    );

    const arrayText = `(${typeArgumentText(node, 0)})[]` as const;

    options.replaceNode(
      node,
      readonlyContext.type === 'DeepReadonly'
        ? arrayText
        : inParentheses(`readonly ${arrayText}`),
    );

    return;
  }

  // Set<T> to ReadonlySet<T>
  if (typeNameStr === 'Set') {
    if (!Arr.isFixedLengthArray(1, typeArguments)) {
      throw new Error(
        `Unexpected number of type arguments "${typeArguments.length}" for Set.`,
      );
    }

    // Recursive processing
    transformNode(
      typeArguments[0],
      {
        type: 'none',
        indexedAccessDepth: readonlyContext.indexedAccessDepth,
      },
      options,
    );

    options.replaceNode(node, `ReadonlySet<${typeArgumentText(node, 0)}>`);

    return;
  }

  // Map<T> to ReadonlyMap<T>
  if (typeNameStr === 'Map') {
    if (!Arr.isFixedLengthArray(2, typeArguments)) {
      throw new Error(
        `Unexpected number of type arguments "${typeArguments.length}" for Map.`,
      );
    }

    const nextReadonlyContextValue = nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'keep',
    });

    // Recursive processing
    for (const t of typeArguments) {
      transformNode(t, nextReadonlyContextValue, options);
    }

    options.replaceNode(
      node,
      `ReadonlyMap<${typeArgumentText(node, 0)}, ${typeArgumentText(node, 1)}>`,
    );

    return;
  }

  // Record<K, V> to ReadonlyRecord<K, V> / Readonly<Record<K, V>>
  if (typeNameStr === 'Record') {
    if (!Arr.isFixedLengthArray(2, typeArguments)) {
      throw new Error(
        `Unexpected number of type arguments "${typeArguments.length}" for Record.`,
      );
    }

    const nextReadonlyContextValue = nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'keep',
    });

    // Recursive processing
    for (const t of typeArguments) {
      transformNode(t, nextReadonlyContextValue, options);
    }

    // The bare Record is kept as is in the following cases:
    // - DeepReadonly<Record<K, V>> already applies readonly recursively.
    // - Readonly<Record<K, V>> is unified to the configured record style by
    //   the surrounding `Readonly` handler.
    // - Record<K, V>[I] does not need readonly, just like
    //   `Readonly<{ ... }>[I] -> { ... }[I]`.
    if (
      readonlyContext.type === 'none' &&
      readonlyContext.indexedAccessDepth === 0
    ) {
      options.replaceNode(
        node,
        readonlyRecordText(
          typeArgumentText(node, 0),
          typeArgumentText(node, 1),
          options,
        ),
      );
    }

    return;
  }

  // Unify ReadonlyRecord<K, V> to the configured record style
  if (typeNameStr === 'ReadonlyRecord') {
    if (!Arr.isFixedLengthArray(2, typeArguments)) {
      throw new Error(
        `Unexpected number of type arguments "${typeArguments.length}" for ReadonlyRecord.`,
      );
    }

    const nextReadonlyContextValue = nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'keep',
    });

    // Recursive processing
    for (const t of typeArguments) {
      transformNode(t, nextReadonlyContextValue, options);
    }

    const K = typeArgumentText(node, 0);

    const V = typeArgumentText(node, 1);

    const bareRecordText = `Record<${K}, ${V}>` as const;

    // Readonly<ReadonlyRecord<K, V>> -> Readonly<Record<K, V>>
    //   (the surrounding `Readonly` handler then unifies it to the configured
    //   record style, so the bare Record never survives into the output)
    if (
      readonlyContext.type === 'Readonly' &&
      readonlyContext.indexedAccessDepth === 0
    ) {
      options.replaceNode(node, bareRecordText);

      return;
    }

    if (options.recordStyle === 'Readonly<Record>') {
      // The ReadonlyRecord name is eliminated everywhere:
      // - DeepReadonly<ReadonlyRecord<K, V>> -> DeepReadonly<Record<K, V>>
      // - ReadonlyRecord<K, V>[I] -> Record<K, V>[I]
      //   (readonly is unnecessary under indexed access, as with
      //   Readonly<{ ... }>[I] -> { ... }[I])
      if (
        readonlyContext.type !== 'none' ||
        readonlyContext.indexedAccessDepth > 0
      ) {
        options.replaceNode(node, bareRecordText);

        return;
      }

      options.replaceNode(node, `Readonly<${bareRecordText}>`);

      return;
    }

    // With `recordStyle: "ReadonlyRecord"`, ReadonlyRecord is already the
    // configured style. It is deliberately kept even under DeepReadonly or an
    // indexed access — stripping it to the bare built-in `Record` there would
    // conflict with the `ts-type-forge/prefer-readonly-or-mutable-record`
    // ESLint rule.
    return;
  }

  // remove unnecessary `Readonly` wrapper or convert to readonly operator
  if (typeNameStr === 'Readonly') {
    if (!Arr.isFixedLengthArray(1, typeArguments)) {
      throw new Error(
        `Unexpected number of type arguments "${typeArguments.length}" for Readonly.`,
      );
    }

    // Read before the recursion, which may replace the node.
    const typeArgumentBefore = removeParentheses(typeArguments[0]);

    // Readonly<{ mut_x: X; y: Y }> -> { mut_x: X; readonly y: Y }
    // `Readonly` would make the property of an ignored prefix readonly too, so
    // it is taken off, and the literal is transformed where nothing wraps it,
    // which marks its other members readonly in place. See `takesOffReadonly`.
    const takesOffWrapper =
      readonlyContext.type !== 'DeepReadonly' &&
      readonlyContext.indexedAccessDepth === 0 &&
      typeArgumentBefore.isKind(tsm.SyntaxKind.TypeLiteral) &&
      takesOffReadonly(typeArgumentBefore, options);

    // Recursive processing
    transformNode(
      typeArguments[0],
      takesOffWrapper
        ? initialReadonlyContext
        : nextReadonlyContext({
            currentReadonlyContext: readonlyContext,
            nextReadonlyContextType: 'Readonly',
            indexedAccessDepthChange: 'keep',
          }),
      options,
    );

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const T = removeParentheses(node.getTypeArguments()[0]!);

    if (
      takesOffWrapper ||
      // DeepReadonly<Readonly<T>> -> DeepReadonly<T>
      readonlyContext.type === 'DeepReadonly' ||
      // Readonly<{ ... }>[I] -> { ... }[I]
      readonlyContext.indexedAccessDepth > 0 ||
      // Readonly<Readonly<{ mut_x: X }>> -> { mut_x: X } as well: the inner
      // `Readonly` has already been taken off the literal.
      (T.isKind(tsm.SyntaxKind.TypeLiteral) && takesOffReadonly(T, options)) ||
      // Readonly<Readonly<T>> -> Readonly<T>
      isReadonlyTypeReferenceNode(T) ||
      // Readonly<DeepReadonly<T>> -> DeepReadonly<T>
      getDeepReadonlyTypeArg(T, options.DeepReadonly.typeName) !== undefined ||
      // Readonly<number> -> number
      isAtomicTypeNode(T) ||
      // Readonly<readonly E[]> -> readonly E[]
      // Readonly<readonly [E1, E2, E3]> -> readonly [E1, E2, E3]
      isReadonlyTupleOrArrayTypeNode(T) ||
      // Readonly<A | B>, Readonly<A & B>: the union or intersection has already
      // put back under `Readonly` every member that still needs it.
      T.isKind(tsm.SyntaxKind.UnionType) ||
      T.isKind(tsm.SyntaxKind.IntersectionType)
    ) {
      options.replaceNode(node, inPlaceOf(node, T));

      return;
    }

    // Readonly<Record<K, V>> -> the configured record style
    // (`ReadonlyRecord<K, V>` or `Readonly<Record<K, V>>` as is)
    if (
      T.isKind(tsm.SyntaxKind.TypeReference) &&
      T.getTypeName().getText() === 'Record'
    ) {
      const recordTypeArguments = T.getTypeArguments();

      if (Arr.isFixedLengthArray(2, recordTypeArguments)) {
        options.replaceNode(
          node,
          `${commentsAround(T, node.getStart(), node.getEnd())}${readonlyRecordText(
            typeArgumentText(T, 0),
            typeArgumentText(T, 1),
            options,
          )}`,
        );

        return;
      }
    }

    // T = E[]
    // Readonly<E[]> -> readonly E[]
    //
    // T = [E1, E2, E3]
    // Readonly<[E1, E2, E3]> -> readonly [E1, E2, E3]
    if (
      T.isKind(tsm.SyntaxKind.ArrayType) ||
      T.isKind(tsm.SyntaxKind.TupleType)
    ) {
      options.replaceNode(node, readonlyInPlaceOf(node, T));

      return;
    }

    return;
  }

  // DeepReadonly
  if (typeNameStr === options.DeepReadonly.typeName) {
    if (!Arr.isFixedLengthArray(1, typeArguments)) {
      throw new Error(
        `Unexpected number of type arguments "${typeArguments.length}" for Readonly.`,
      );
    }

    // Recursive processing
    transformNode(
      typeArguments[0],
      nextReadonlyContext({
        currentReadonlyContext: readonlyContext,
        nextReadonlyContextType: 'DeepReadonly',
      }),
      options,
    );

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const T = removeParentheses(node.getTypeArguments()[0]!);

    if (
      // DeepReadonly<DeepReadonly<T>> -> DeepReadonly<T>
      readonlyContext.type === 'DeepReadonly' ||
      // DeepReadonly<number> -> number
      isAtomicTypeNode(T)
    ) {
      options.replaceNode(node, inPlaceOf(node, T));

      return;
    }

    // T = P[]
    // DeepReadonly<P[]> -> readonly P[] (for primitive type arrays, convert to readonly P[] form)
    // DeepReadonly<O[]> -> DeepReadonly<O[]> (for object type arrays, keep as is to recursively apply Readonly)
    // DeepReadonly<P[][]> -> DeepReadonly<P[][]>
    if (
      T.isKind(tsm.SyntaxKind.ArrayType) &&
      isAtomicTypeNode(removeParentheses(T.getElementTypeNode()))
    ) {
      options.replaceNode(node, readonlyInPlaceOf(node, T));

      return;
    }

    // T = [P1, P2, P3]
    // DeepReadonly<[P1, P2, P3]> -> readonly [P1, P2, P3]
    if (
      T.isKind(tsm.SyntaxKind.TupleType) &&
      T.getElements().every((el) => isAtomicTypeNode(removeParentheses(el)))
    ) {
      options.replaceNode(node, readonlyInPlaceOf(node, T));

      return;
    }

    return;
  }

  {
    const nextReadonlyContextValue = nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'keep',
    });

    // Recursive processing
    for (const t of node.getTypeArguments()) {
      transformNode(t, nextReadonlyContextValue, options);
    }
  }
};

/** `tr(E[]) |-> tr(E)[]` */
const transformArrayTypeNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.ArrayTypeNode,
  readonlyContext: ReadonlyContext,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  // Recursive processing
  transformNode(
    node.getElementTypeNode(),
    nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'decr',
    }),
    options,
  );

  switch (readonlyContext.type) {
    case 'DeepReadonly':
    case 'readonly':
      return; // remain tr(E)[] as is

    // Unnecessary `Readonly` wrapper will be remove in transformTypeReferenceNode
    case 'Readonly':
    case 'none':
      // Skip the `A[] extends B[] ? ...` union-distribution-guard idiom: adding
      // `readonly` there does not improve immutability and breaks the idiom.
      if (
        readonlyContext.indexedAccessDepth === 0 &&
        !isConditionalTypeDistributionGuard(node)
      ) {
        options.replaceNode(node, readonlyInPlaceOf(node, node));
      }
  }
};

/** `tr([E1, E2, E3])` |-> `[tr(E1), tr(E2), tr(E3)]` */
const transformTupleTypeNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TupleTypeNode,
  readonlyContext: ReadonlyContext,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  // Recursive processing
  {
    const nextReadonlyContextValue = nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'decr',
    });

    for (const el of node.getElements()) {
      if (el.isKind(tsm.SyntaxKind.NamedTupleMember)) {
        if (
          options.mutablePropertyPrefixes.every(
            (p) => !el.getName().startsWith(p),
          )
        ) {
          transformNode(el.getTypeNode(), nextReadonlyContextValue, options);
        }
      } else {
        transformNode(el, nextReadonlyContextValue, options);
      }
    }
  }

  switch (readonlyContext.type) {
    case 'DeepReadonly':
    case 'readonly':
      return; // remain tr(E)[] as is

    // Unnecessary `Readonly` wrapper will be remove in transformTypeReferenceNode
    case 'Readonly':
    case 'none':
      // Skip the `[A] extends [B] ? ...` union-distribution-guard idiom: adding
      // `readonly` there does not improve immutability and breaks the idiom.
      if (
        readonlyContext.indexedAccessDepth === 0 &&
        !isConditionalTypeDistributionGuard(node)
      ) {
        options.replaceNode(node, readonlyInPlaceOf(node, node));
      }
  }
};

/** `tr("...T")` |-> `...tr(T)` */
const transformRestTypeNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.RestTypeNode,
  readonlyContext: ReadonlyContext,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  // Recursive processing
  transformNode(
    node.getTypeNode() /* = T */,
    nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'decr',
    }),
    options,
  );

  const R = removeParentheses(node.getTypeNode());

  // `tr("...readonly E[]") |-> ...tr(E)[]`
  // `tr("...readonly [E1, E2]") |-> ...[tr(E1), tr(E2)]`
  if (!isReadonlyArrayTypeNode(R) && !isReadonlyTupleTypeNode(R)) {
    return;
  }

  options.replaceNode(
    node.getTypeNode(),
    inPlaceOf(
      node.getTypeNode(),
      R.getTypeNode(),
    ) /* = tr(E)[] or [tr(E1), tr(E2)] */,
  );
};

/**
 * - `readonly T[][] |-> readonly (readonly T[])[]`
 * - `keyof { a: number[] } |-> keyof Readonly<{ a: readonly number[] }>`
 */
const transformTypeOperatorNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeOperatorTypeNode,
  readonlyContext: StrictExclude<
    ReadonlyContext,
    Readonly<{ type: 'readonly'; indexedAccessDepth: SafeUintWithSmallInt }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  // `keyof T` and `unique symbol` are types of their own: nothing around them
  // makes the operator redundant as it does `readonly`, and neither
  // `DeepReadonly` nor an indexed access reaches the `T` of `keyof T`.
  if (node.getOperator() !== tsm.SyntaxKind.ReadonlyKeyword) {
    transformNode(node.getTypeNode(), initialReadonlyContext, options);

    return;
  }

  // Recursive processing
  transformNode(
    node.getTypeNode(),
    nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'readonly',
      indexedAccessDepthChange: 'decr',
    }),
    options,
  );

  switch (readonlyContext.type) {
    // DeepReadonly<readonly E[]> -> DeepReadonly<E[]>
    case 'DeepReadonly':
      options.replaceNode(node, inPlaceOf(node, node.getTypeNode()));

      return;

    case 'Readonly':
    case 'none':
      if (readonlyContext.indexedAccessDepth > 0) {
        options.replaceNode(node, inPlaceOf(node, node.getTypeNode()));
      }
  }
};

// `{ readonly member: V } |-> Readonly<{ member: V }>`
const transformTypeLiteralNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeLiteralNode,
  readonlyContext: StrictExclude<
    ReadonlyContext,
    Readonly<{ type: 'readonly'; indexedAccessDepth: SafeUintWithSmallInt }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  if (options.ignoreEmptyObjectTypes && Arr.isEmpty(node.getMembers())) {
    return;
  }

  // Whether this position is one where the literal is wrapped at all — a
  // context that already carries `Readonly` or `DeepReadonly` does it, and
  // inside an indexed access the modifier makes no difference to the result.
  const wrappingApplies =
    readonlyContext.type === 'none' && readonlyContext.indexedAccessDepth === 0;

  // A call or construct signature does not survive `Readonly<T>`, and a
  // property of an ignored prefix (`mut_`) must stay mutable, so a literal
  // carrying either is left unwrapped and marked readonly member by member
  // instead. See `hasCallOrConstructSignature` and `isLeftUnwrapped`.
  const skipWrapping =
    wrappingApplies &&
    (hasCallOrConstructSignature(node) || isLeftUnwrapped(node, options));

  // Recursive processing
  transformMembers(
    node.getMembers(),
    // A wrapper — the one added below, or the one the context already carries —
    // is what makes the members readonly, so an inner modifier would be
    // redundant. Without one, each member has to say so itself.
    skipWrapping ? 'add' : 'remove',
    nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'decr',
    }),
    options,
  );

  if (wrappingApplies && !skipWrapping) {
    // `{ readonly x: X, readonly y: Y } |-> Readonly<{ x: X, y: Y }>`
    options.replaceNode(node, `Readonly<${node.getText()}>`);
  }
};

/** `tr([A, B, C][I])` |-> `[tr(A), tr(B), tr(C)][I]` */
const transformIndexedAccessTypeNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.IndexedAccessTypeNode,
  readonlyContext: ReadonlyContext,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  // Recursive processing
  transformNode(
    node.getObjectTypeNode(),
    nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'none',
      indexedAccessDepthChange: 'incr',
    }),
    options,
  );

  transformNode(
    node.getIndexTypeNode() /* = I */,
    nextReadonlyContext({
      currentReadonlyContext: readonlyContext,
      nextReadonlyContextType: 'Readonly',
      indexedAccessDepthChange: 'decr',
    }),
    options,
  );
};

/**
 * - `{ [key in Obj]: V }` -> `Readonly<{ [key in Obj]: V }>`
 * - `{ -readonly [key in Obj]: V }` -> `Readonly<{ [key in Obj]: V }>`
 * - `{ readonly [key in Obj]: V }` -> `Readonly<{ [key in Obj]: V }>`
 * - `{ +readonly [key in Obj]: V }` -> `Readonly<{ [key in Obj]: V }>`
 */
const transformMappedTypeNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.MappedTypeNode,
  readonlyContext: StrictExclude<
    ReadonlyContext,
    Readonly<{ type: 'readonly'; indexedAccessDepth: SafeUintWithSmallInt }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  const typeNode = node.getTypeNode();

  if (typeNode !== undefined) {
    transformNode(
      typeNode,
      nextReadonlyContext({
        currentReadonlyContext: readonlyContext,
        nextReadonlyContextType: 'none',
        indexedAccessDepthChange: 'decr',
      }),
      options,
    );
  }

  const text = node.getText();

  const textStart = node.getStart();

  const readonlyToken = node.getReadonlyToken();

  // The text as written but for the `readonly` modifier, which runs to the `[`
  // (the token is the `+` or `-` in front of it, if it has one).
  const withoutModifier =
    readonlyToken === undefined
      ? text
      : (() => {
          const bracket = node.getTypeParameter().getFullStart() - 1;

          return `${text.slice(0, readonlyToken.getStart() - textStart)}${commentsBetween(
            node.getSourceFile(),
            readonlyToken.getEnd(),
            bracket,
          )}${text.slice(bracket - textStart)}` as const;
        })();

  // Don't wrap with Readonly if already readonly or unnecessary
  const result =
    readonlyContext.type === 'none' && readonlyContext.indexedAccessDepth === 0
      ? (`Readonly<${withoutModifier}>` as const)
      : withoutModifier;

  if (result !== text) {
    options.replaceNode(node, result);
  }
};

// Making interface members readonly
const transformInterfaceDeclarationNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.InterfaceDeclaration,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  for (const param of node.getTypeParameters()) {
    transformNode(param, initialReadonlyContext, options);
  }

  for (const n of node.getHeritageClauses()) {
    transformNode(n, initialReadonlyContext, options);
  }

  transformMembers(node.getMembers(), 'add', initialReadonlyContext, options);
};

const transformClassDeclarationNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.ClassDeclaration,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  for (const n of node.getTypeParameters()) {
    transformNode(n, initialReadonlyContext, options);
  }

  for (const n of node.getHeritageClauses()) {
    transformNode(n, initialReadonlyContext, options);
  }

  for (const mb of node.getMembers()) {
    if (hasDisableNextLineComment(mb)) {
      options.debugPrint('skipped member by disable-next-line comment');

      continue;
    }

    if (mb.isKind(tsm.SyntaxKind.PropertyDeclaration)) {
      if (!checkIfPropertyNameShouldBeIgnored(mb.getNameNode(), options)) {
        mb.setIsReadonly(true);

        const type = mb.getTypeNode();

        if (type !== undefined) {
          transformNode(type, initialReadonlyContext, options);
        }

        const initializer = mb.getInitializer();

        if (initializer !== undefined) {
          transformNode(initializer, initialReadonlyContext, options);
        }
      }

      continue;
    }

    // MethodDeclaration, GetAccessorDeclaration, SetAccessorDeclaration
    // Check if method name has ignored prefix (e.g., mut_)
    if (
      (mb.isKind(tsm.SyntaxKind.MethodDeclaration) ||
        mb.isKind(tsm.SyntaxKind.GetAccessor) ||
        mb.isKind(tsm.SyntaxKind.SetAccessor)) &&
      checkIfPropertyNameShouldBeIgnored(mb.getNameNode(), options)
    ) {
      options.debugPrint('skipped method by ignored prefix');

      continue;
    }

    transformNode(mb, initialReadonlyContext, options);
  }

  for (const mb of node.getChildrenOfKind(tsm.SyntaxKind.IndexSignature)) {
    transformIndexSignatureDeclaration(
      mb,
      'add',
      initialReadonlyContext,
      options,
    );
  }

  for (const ctor of node.getConstructors()) {
    for (const param of ctor.getParameters()) {
      transformConstructorParameter(param, options);
    }

    const body = ctor.getBody();

    if (body !== undefined) {
      transformNode(body, initialReadonlyContext, options);
    }
  }
};

const transformConstructorParameter = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  param: tsm.ParameterDeclaration,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  if (hasDisableNextLineComment(param)) {
    options.debugPrint(
      'skipped class constructor parameter by disable-next-line comment',
    );

    return;
  }

  const name = param.getName();

  if (
    mutablePrefixesOfParameter(param, options).some((p) => name.startsWith(p))
  ) {
    return;
  }

  // Check if parameter is a property declaration (public/protected/private)
  const scope = param.getScope();

  // public -> public readonly
  // protected -> protected readonly
  // private -> private readonly
  if (
    scope === tsm.Scope.Public ||
    scope === tsm.Scope.Protected ||
    scope === tsm.Scope.Private
  ) {
    param.setIsReadonly(true);
  }

  const type = param.getTypeNode();

  if (type !== undefined) {
    transformNode(type, initialReadonlyContext, options);
  }
};

/**
 * - `tr(A & B) -> tr(A) & tr(B)`
 * - `tr(Readonly<A> & Readonly<B>) -> Readonly<tr(A) & tr(B)>`, when `A` and `B`
 *   are type literals (see `isMergeableReadonlyTypeReferenceNode`)
 */
const transformIntersectionTypeNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.IntersectionTypeNode,
  readonlyContext: StrictExclude<
    ReadonlyContext,
    Readonly<{ type: 'readonly'; indexedAccessDepth: SafeUintWithSmallInt }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  transformUnionOrIntersectionTypeNodeImpl(node, readonlyContext, options, '&');
};

/**
 * - `tr(A | B) |-> tr(A) | tr(B)`
 * - `tr(Readonly<A> | Readonly<B>) |-> Readonly<tr(A) | tr(B)>`
 * - `tr(DeepReadonly<A> | DeepReadonly<B>) |-> DeepReadonly<tr(A) | tr(B)>`
 */
const transformUnionTypeNode = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.UnionTypeNode,
  readonlyContext: StrictExclude<
    ReadonlyContext,
    Readonly<{ type: 'readonly'; indexedAccessDepth: SafeUintWithSmallInt }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  transformUnionOrIntersectionTypeNodeImpl(node, readonlyContext, options, '|');
};

/**
 * - `tr(DeepReadonly<A> | B | DeepReadonly<C>) |-> DeepReadonly<A | C> | B`
 *
 * The merged member takes the place of the first `DeepReadonly` member.
 *
 * Only a union is merged, although `Readonly<A> & Readonly<B>` is merged into
 * `Readonly<A & B>`. The two differ in kind:
 *
 * - `Readonly` is a homomorphic mapped type, and over type literals
 *   `Readonly<A & B>` and `Readonly<A> & Readonly<B>` have the same properties
 *   with the same modifiers. That does not hold for an array `A`, so an
 *   intersection merges only `Readonly<T>` whose `T` is known to be a type
 *   literal; see `isMergeableReadonlyTypeReferenceNode`.
 * - `DeepReadonly` is a conditional type that picks a branch by what `T` is
 *   (primitive, function, Map, Set, array, object). It distributes over a union
 *   because each member is tested on its own, but an intersection is tested as
 *   a whole and matches every branch any one member matches: with
 *   `F = () => void`, `F & { x: number[] }` extends a function type because `F`
 *   does, so `DeepReadonly<F & { x: number[] }>` hits that branch and returns
 *   the intersection unchanged, leaving `x` mutable, while `DeepReadonly<F> &
 *   DeepReadonly<{ x: number[] }>` is `F & { readonly x: readonly number[] }`.
 *   The codemod cannot tell whether a type argument is such a member, so it
 *   merges no intersection.
 *
 * The test "premises of merging DeepReadonly members" pins both facts against
 * ts-type-forge's `DeepReadonly`.
 */
const mergeDeepReadonlyUnionMembers = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  nodes: readonly tsm.TypeNode[],
  deepReadonlyTypeName: string,

  { memberText, argumentTexts }: MemberTexts,
): readonly string[] | undefined => {
  const typeArgsOfDeepReadonly = nodes.map((n) =>
    getDeepReadonlyTypeArg(n, deepReadonlyTypeName),
  );

  if (typeArgsOfDeepReadonly.filter((t) => t !== undefined).length < 2) {
    return undefined;
  }

  const firstIndex = typeArgsOfDeepReadonly.findIndex((t) => t !== undefined);

  // A member's comments move inside, onto its type argument:
  // `/** a */ DeepReadonly<A> | /** b */ DeepReadonly<B>`
  // -> `DeepReadonly</** a */ A | /** b */ B>`
  const merged = nodes.flatMap((n, i) => {
    const t = typeArgsOfDeepReadonly[i];

    return t === undefined ? [] : argumentTexts(n, t);
  });

  return nodes.flatMap((n, i) =>
    typeArgsOfDeepReadonly[i] === undefined
      ? [memberText(n)]
      : i === firstIndex
        ? [`${deepReadonlyTypeName}<${merged.join(' | ')}>`]
        : [],
  );
};

/** Whether `node` is the type argument of `Readonly<...>`, parentheses aside. */
const isTypeArgumentOfReadonly = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeNode,
): boolean => {
  const parent = node.getParent();

  return (
    parent !== undefined &&
    (parent.isKind(tsm.SyntaxKind.ParenthesizedType)
      ? isTypeArgumentOfReadonly(parent)
      : isReadonlyTypeReferenceNode(parent))
  );
};

/** `node`, or the outermost of the parentheses written around it. */
const outermostParenthesizedType = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.TypeNode,
): tsm.TypeNode => {
  const parent = node.getParent();

  return parent?.isKind(tsm.SyntaxKind.ParenthesizedType) === true
    ? outermostParenthesizedType(parent)
    : node;
};

/** How a member of a union or intersection goes into the list that replaces it. */
type MemberTexts = Readonly<{
  /** The member as it stands, parentheses and the comments inside them included. */
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  memberText: (member: tsm.TypeNode) => string;

  /**
   * `argument`, the type argument of `member`, to be merged with that of other
   * members: its own members, if it is a list with the same operator
   * (`Readonly<A | B> | Readonly<C>` -> `Readonly<A | B | C>`).
   */
  argumentTexts: (
    // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
    member: tsm.TypeNode,
    // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
    argument: tsm.TypeNode,
  ) => readonly string[];
}>;

/**
 * Each text comes with the comments in front of it, which the replacement of the
 * whole list would otherwise drop.
 *
 * `replaceWithText` overwrites a node from its `getStart()`, so whatever lies
 * in front of that stays in the file by itself. With no leading `|` / `&`, the
 * first member starts there too, and its comments are the type's: repeating
 * them in the replacement would copy them once per run. Every other member has
 * a separator in front of it, and a comment before the separator goes with the
 * member after it, like the comments after the separator.
 */
const memberTextsOf = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  list: tsm.IntersectionTypeNode | tsm.UnionTypeNode,
): MemberTexts => {
  // `member` may stand in parentheses, and then the range it gives covers them.
  const startOf = (
    // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
    member: tsm.TypeNode,
  ): number =>
    list
      .getTypeNodes()
      .findLast((m) => m.getEnd() <= member.getStart())
      ?.getEnd() ?? list.getStart();

  return {
    memberText: (member) => {
      const written = outermostParenthesizedType(member);

      return spliced(written, startOf(written), written.getEnd());
    },

    argumentTexts: (member, argument) => {
      const T = removeParentheses(argument);

      const types =
        (T.isKind(tsm.SyntaxKind.UnionType) ||
          T.isKind(tsm.SyntaxKind.IntersectionType)) &&
        T.getKind() === list.getKind()
          ? T.getTypeNodes()
          : ([T] as const);

      return types.map((t, i) =>
        spliced(
          t,
          types[i - 1]?.getEnd() ?? startOf(member),
          i === types.length - 1
            ? outermostParenthesizedType(member).getEnd()
            : t.getEnd(),
        ),
      );
    },
  };
};

const transformUnionOrIntersectionTypeNodeImpl = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.IntersectionTypeNode | tsm.UnionTypeNode,
  readonlyContext: StrictExclude<
    ReadonlyContext,
    Readonly<{ type: 'readonly'; indexedAccessDepth: SafeUintWithSmallInt }>
  >,
  options: ReadonlyTransformerOptionsInternal,
  operator: '&' | '|',
): void => {
  const nextReadonlyContextValue = nextReadonlyContext({
    currentReadonlyContext: readonlyContext,
    nextReadonlyContextType: 'none',
    indexedAccessDepthChange: 'keep',
  });

  // Recursive processing
  for (const n of node.getTypeNodes() /* = [A, B] */) {
    transformNode(n, nextReadonlyContextValue, options);
  }

  const newTypes = node.getTypeNodes();

  const memberTexts = memberTextsOf(node);

  const { memberText, argumentTexts } = memberTexts;

  // Whether a type literal member is wrapped at all; under `DeepReadonly` or an
  // indexed access none is.
  const wrapsTypeLiterals =
    nextReadonlyContextValue.type !== 'DeepReadonly' &&
    nextReadonlyContextValue.indexedAccessDepth === 0;

  // `Readonly<A & { b: B }>`: `A` stays under the `Readonly`, which the handler
  // of `Readonly` then takes off as redundant.
  const underReadonly =
    readonlyContext.type === 'Readonly' &&
    readonlyContext.indexedAccessDepth === 0 &&
    isTypeArgumentOfReadonly(node);

  const { primitives, arraysAndTuples, typeLiterals, others } =
    groupUnionIntersectionTypes(newTypes, {
      operator,
      underReadonly,
      deepReadonlyTypeName: options.DeepReadonly.typeName,
      keptUnwrapped: (t) => wrapsTypeLiterals && takesOffReadonly(t, options),
    });

  options.debugPrint({ primitives, arraysAndTuples, typeLiterals, others });

  // Separate empty type literals from non-empty ones when ignoreEmptyObjectTypes is true
  const isEmptyTypeLiteral = (
    // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
    n: tsm.TypeNode,
  ): boolean =>
    n.isKind(tsm.SyntaxKind.TypeLiteral) && Arr.isEmpty(n.getMembers());

  const nonEmptyTypeLiterals =
    typeLiterals === undefined
      ? undefined
      : options.ignoreEmptyObjectTypes
        ? typeLiterals.nodes.filter((n) => !isEmptyTypeLiteral(n))
        : typeLiterals.nodes;

  const emptyTypeLiterals =
    typeLiterals === undefined || !options.ignoreEmptyObjectTypes
      ? undefined
      : typeLiterals.nodes.filter(isEmptyTypeLiteral);

  // A `Readonly<...>` that is the only one stays as it is.
  const wrapsIntoOne =
    wrapsTypeLiterals &&
    nonEmptyTypeLiterals !== undefined &&
    (Arr.isMinLengthArray(2, nonEmptyTypeLiterals) ||
      nonEmptyTypeLiterals.some(
        (n) => !isMergeableReadonlyTypeReferenceNode(n, operator),
      ));

  const typeLiteralTexts: readonly string[] =
    nonEmptyTypeLiterals === undefined
      ? ([] as const)
      : wrapsIntoOne
        ? ([
            `Readonly<${nonEmptyTypeLiterals
              .flatMap((n) =>
                isMergeableReadonlyTypeReferenceNode(n, operator)
                  ? argumentTexts(n, n.getTypeArguments()[0])
                  : // A type literal, or a member kept under `Readonly`; see
                    // `underReadonly`
                    [memberText(n)],
              )
              .join(` ${operator} `)}>`,
          ] as const)
        : nonEmptyTypeLiterals.map(memberText);

  // `&` is deliberately not merged, unlike `Readonly<A> & Readonly<B>` above.
  // See `mergeDeepReadonlyUnionMembers` for why.
  const mergedOthers =
    others === undefined || operator === '&'
      ? undefined
      : mergeDeepReadonlyUnionMembers(
          others.nodes,
          options.DeepReadonly.typeName,
          memberTexts,
        );

  // With nothing to merge or wrap, the list is left as written, its order,
  // layout and comments included. A list of one member is still written as that
  // member, without its leading operator: the handler of a `Readonly` around it
  // reads the member, not the list.
  if (
    !wrapsIntoOne &&
    mergedOthers === undefined &&
    Arr.isMinLengthArray(2, newTypes)
  ) {
    return;
  }

  // Sort by first occurrence (preserving the original union order as much as possible)
  const sorted: readonly string[] = [
    mapNullable(
      primitives,
      (a) => [a.nodes.map(memberText), a.firstPosition] as const,
    ),
    mapNullable(
      arraysAndTuples,
      (a) => [a.nodes.map(memberText), a.firstPosition] as const,
    ),
    nonEmptyTypeLiterals !== undefined && Arr.isNonEmpty(nonEmptyTypeLiterals)
      ? mapNullable(
          typeLiterals,
          (a) => [typeLiteralTexts, a.firstPosition] as const,
        )
      : undefined,
    emptyTypeLiterals !== undefined && Arr.isNonEmpty(emptyTypeLiterals)
      ? mapNullable(
          typeLiterals,
          (a) =>
            [
              emptyTypeLiterals.map(memberText),
              // Use a position after non-empty type literals if they exist
              a.firstPosition +
                (nonEmptyTypeLiterals !== undefined &&
                Arr.isNonEmpty(nonEmptyTypeLiterals)
                  ? 0.5
                  : 0),
            ] as const,
        )
      : undefined,
    mapNullable(
      others,
      (a) =>
        [mergedOthers ?? a.nodes.map(memberText), a.firstPosition] as const,
    ),
  ]
    .filter((x) => x !== undefined)
    .toSorted((a, b) => a[1] - b[1])
    .flatMap((a) => a[0]);

  // Readonly<number & { x: X } & { y: Y } & readonly E[]>
  // -> number & readonly E[] & Readonly<{ x: X } & { y: Y }>

  // Readonly<number | { x: X } | { y: Y } | readonly E[]>
  // -> number | readonly E[] | Readonly<{ x: X } | { y: Y }>

  // No parentheses around the whole: it takes the place of a list of the same
  // operator.
  options.replaceNode(node, sorted.join(` ${operator} `));
};

/**
 * `tr(["member1: V1", "member2: V2", "member3: V3"])`
 *
 * -> `["member1: tr(V1)", "member2: tr(V2)", "member3: tr(V3)"]`
 */
const transformMembers = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  members: readonly tsm.TypeElementTypes[],
  readonlyModifier: 'add' | 'remove',
  readonlyContext: StrictExtract<
    ReadonlyContext,
    Readonly<{
      type: 'DeepReadonly' | 'none';
      indexedAccessDepth: SafeUintWithSmallInt;
    }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  for (const mb of members) {
    if (hasDisableNextLineComment(mb)) {
      options.debugPrint('skipped by member disable-next-line comment');

      continue;
    }

    if (mb.isKind(tsm.SyntaxKind.PropertySignature)) {
      if (!checkIfPropertyNameShouldBeIgnored(mb.getNameNode(), options)) {
        transformPropertySignature(
          mb,
          readonlyModifier,
          readonlyContext,
          options,
        );
      }

      continue;
    }

    // A method or an accessor of an ignored prefix is left as written, as in a
    // class.
    if (
      (mb.isKind(tsm.SyntaxKind.MethodSignature) ||
        mb.isKind(tsm.SyntaxKind.GetAccessor) ||
        mb.isKind(tsm.SyntaxKind.SetAccessor)) &&
      checkIfPropertyNameShouldBeIgnored(mb.getNameNode(), options)
    ) {
      continue;
    }

    if (mb.isKind(tsm.SyntaxKind.IndexSignature)) {
      transformIndexSignatureDeclaration(
        mb,
        readonlyModifier,
        readonlyContext,
        options,
      );

      continue;
    }

    transformNode(mb, readonlyContext, options);
  }
};

const transformPropertySignature = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.PropertySignature,
  readonlyModifier: 'add' | 'remove',
  readonlyContext: StrictExtract<
    ReadonlyContext,
    Readonly<{
      type: 'DeepReadonly' | 'none';
      indexedAccessDepth: SafeUintWithSmallInt;
    }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  if (isUniqueSymbolProperty(node)) {
    // TS1330: it stays `readonly` whatever wraps its literal.
    node.setIsReadonly(true);
  } else if (
    readonlyModifier === 'remove' ||
    readonlyContext.type === 'DeepReadonly'
  ) {
    node.setIsReadonly(false);
  } else {
    node.setIsReadonly(true);
  }

  {
    const type = node.getTypeNode();

    if (type !== undefined) {
      transformNode(type, readonlyContext, options);
    }
  }
};

const transformIndexSignatureDeclaration = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: tsm.IndexSignatureDeclaration,
  readonlyModifier: 'add' | 'remove',
  readonlyContext: StrictExtract<
    ReadonlyContext,
    Readonly<{
      type: 'DeepReadonly' | 'none';
      indexedAccessDepth: SafeUintWithSmallInt;
    }>
  >,
  options: ReadonlyTransformerOptionsInternal,
): void => {
  if (hasDisableNextLineComment(node, TRANSFORMER_NAME)) {
    options.debugPrint('skipped index signature by disable-next-line comment');

    return;
  }

  if (
    readonlyModifier === 'remove' ||
    readonlyContext.type === 'DeepReadonly'
  ) {
    // node.setIsReadonly(false);
    node.toggleModifier('readonly', false);
  } else {
    node.toggleModifier('readonly', true);
    // node.setIsReadonly(true);
  }

  {
    const key = node.getKeyTypeNode();

    transformNode(key, readonlyContext, options);
  }

  {
    const ret = node.getReturnTypeNode();

    if (ret !== undefined) {
      transformNode(ret, readonlyContext, options);
    }
  }
};
