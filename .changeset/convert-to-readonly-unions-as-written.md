---
'ts-codemod-lib': patch
---

`convertToReadonlyTransformer` leaves a union or intersection as written when it has nothing in it to merge or wrap.
