import { parse } from '../untyped-package.mjs';

// @sumi-expect-error banned-syntax/no-any-value
export const readCount = (text: string): number => parse(text);
