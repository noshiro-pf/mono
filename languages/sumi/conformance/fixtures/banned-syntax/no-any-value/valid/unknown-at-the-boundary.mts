import { loose, parse } from '../untyped-package.mjs';

// `any` is taken in as `unknown` and narrowed before use; no `any` value is
// read, called, passed on or returned as anything else.
const received: unknown = loose;

export const count: number | undefined =
  typeof received === 'number' ? received : undefined;

const readUnknown = (text: string): unknown => parse(text);

export const parsed: unknown = readUnknown('1');

const take = (value: unknown): unknown => value;

export const viaArgument: unknown = take(loose);
