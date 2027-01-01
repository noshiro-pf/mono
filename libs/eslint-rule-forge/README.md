# eslint-rule-forge

Helpers for writing [typescript-eslint](https://typescript-eslint.io/) rules
that are hard to fool: they see through type wrappers and parentheses, and
resolve what a file imports however it is written.

A rule that matches `Number(x)` but not `(Number as NumberConstructor)(x)` has
a hole a wrapper slips through, and one that asks the type of `x as string`
trusts a claim the checker never verified. These are the helpers the
`eslint-plugin-ts-*` packages and `eslint-config-typed` share for that, in one
place, so that a fix to one of them reaches every rule.

## Installation

```sh
npm install eslint-rule-forge
```

`@typescript-eslint/utils` comes with it; `eslint` and `typescript` are peer
dependencies.

## Type wrappers

`x as T`, `x!`, `x satisfies T` and `<T>x` change a type and never a value.

| Helper                  | What it gives                                                                                                         |
| :---------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `isTypeWrapper`         | whether a node is one of the four                                                                                     |
| `skipTypeWrappers`      | the expression inside every wrapper around a node: judge syntax on this                                               |
| `outermostTypeWrapper`  | the node with every wrapper around it: where its value ends up (a call's argument, a member's object)                 |
| `isCallee`              | whether a node is what a call calls, through the wrappers and an optional chain around it                             |
| `typeWrapperLayers`     | the node and every expression inside its wrappers, outermost first: ask types of each                                 |
| `TypeWrapper`           | the four node types                                                                                                   |
| `isIdentifierNamed`     | whether a node, read through its wrappers, is the identifier of a given name                                          |
| `typeHoldsAtEveryLayer` | whether a check holds of the type at every layer, `false` without type information                                    |
| `typeHoldsAtSomeLayer`  | whether a check holds of the type at some layer, `false` without type information: what the value may be under a cast |

All of them but `typeHoldsAtEveryLayer` and `typeHoldsAtSomeLayer` take a
readonly (`DeepReadonly<TSESTree.Node>`) or a mutable node, and those that
return a node give back the same kind, save `outermostTypeWrapper`, which
returns a readonly one: a node's parent is typed apart from the node. Where a
mutable one is needed, find it among `sourceCode.getAncestors(node)`.

Judge syntax on what `skipTypeWrappers` returns, and write the fix from the
original node, so that the wrapper is kept:

```ts
import { AST_NODE_TYPES, type TSESLint } from '@typescript-eslint/utils';
import { getArgumentText, skipTypeWrappers } from 'eslint-rule-forge';

// Reports `Number(x)`, also written `(Number as NumberConstructor)(x)` or
// `Number!(x)`, and rewrites it to `toNumber(x)`.
export const noNumberCall: TSESLint.RuleModule<'noNumberCall'> = {
    meta: {
        type: 'suggestion',
        messages: { noNumberCall: 'Use `toNumber` instead of `Number`.' },
        fixable: 'code',
        schema: [],
        defaultOptions: [],
    },
    create: (context) => ({
        CallExpression: (node) => {
            // Judge the syntax on the expression inside the wrappers ...
            const callee = skipTypeWrappers(node.callee);

            const [argument] = node.arguments;

            if (
                argument === undefined ||
                callee.type !== AST_NODE_TYPES.Identifier ||
                callee.name !== 'Number'
            ) {
                return;
            }

            context.report({
                node,
                messageId: 'noNumberCall',
                // ... and write the fix from the original nodes, keeping a sequence
                // argument `(a, b)` one argument.
                fix: (fixer) =>
                    fixer.replaceText(
                        node,
                        `toNumber(${getArgumentText(context.sourceCode, argument)})`,
                    ),
            });
        },
    }),
} as const;
```

A conclusion drawn from a type — that a guard always holds, that a value is an
array — has to hold at every layer `typeWrapperLayers` returns. A widening
assertion (`x as string | null`) then makes the rule more cautious, and a
narrowing one (`x!`, `v as string` on an `unknown`), which the checker cannot
verify, changes nothing.

### Compiler API nodes

A rule that reads the program's own nodes through the type checker gets
TypeScript compiler API nodes (`ts.Node`), not ESTree ones, and there
parentheses are a node too.

| Helper               | What it gives                                                                  |
| :------------------- | :----------------------------------------------------------------------------- |
| `isTsTypeWrapper`    | whether a compiler API node is one of the four or parentheses                  |
| `skipTsTypeWrappers` | the expression inside every wrapper and parentheses around a compiler API node |
| `TsTypeWrapper`      | the compiler API node types of the four and parentheses                        |

The two functions take a readonly or a mutable node. Unlike `skipTypeWrappers`,
what `skipTsTypeWrappers` returns is typed as the node given or a readonly
`ts.Expression`, because the compiler API's node types are interfaces, not
unions.

## Negation

Writing the negation of a condition the short way, as a fix that removes a
ternary or turns a filter into a loop has to.

| Helper                        | What it gives                                                                                                             |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| `negationOf`                  | `a !== b` for `a === b`, `!a && !b` for `a \|\| b`, `a` for `!a` (when a boolean), else `!a`; parenthesized as an operand |
| `prefixedNegationOf`          | `!a`, `!f(x)`, `!(a === b)`: a `!` in front, with parentheses only when it needs them                                     |
| `isComparison`                | whether a node is an equality or a relational comparison                                                                  |
| `isExactlyInvertible`         | whether inverting a comparison's operator is its exact negation: always for an equality, for `<` only without `NaN`       |
| `invertedComparisonText`      | the comparison's source with its operator inverted                                                                        |
| `needsParenthesesAsOperandOf` | whether a node needs parentheses as an operand of `&&` or `\|\|`                                                          |
| `createGetLayerTypes`         | a function giving a node's type at every type-wrapper layer, which the checks above ask                                   |

`negationOf` gives `undefined` when the only exact negation is `!!a` (for an
`a` that may not be a boolean) or `!(a < b)` (for operands that may be `NaN`),
so that a rule can choose between `prefixedNegationOf` and giving up. Where
only the truthiness of the negation is read, such as the test of an `if`, its
context may call every node a boolean.

## Parentheses

The range and the text of a node leave out the parentheses written around it.

| Helper               | What it gives                                                       |
| :------------------- | :------------------------------------------------------------------ |
| `parenthesesDepth`   | how many pairs of parentheses surround a node                       |
| `getRangeWithParens` | the node's range including them                                     |
| `getArgumentText`    | the node's text for an argument list, `(a, b)` kept as one argument |

## Statements

| Helper      | What it gives                                                                                |
| :---------- | :------------------------------------------------------------------------------------------- |
| `siblingOf` | the statement after (`1`) or before (`-1`) a node in its statement list, through an `export` |

## Side effects

| Helper          | What it gives                                                                                                                                    |
| :-------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `mayHaveEffect` | whether moving or dropping a node may be observed: `ASTUtils.hasSideEffect` plus a tagged template and an iterator spread, not inside a function |

## Nodes

| Helper   | What it gives                                                                                          |
| :------- | :----------------------------------------------------------------------------------------------------- |
| `asNode` | a `DeepReadonly` node typed as the mutable one, for an API that takes a mutable node and only reads it |

## References

| Helper               | What it gives                                                                                                                               |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| `isSameReference`    | whether two expressions name the same variable or property (`x.y` and `x['y']`, `(x as T).y` and `x!.y`); a call never does                 |
| `staticPropertyName` | the name a member access reads when it is known statically: `y` for `x.y` and `x['y']`, `#y` for `x.#y`, `'0'` for `x[0]`, else `undefined` |

## JSX

| Helper               | What it gives                                                                                                                                             |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `jsxValuePositionOf` | `'child'` or `'attribute'` when a node's value ends up in JSX through ternary branches, `&&` / `\|\|` / `??` operands and type wrappers, else `undefined` |
| `JsxValuePosition`   | `'child' \| 'attribute'`                                                                                                                                  |

## Imports and bindings

| Helper                     | What it gives                                                                                                                                                                                                                                       |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getImportDeclarations`    | every `import … from '<module>'` in the file, not only the first                                                                                                                                                                                    |
| `importsValueFrom`         | whether the file imports a value from a module, rather than types alone or nothing                                                                                                                                                                  |
| `getNamedImports`          | the export names those declarations import                                                                                                                                                                                                          |
| `getImportedLocalName`     | the local name an export is imported as (`'y'` for `import { x as y }`)                                                                                                                                                                             |
| `importedNameOf`           | the export name an import specifier imports (`'x'` for `import { x as y }`)                                                                                                                                                                         |
| `buildCalleeResolver`      | which export a callee calls, through aliases, default and namespace imports and type wrappers, and the identifier whose binding decides it                                                                                                          |
| `isShadowedCallee`         | whether what `buildCalleeResolver` resolved is shadowed where it is called: that identifier is bound to something other than the module's import                                                                                                    |
| `bindValueImports`         | the local names to write for exports, and the edits binding them as values (in the existing import)                                                                                                                                                 |
| `bindValueImportsAt`       | the same at a node, through a namespace import (`ns.x`) when there is one and no local binding shadows it, or `undefined` where a name is taken; an export with a subpath of its own is added from it in a file that imports a value from a subpath |
| `buildNamedImportFix`      | a fix inserting a new `import { … } from '<module>';` after the directive prologue                                                                                                                                                                  |
| `addTypeImports`           | the edits importing types: into an `import type { … }`, else as `type X` into another import                                                                                                                                                        |
| `addToImportBraces`        | a fix adding specifiers to a declaration's braces, empty ones included, or `undefined` without any                                                                                                                                                  |
| `inlineTypeQualifierRange` | the range that drops a specifier's inline `type` (`import { type A }`, `export { type A }`), keeping a comment after it                                                                                                                             |
| `hasForeignBinding`        | whether a name, at a node, is bound to something other than the module's import (a fix must give up); a nested type-only binding counts only for a type reference                                                                                   |
| `isLocallyBound`           | whether a name, at a node, is declared in the file rather than a global or a standard-library type                                                                                                                                                  |
| `isRuntimeBound`           | whether a name, at a node, is a value the file creates at runtime, so that reading it cannot throw (not a global, `declare`d, a type-only import or a `const enum`)                                                                                 |
| `hasCommentWithin`         | whether a comment inside a node lies in ranges a fix would delete (the fix must give up)                                                                                                                                                            |
| `hasCommentOutside`        | whether a comment inside a node lies outside every range a fix copies verbatim (the fix must only be suggested)                                                                                                                                     |

```ts
import type { TSESLint } from '@typescript-eslint/utils';
import {
    bindValueImports,
    buildCalleeResolver,
    getImportDeclarations,
    hasForeignBinding,
    isShadowedCallee,
    type ValueImportBinding,
} from 'eslint-rule-forge';

const MODULE = 'my-lib';

// Rewrites a call to `isNull` from `my-lib`, however it is imported, to
// `isNullish` from the same module, adding the import when it is missing.
export const preferIsNullish: TSESLint.RuleModule<'preferIsNullish'> = {
    meta: {
        type: 'suggestion',
        messages: { preferIsNullish: 'Use `isNullish`.' },
        fixable: 'code',
        schema: [],
        defaultOptions: [],
    },
    create: (context) => {
        const sourceCode = context.sourceCode;

        const declarations = getImportDeclarations(sourceCode.ast, MODULE);

        // `isNull(x)`, `n(x)` after `import { isNull as n }` and `lib.isNull(x)`
        // after `import * as lib` all call `isNull`.
        const resolve = buildCalleeResolver(declarations);

        return {
            CallExpression: (node) => {
                const resolved = resolve(node.callee);

                // The resolver matches spellings; a parameter or local named `isNull`
                // (or `lib`) where the call is made is not `my-lib`'s.
                if (
                    resolved?.canonicalName !== 'isNull' ||
                    isShadowedCallee(sourceCode, resolved, MODULE)
                ) {
                    return;
                }

                // `lib.isNullish` needs no import. Otherwise `isNullish` is written by
                // the name it is imported as, added to the existing named import, or
                // has its `type` dropped; `undefined` when none of that can bind it.
                const binding: ValueImportBinding | undefined =
                    resolved.isNamespace
                        ? { localNames: ['isNullish'], edits: () => [] }
                        : bindValueImports(sourceCode, MODULE, ['isNullish']);

                const name = binding?.localNames[0];

                context.report({
                    node,
                    messageId: 'preferIsNullish',
                    fix:
                        binding === undefined ||
                        name === undefined ||
                        // A local `isNullish` that is not `my-lib`'s would capture the call.
                        (!resolved.isNamespace &&
                            hasForeignBinding(sourceCode, node, name, MODULE))
                            ? null
                            : (fixer) => [
                                  ...binding.edits(fixer),
                                  fixer.replaceText(
                                      resolved.propertyNode,
                                      name,
                                  ),
                              ],
                });
            },
        };
    },
} as const;
```

## Rule factories

Rules that several plugins carry, differing only in the module whose functions
the fix or suggestion writes. Each factory takes the module name (and the namespace the
function is reached through, where there is one) and returns a complete rule,
so that a fix to the rule reaches every plugin that builds it.

| Factory                         | The rule it builds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| :------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createPreferIsNonNullObject`   | `typeof u === 'object' && u !== null` → `isNonNullObject(u)`, for a `u` the file creates at runtime                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `createPreferIsRecordAndHasKey` | `Object.hasOwn(obj, key)` and `key in obj` → `isRecord(obj) && hasKey(obj, key)`, or `hasKey` on a record; `in` is a suggestion off `Record<string, …>`, for a member of `Object.prototype` and where `in` may narrow where `hasKey` would not (a literal key on a union or on a type that requires it, a `unique symbol` key; under `exactOptionalPropertyTypes` a key that a single record type declares as optional is still fixed, though `in` narrows `obj[key]` there: `obj[key]` loses its `undefined` where `in` answers `true` and is `undefined` where `in` answers `false`), and `Reflect.has(obj, key)` is reported only on a plain record |
| `createPreferArrayIsArray`      | `Array.isArray` → `<namespace>.isArray`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `createPreferSafeParseInt`      | `parseInt(x)`, `parseInt(x, 10)` → `Result.unwrapOkOr(<namespace>.<method>(x), Number.NaN)`, as a suggestion only, since some strings parse differently                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `createPreferSafeParseFloat`    | `parseFloat(x)`, `Number.parseFloat(x)`, `Number(x)` → the same, for a `string` `x`, also a suggestion only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `createNoSideEffectImport`      | removes `import '<module>';`, with the reason the caller gives                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `createNoMixedSubpathImport`    | in a file that imports from a subpath, reports an export of the module that is the namespace of a subpath (`import { Arr } from 'ts-data-forge'`, `ns.Arr`), and imports one taken by name from there                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Wrapping another plugin's rule

A rule of another plugin that is right in what it reports but wrong in what its
`--fix` writes can be kept rather than turned off: run it unchanged, and offer
each fix as a suggestion instead.

| Helper           | What it gives                                                                                                                         |
| :--------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `suggestionOnly` | the rule run unchanged, each fix it reports moved to a suggestion; it throws when run if the rule given is `undefined`, naming the id |
| `pluginRule`     | the rule of a given name of a plugin module that ships no types, or `undefined`                                                       |
| `pluginRules`    | every rule of such a module, as `[name, rule]`, or `[]` for a value that is not a plugin                                              |

```ts
import type { Rule } from 'eslint';
import { pluginRule, suggestionOnly } from 'eslint-rule-forge';
import type { ReadonlyRecord } from 'ts-type-forge';

// `eslint-plugin-promise` ships no types, so its default import is read as
// `unknown`. Its `prefer-catch` reports rightly, but its fix rewrites
// `p.then(a, b)` into `p.catch(b).then(a)`, which calls `a` after a rejection
// too. Kept with the fix offered as a suggestion, under your plugin's own name,
// with `promise/prefer-catch` turned off beside it.
export const rulesOfYourPlugin = (
    eslintPluginPromise: unknown,
): ReadonlyRecord<string, Rule.RuleModule> =>
    ({
        'prefer-catch': suggestionOnly(
            pluginRule(eslintPluginPromise, 'prefer-catch'),
            'promise/prefer-catch',
        ),
    }) as const;
```

## License

[Apache-2.0](https://github.com/noshiro-pf/mono/blob/main/libs/eslint-rule-forge/LICENSE)
