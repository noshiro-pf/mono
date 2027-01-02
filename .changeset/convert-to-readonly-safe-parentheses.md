---
'ts-codemod-lib': patch
---

`convertToReadonlyTransformer` puts a type it moves in parentheses unless the type reads the same anywhere, and leaves the redundant ones, its own and the author's, to a formatter. This fixes output that did not parse (`| |` from a union with a leading `|`) and inputs it threw on (`DeepReadonly<{ items: DeepReadonly<A | B>[] }>`, and a tuple as the return type of an arrow function, `(): [A, B] => x`). It also keeps `keyof` and `unique symbol` inside `DeepReadonly<...>` and the object of an indexed access (`DeepReadonly<{ key: keyof A }>` became `DeepReadonly<{ key: A }>`), keeps a comment in front of the `>` of a wrapper it takes off, keeps a `// transformer-ignore-next-line` on the line above the type it is for when it moves the two, leaves a mapped type as written but for its `readonly` modifier, and no longer adds a space to the second argument of `Record` on every run.

`shouldAvoidParenthesesForReadonly` and `unwrapReadonlyTypeArgText`, which the transformer no longer uses, are deprecated; the next major removes them. In place of the first, write a `readonly` type in two pairs of parentheses, `((readonly [A, B]))`, which are read right in a type predicate and everywhere else; in place of the second, write `wrapWithParentheses(node.getTypeArguments()[0].getFullText())`.
