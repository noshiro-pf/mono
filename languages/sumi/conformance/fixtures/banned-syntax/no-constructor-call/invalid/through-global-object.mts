// A property of the global object is the same constructor as the bare name.
// The strict standard library declares the constructors with `const`, which
// does not make them properties of `globalThis`, so the compiler rejects the
// access as well. The rejected access is typed `any`, so calling it and
// binding the result are banned-syntax/no-any-value too.
// @sumi-expect-error banned-syntax/no-constructor-call
// @sumi-expect-error compiler/2339
// @sumi-expect-error banned-syntax/no-any-value
// @sumi-expect-error banned-syntax/no-any-value
export const parsed = globalThis.Number('1');

// @sumi-expect-error banned-syntax/no-constructor-call
// @sumi-expect-error compiler/2339
// @sumi-expect-error banned-syntax/no-any-value
// @sumi-expect-error banned-syntax/no-any-value
export const text = globalThis['String'](42);

// @sumi-expect-error banned-syntax/no-constructor-call
// @sumi-expect-error compiler/2339
// @sumi-expect-error banned-syntax/no-any-value
// @sumi-expect-error banned-syntax/no-any-value
export const truthy = (globalThis satisfies typeof globalThis).Boolean(1);
