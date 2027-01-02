import * as tsm from 'ts-morph';

/**
 * Whether `node` is the type of a type predicate (`x is T`).
 *
 * @deprecated What one pair of parentheses changes is a type in front of a `=>`,
 *   where `(readonly [A, B])` or `(A)` reads as a parameter list, in a return
 *   type as much as in a type predicate, and two pairs of them are read right
 *   everywhere. Nothing in the library uses this any more; the next major
 *   removes it.
 * @param node - The type node to check
 * @returns true if the parent of `node` is a type predicate
 */
export const shouldAvoidParenthesesForReadonly = (node: tsm.Node): boolean =>
  node.getParent()?.isKind(tsm.SyntaxKind.TypePredicate) ?? false;
