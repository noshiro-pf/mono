import { createNoMixedSubpathImport } from 'eslint-rule-forge';
import { NAMESPACE_SUBPATHS, TS_DATA_FORGE_MODULE } from './constants.mjs';

/**
 * `import { Arr } from 'ts-data-forge'` beside an import from
 * `ts-data-forge/array` or `ts-data-forge/number`. `Arr` and `Num` are whole
 * module namespaces, re-exported by the root under those names, and esbuild
 * keeps every function of one imported that way: about 22 kB minified for `Arr`
 * and 9 kB for `Num`, where the subpath import costs only the functions called.
 * A file that imports a subpath does it for that saving, so a namespace it still
 * takes from the root is one left behind.
 */
export const noMixedSubpathImport = createNoMixedSubpathImport({
  moduleName: TS_DATA_FORGE_MODULE,
  namespaceSubpaths: NAMESPACE_SUBPATHS,
});
