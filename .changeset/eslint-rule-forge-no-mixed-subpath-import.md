---
'eslint-rule-forge': minor
---

Add `createNoMixedSubpathImport({ moduleName, namespaceSubpaths })`, which
builds a rule that reports an export of a module that is also the namespace of a
subpath (`import { Arr } from 'ts-data-forge'`) in a file that imports from one
of the subpaths.

Add `importsValueFrom(program, moduleName)`: whether a file imports a value from
a module, rather than types alone or nothing.

Fix `buildNamedImportFix` where code with a comment in it follows the directive
prologue on its line (`'use client'; f(/* c */ 0);`): the import was inserted
after that comment, inside the code.
