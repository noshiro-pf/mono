---
'eslint-plugin-synstate-dom-a11y': major
---

The `synstate-dom` peer dependency moves to the rebuilt synstate-dom, which takes the rebuilt synstate as its own peer dependency. A project that uses this plugin updates synstate-dom, and synstate with it, as [Changes from synstate-dom 0.13](https://noshiro-pf.github.io/mono/synstate-dom/background/changes-from-synstate-dom/) describes; the rules read `constant(x)` and synstate-dom's attribute names as before.
