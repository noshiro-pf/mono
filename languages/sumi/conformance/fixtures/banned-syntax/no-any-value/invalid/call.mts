import { loose } from '../untyped-package.mjs';

// @sumi-expect-error banned-syntax/no-any-value
export const result: unknown = loose();
