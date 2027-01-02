---
'eslint-plugin-ts-data-forge': minor
'eslint-config-typed': minor
---

Add `ts-data-forge/no-mixed-subpath-import`, on in `recommended` and in
`eslint-config-typed`: in a file that imports from `ts-data-forge/array` or
`ts-data-forge/number`, it reports `Arr` and `Num` taken from `ts-data-forge`
itself, by name or through `import * as ns`. esbuild keeps the whole of a
namespace imported that way, which is what the subpath import is there to avoid.
The fix imports a name from its subpath where that leaves its uses as they are;
the README says when there is none.
