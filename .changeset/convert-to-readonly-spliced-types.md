---
'ts-codemod-lib': patch
---

`convertToReadonlyTransformer` keeps `keyof` and `unique symbol` inside `DeepReadonly<...>` and the object of an indexed access (`DeepReadonly<{ key: keyof A }>` became `DeepReadonly<{ key: A }>`), no longer writes `| |` for a union with a leading `|` it merges into the one around it, and puts a type it takes out of a redundant `Readonly` or `DeepReadonly` in parentheses where the type around it needs them, instead of throwing (`DeepReadonly<{ items: DeepReadonly<A | B>[] }>`).
