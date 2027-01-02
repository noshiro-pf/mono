---
'eslint-config-typed': patch
---

`import-x/newline-after-import` is off: `@stylistic/padding-line-between-statements` already asks for the blank line after the last import, so the same line was reported by both. Wherever `@stylistic/padding-line-between-statements` does not run, that blank line is no longer asked for either: in `index.*` files, for which `eslintConfigForTypeScript` turns it off, where a config override or an `eslint-disable` comment turns it off, and in a config that leaves out `eslintStylisticRules`. An `eslint-disable` comment that names `import-x/newline-after-import` is now reported as unused: drop the name, or name `@stylistic/padding-line-between-statements` where that rule reports the line.
