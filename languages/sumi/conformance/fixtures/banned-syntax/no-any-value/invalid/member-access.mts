import { loose } from '../untyped-package.mjs';

// @sumi-expect-error banned-syntax/no-any-value
export const size: unknown = loose.size;

// `?.` only skips a missing value; what it reads is still `any`.
// @sumi-expect-error banned-syntax/no-any-value
export const maybeSize: unknown = loose?.size;
