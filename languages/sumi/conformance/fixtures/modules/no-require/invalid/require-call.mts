// `require` returns `any`, so the module it returns is banned-syntax/no-any-value
// wherever it is bound or read.
// @sumi-expect-error modules/no-require
// @sumi-expect-error banned-syntax/no-any-value
const fs = require('node:fs');

// @sumi-expect-error banned-syntax/no-any-value
// @sumi-expect-error banned-syntax/no-any-value
// @sumi-expect-error banned-syntax/no-any-value
export const exists = fs.existsSync('.');
