---
'eslint-plugin-ts-type-forge': patch
---

`prefer-canonical-length-constrained-tuple` withholds its rewrite where the cycle runs through another block of the same `namespace`, `declare module` or `declare global`, which TypeScript merges, through a namespace beside a type, variable or import of its name, or through a script's own declaration read off `globalThis` or `window`: the fix made the type circular there (TS2456). It rewrites a tuple of a mapped type's key again (`{ [K in 'a' | 'b']: readonly [K, K] }`).
