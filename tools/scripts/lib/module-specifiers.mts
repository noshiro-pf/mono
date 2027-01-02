import * as ts from 'typescript';
import { isImportCallee } from './runtime-specifiers.mjs';
import { skipExpressionWrappers } from './ts-expression-wrappers.mjs';

/**
 * The specifiers a module's text names, in the order written, type-only ones
 * included: of `import … from`, `import '…'`, `export … from`, `import x =
 * require('…')`, an `import('…')` type, `import()` and `require()` of a string
 * literal, and, in a module, the `declare module '…'` that augments another.
 * What a module loads at run time alone is `runtimeImportSpecifiers`' to say.
 *
 * It reads the syntax tree because `ts.preProcessFile` leaves out `export * as
 * ns from '…'`, which is how a library names a namespace of its own.
 */
export const moduleSpecifiersOf = (
  source: string,
  fileName: string = 'module.mts',
): readonly string[] => {
  // The name's extension picks how it is parsed: JSX in a `.tsx` or `.jsx`.
  const sourceFile = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
  );

  const isModule = ts.isExternalModule(sourceFile);

  const mut_specifiers: string[] = [];

  const visit = (node: ts.Node): void => {
    const specifier =
      // In a script, `declare module '…'` declares the module instead.
      isModule && ts.isModuleDeclaration(node)
        ? node.name
        : specifierNodeOf(node);

    const literal =
      specifier === undefined ? undefined : skipExpressionWrappers(specifier);

    if (literal !== undefined && ts.isStringLiteralLike(literal)) {
      mut_specifiers.push(literal.text);
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);

  return mut_specifiers;
};

/** The expression or type that names the module `node` imports. */
const specifierNodeOf = (node: ts.Node): ts.Node | undefined => {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    return node.moduleSpecifier;
  }

  if (ts.isExternalModuleReference(node)) {
    return node.expression;
  }

  if (ts.isImportTypeNode(node)) {
    return ts.isLiteralTypeNode(node.argument)
      ? node.argument.literal
      : undefined;
  }

  return ts.isCallExpression(node) && isImportCallee(node.expression)
    ? node.arguments[0]
    : undefined;
};
