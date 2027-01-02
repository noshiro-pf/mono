---
'eslint-plugin-ts-data-forge': patch
---

`prefer-as-int` offers its rewrite as a suggestion rather than a fix where the type the cast names does not resolve, since the rule cannot tell there whether the call would be typed narrower than the cast. A cast to `Int8` or `Uint8`, whose functions are never typed narrower, is still fixed.
