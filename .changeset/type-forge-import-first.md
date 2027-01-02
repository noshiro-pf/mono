---
'ts-codemod-lib': patch
---

`ensureTsTypeForgeTypeImport`, and the transformers that use it, add a name to an existing import of `ts-type-forge` right after its `{`, whatever the import's layout, and leave the order and the lines to a formatter.
