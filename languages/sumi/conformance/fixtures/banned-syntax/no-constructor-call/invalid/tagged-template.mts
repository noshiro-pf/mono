// A tag is called as a function: `String`42`` is `String(['42'])`.
// @sumi-expect-error banned-syntax/no-constructor-call
export const text = String`42`;

// The strict standard library does not make `Number` a property of
// `globalThis`, so the compiler rejects the access as well; the rejected
// access is typed `any`, which makes the tag and its result
// banned-syntax/no-any-value.
// @sumi-expect-error banned-syntax/no-constructor-call
// @sumi-expect-error compiler/2339
// @sumi-expect-error banned-syntax/no-any-value
// @sumi-expect-error banned-syntax/no-any-value
export const parsed = globalThis.Number`1`;
