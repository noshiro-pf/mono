---
'eslint-plugin-ts-data-forge': patch
'eslint-plugin-ts-std-forge': patch
---

The list of exports that ts-data-forge re-exports from ts-std-forge takes in `Exact`, `ExactBase`, `HasKeyExactReturnType`, `IsExact` and `pickExact`, so the rules read and write them through either package's import, as they do the other shared exports.
