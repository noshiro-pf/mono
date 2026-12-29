import * as ts from 'typescript';

export const TS_DATA_FORGE_MODULE = 'ts-data-forge';

/** Where the types ts-data-forge re-exports, the branded numbers among them, are defined. */
export const TS_TYPE_FORGE_MODULE = 'ts-type-forge';

/** Where the algebraic data types ts-data-forge re-exports are defined. */
export const TS_STD_FORGE_MODULE = 'ts-std-forge';

/**
 * The exports ts-data-forge re-exports from ts-std-forge: the same declarations
 * under the same names, so that `import { isRecord } from 'ts-std-forge'` is as
 * good as the ts-data-forge import, and every rule reads and writes them through
 * either. `configs/shared-exports.global-setup.mts` holds it to what the two
 * packages export, once per test run.
 */
export const SHARED_EXPORTS = [
  'AsyncData',
  'AsyncErr',
  'AsyncIdle',
  'AsyncPending',
  'AsyncResult',
  'Err',
  'Exact',
  'ExactBase',
  'HasKeyExactReturnType',
  'HasKeyReturnType',
  'IsExact',
  'None',
  'Ok',
  'Optional',
  'PanicError',
  'Pipe',
  'Result',
  'Some',
  'TernaryErr',
  'TernaryOk',
  'TernaryResult',
  'TernaryWarn',
  'UnknownAsyncData',
  'UnknownOptional',
  'UnknownResult',
  'UnknownTernaryResult',
  'createPanicError',
  'expectType',
  'hasKey',
  'isMutableRecord',
  'isNonNullObject',
  'isPanicError',
  'isRecord',
  'keyIsIn',
  'match',
  'pickExact',
  'pipe',
  'unknownToString',
] as const;

/**
 * The internal marker property every ts-type-forge branded type carries. A type
 * with the brand keys and not this one is a look-alike that ts-type-forge's own
 * brands do not accept.
 */
export const TS_TYPE_FORGE_BRAND_MARKER =
  'TSTypeForgeInternals--edd2f9ce-7ca5-45b0-9d1a-bd61b9b5d9c3';

/** The type flags of every primitive type but `void`. */
export const primitiveTypeFlags =
  ts.TypeFlags.StringLike |
  ts.TypeFlags.NumberLike |
  ts.TypeFlags.BigIntLike |
  ts.TypeFlags.BooleanLike |
  ts.TypeFlags.ESSymbolLike |
  ts.TypeFlags.Null |
  ts.TypeFlags.Undefined;

/**
 * The module whose imports of {@link SHARED_EXPORTS} a fix reuses as its own
 * (`EquivalentModule` of eslint-rule-forge).
 */
export const EQUIVALENT_MODULES = [
  { moduleName: TS_STD_FORGE_MODULE, exportNames: SHARED_EXPORTS },
] as const;

/**
 * ts-data-forge's exports that are also the namespace of a subpath module of
 * their own (`NamespaceSubpath` of eslint-rule-forge): a file may import
 * `import * as Arr from 'ts-data-forge/array'` so that a bundler keeps only the
 * functions it calls, and a fix in a file that imports a subpath adds that
 * form. `package.json`'s `exports` of ts-data-forge lists them.
 */
export const NAMESPACE_SUBPATHS = [
  { exportName: 'Arr', moduleName: `${TS_DATA_FORGE_MODULE}/array` },
  { exportName: 'Num', moduleName: `${TS_DATA_FORGE_MODULE}/number` },
] as const;
