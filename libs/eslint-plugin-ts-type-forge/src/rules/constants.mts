export const TS_TYPE_FORGE_MODULE = 'ts-type-forge';

export const NON_EMPTY_TUPLE_TYPE_NAME = 'NonEmptyTuple';

export const MUTABLE_NON_EMPTY_TUPLE_TYPE_NAME = 'MutableNonEmptyTuple';

export const MIN_LENGTH_TUPLE_TYPE_NAME = 'MinLengthTuple';

export const MUTABLE_MIN_LENGTH_TUPLE_TYPE_NAME = 'MutableMinLengthTuple';

export const FIXED_LENGTH_TUPLE_TYPE_NAME = 'FixedLengthTuple';

export const MUTABLE_FIXED_LENGTH_TUPLE_TYPE_NAME = 'MutableFixedLengthTuple';

export const MUTABLE_RECORD_TYPE_NAME = 'MutableRecord';

export const READONLY_RECORD_TYPE_NAME = 'ReadonlyRecord';

/**
 * The standard-library types whose second argument is unchecked, and the
 * ts-type-forge pair that makes the choice explicit, in the order they are
 * suggested.
 */
export const STRICT_OR_RELAXED_ALTERNATIVES = [
  ['Exclude', ['StrictExclude', 'RelaxedExclude']],
  ['Extract', ['StrictExtract', 'RelaxedExtract']],
  ['Omit', ['StrictOmit', 'RelaxedOmit']],
  ['Pick', ['StrictPick', 'RelaxedPick']],
] as const;

/** `Record`, and the ts-type-forge pair that states its mutability. */
export const READONLY_OR_MUTABLE_RECORD_ALTERNATIVES = [
  ['Record', [READONLY_RECORD_TYPE_NAME, MUTABLE_RECORD_TYPE_NAME]],
] as const;

/**
 * Every ts-type-forge name a fix or suggestion of this plugin writes.
 * `resolveTypeName` takes only these, so a rule that writes a new name does not
 * type-check until the name is added here, and `no-reserved-type-name` then
 * forbids binding it to anything else.
 */
export const RESERVED_TYPE_NAMES = [
  NON_EMPTY_TUPLE_TYPE_NAME,
  MUTABLE_NON_EMPTY_TUPLE_TYPE_NAME,
  MIN_LENGTH_TUPLE_TYPE_NAME,
  MUTABLE_MIN_LENGTH_TUPLE_TYPE_NAME,
  FIXED_LENGTH_TUPLE_TYPE_NAME,
  MUTABLE_FIXED_LENGTH_TUPLE_TYPE_NAME,
  ...READONLY_OR_MUTABLE_RECORD_ALTERNATIVES.flatMap(([, names]) => names),
  ...STRICT_OR_RELAXED_ALTERNATIVES.flatMap(([, names]) => names),
] as const;

export type ReservedTypeName = (typeof RESERVED_TYPE_NAMES)[number];

/**
 * Upper bound for the `maxLength` option of `prefer-length-constrained-tuple`.
 * Beyond this, spelling the tuple out is usually intentional (e.g. a matrix
 * row), and the named form stops being more readable.
 */
export const DEFAULT_MAX_TUPLE_LENGTH = 10;
