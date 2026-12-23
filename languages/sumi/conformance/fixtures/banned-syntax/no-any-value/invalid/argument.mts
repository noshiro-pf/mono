import { parse } from '../untyped-package.mjs';

const double = (n: number): number => n * 2;

// @sumi-expect-error banned-syntax/no-any-value
export const doubled = double(parse('1'));
