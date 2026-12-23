// A dynamic import's specifier is judged under a type wrapper, and written as
// a template literal with no substitutions, as it is written as a string.
// The compiler resolves a specifier written as a string or as a template
// literal with no substitutions; wrapped in `satisfies`, it is not resolved and
// the import is `any`, which is banned-syntax/no-any-value where it is bound
// and read.
// @sumi-expect-error modules/no-internal-module-import
// @sumi-expect-error banned-syntax/no-any-value
const wrapped = await import('../valid/helper.mjs' satisfies string);

// @sumi-expect-error modules/no-internal-module-import
const template = await import(`../valid/helper.mjs`);

// @sumi-expect-error banned-syntax/no-any-value
export const values = [wrapped.sibling, template.sibling] as const;
