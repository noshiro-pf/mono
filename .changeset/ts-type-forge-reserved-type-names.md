---
'eslint-plugin-ts-type-forge': minor
---

Adds `no-reserved-type-name`, on in the `recommended` preset: it reports a
binding of a name the plugin's fixes write (`MutableRecord`, `StrictOmit`,
`NonEmptyTuple`, …) to anything but that ts-type-forge type, at any level. The
fixes and suggestions that would write such a name now stay out of the whole
file while one exists, instead of checking only the scopes around the node, so a
later rename of that binding cannot carry the written name along.
