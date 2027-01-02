/**
 * @internal
 * A new mutable array of `length` slots, every one of them `value`, which is
 * stored by reference.
 *
 * It is the array `Array.from({ length }, () => value)` returns, made 9 times
 * as fast at 10 slots and about 30 times at 1,000, since `Array.from` calls the
 * function once per slot. The measurements are in
 * `documents/reports/array-initialization.md`.
 *
 * A length the constructor would throw on (negative, fractional, `NaN`), which
 * only a caller that went around the parameter types passes, goes to
 * `Array.from` too, and so keeps giving what it always did.
 */
// Mutable: `createQueue` and `createStack` keep the array as their buffer, and
// `Arr.seq` writes the indices into it.
// transformer-ignore-next-line convert-to-readonly
export const filledArray = <T,>(length: number, value: T): T[] => {
  if (
    !Number.isInteger(length) ||
    length < 0 ||
    MAX_PREALLOCATED_LENGTH < length
  ) {
    return Array.from({ length }, () => value);
  }

  // `new Array` is banned for the holes it makes. These are all filled before
  // the array is handed to anyone.
  // eslint-disable-next-line unicorn/no-new-array, no-restricted-syntax, @typescript-eslint/no-deprecated
  const mut_array = new Array<T>(length);

  return mut_array.fill(value);
};

/**
 * @internal
 * The longest array `new Array(length)` still backs with consecutive slots on
 * V8 (2^25). One element more and it starts as a hash table, which Node.js 22
 * then fills more slowly than `Array.from` and with several times its memory.
 *
 * No test goes past it: one such array takes seconds and over 600 MB.
 */
const MAX_PREALLOCATED_LENGTH = 33_554_432;
