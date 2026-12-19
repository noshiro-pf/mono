import { loose } from '../untyped-package.mjs';

// `new` and a template tag call the value as a call does.
// @sumi-expect-error banned-syntax/no-any-value
export const built: unknown = new loose();

// @sumi-expect-error banned-syntax/no-any-value
export const tagged: unknown = loose`text`;
