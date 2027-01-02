# Next major

- Remove `shouldAvoidParenthesesForReadonly` and `unwrapReadonlyTypeArgText`.

    Helpers of `convertToReadonlyTransformer` that it no longer uses. The first
    kept `(readonly [A, B])` out of a type predicate, where a `=>` after it
    makes it a parameter list; write two pairs of parentheses,
    `((readonly [A, B]))`, which are read right there and in a return type too.
    Write `wrapWithParentheses(node.getTypeArguments()[0].getFullText())` in
    place of the second.
