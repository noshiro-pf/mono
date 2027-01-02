import type { ReadonlyTypeReferenceNode } from './is-readonly-node.mjs';
import { wrapWithParentheses } from './wrap-with-parentheses.mjs';

/**
 * The text of `T` in `Readonly<T>`, in parentheses.
 *
 * @deprecated Nothing in the library uses this any more; the next major removes
 *   it. Write `wrapWithParentheses(node.getTypeArguments()[0].getFullText())`.
 */
export const unwrapReadonlyTypeArgText = (
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types
  node: ReadonlyTypeReferenceNode,
): string => wrapWithParentheses(node.getTypeArguments()[0].getFullText());
