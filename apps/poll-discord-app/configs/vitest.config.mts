import * as path from 'node:path';
// eslint-disable-next-line import-x/no-relative-packages
import { defineViteConfig } from '../../../tools/configs/vite-config.mjs';

export default defineViteConfig({
  packageRoot: path.resolve(import.meta.dirname, '..'),
  coverage: {
    include: ['src/**/*.mts'],
    // The entry point (src/cmd/start.mts) only wires the modules together, as
    // the index.mts it replaced did, which the default exclude left out.
    exclude: ['**/index.mts', 'src/cmd/start.mts', 'src/**/*.test.mts'],
  },
  node: {
    // No in-source tests: `scripts/build.mts` transpiles `src/` with esbuild,
    // which would keep the `import.meta.vitest` blocks.
    includeSource: [],
    include: ['src/**/*.test.mts'],
  },
});
