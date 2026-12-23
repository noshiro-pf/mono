// `nodenext` resolution is locked on (D-40), so the compiler rejects it too,
// and the unresolved import is typed `any`: calling it is
// banned-syntax/no-any-value.
// @sumi-expect-error modules/require-extension
// @sumi-expect-error compiler/2835
import { helper } from '../helper';

// @sumi-expect-error banned-syntax/no-any-value
// @sumi-expect-error banned-syntax/no-any-value
export const value = helper();
