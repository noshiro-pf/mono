// A value typed `Function` returns `any` when called, so the call is reported
// as a call of an `any` value is (D-64).
// @sumi-expect-error banned-syntax/no-any-value
export const callBack = (f: Function): unknown => f();
