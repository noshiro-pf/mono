---
'eslint-config-typed': minor
---

Type the rule and the options typescript-eslint 8.76 adds, and turn the new `no-unsafe-class-instance-assignment` on: it reports a value used where a class instance is expected that was not made by that class, such as an object literal typed as a `Date`. Code built on a library whose classes extend mixins, as ts-morph's do, can get a report at most uses and may want it off for those files. `strict-boolean-expressions` names its new `allowEnum` at the default, `false`, beside its other options.
