import * as path from 'node:path';
import { Arr, Result, unknownToString } from 'ts-data-forge';
import { isDirectlyExecuted } from 'ts-repo-utils';
import type { DeepReadonly } from 'ts-type-forge';
import ts from 'typescript';
import { plural } from '../lib/plural.mjs';
import {
  isUnderExperimental,
  listCheckoutFiles,
  readRepositoryFile,
} from '../lib/repo-files.mjs';

/**
 * Fails when a file named `index` (`index.mts`, `index.ts`, `index.tsx` and the
 * JavaScript ones) holds anything but re-exports: `export * from`,
 * `export { … } from`, `export type { … } from`, or the `export {};` that
 * `gen:index` writes for a directory with nothing to export.
 *
 * An `index` file is a barrel here, so that what a module holds is found under
 * its own name. `eslint-config-typed` turns
 * `@stylistic/padding-line-between-statements` off for `index` files (a run of
 * `export * from` lines would otherwise need a blank line between each), so
 * code in one would also go without the check for a blank line after the
 * imports. An entry point that runs code gets a name of its own (`main.mts`,
 * `src/cmd/<name>.mts` for a command, `plugin.mts`). The package's
 * `gen:index:src` then keeps it out of every barrel (`--exclude 'cmd/*'`,
 * `--min-depth 1` or an `--exclude` of its own), since a barrel that re-exports
 * it would run it on import; this check does not look for that.
 *
 * `experimental/` is left out, as are the sumi CLI's demos and the sumi
 * conformance fixtures: nothing there is linted, and some fixtures are `index`
 * files on purpose. Untracked files that git does not ignore are read too.
 */
export const checkIndexBarrels = (): Promise<Result<number, string>> =>
  Result.safeTry(async function* () {
    const files = yield* Result.safeUnwrap(
      await listCheckoutFiles({ select: isChecked }),
    );

    const texts = yield* Result.safeUnwrap(
      collectResults(
        await Promise.all(
          files.map(async (relativePath) =>
            Result.map(await readRepositoryFile(relativePath), (text) => ({
              relativePath,
              text,
            })),
          ),
        ),
      ),
    );

    const violations = texts.flatMap(({ relativePath, text }) =>
      collectBarrelViolations(relativePath, text),
    );

    return Arr.isNonEmpty(violations)
      ? Result.err(formatViolations(violations))
      : Result.ok(files.length);
  });

/** Whether a path from git is an `index` file this check reads. */
export const isChecked = (relativePath: string): boolean =>
  INDEX_FILE.test(path.posix.basename(relativePath)) &&
  !isUnderExperimental(relativePath) &&
  UNCHECKED_DIRS.every((dir) => !relativePath.startsWith(dir));

/** One message for each statement of `text` that is not a re-export. */
export const collectBarrelViolations = (
  relativePath: string,
  text: string,
): readonly string[] => {
  const sourceFile = ts.createSourceFile(
    relativePath,
    text,
    ts.ScriptTarget.Latest,
    true,
  );

  return sourceFile.statements
    .filter((statement) => !isReExport(statement))
    .map((statement) => {
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        statement.getStart(sourceFile),
      );

      return `${relativePath}:${line + 1}: ${statement.getText(sourceFile).split(/\r?\n/u, 1)[0] ?? ''}`;
    });
};

const INDEX_FILE = /^index\.[cm]?[jt]sx?$/u;

const UNCHECKED_DIRS = [
  'languages/sumi/cli/demo/',
  'languages/sumi/conformance/fixtures/',
] as const;

/** The values of `results`, or the first error among them. */
const collectResults = <A,>(
  results: readonly Result<A, string>[],
): Result<readonly A[], string> => {
  const firstError = results.find(Result.isErr);

  return firstError !== undefined
    ? Result.err(firstError.value)
    : Result.ok(
        Arr.generate(function* () {
          for (const result of results) {
            if (!Result.isErr(result)) {
              yield result.value;
            }
          }
        }),
      );
};

const isReExport = (statement: DeepReadonly<ts.Statement>): boolean =>
  ts.isExportDeclaration(statement) &&
  (statement.moduleSpecifier !== undefined ||
    (statement.exportClause !== undefined &&
      ts.isNamedExports(statement.exportClause) &&
      statement.exportClause.elements.length === 0));

const formatViolations = (violations: readonly string[]): string =>
  [
    `❌ ${plural(violations.length, 'statement')} in index files ${Arr.isFixedLengthArray(1, violations) ? 'is' : 'are'} not a re-export:`,
    '',
    ...violations.map((message) => `  ${message}`),
    '',
    'An index file only re-exports (`export * from` or `export { … } from`).',
    'Move the code to a file with a name of its own and re-export it, or, for',
    'an entry point that runs code, name the entry point after what it is',
    '(`main.mts`, or `src/cmd/<name>.mts` for a command), keep it out of the',
    "barrels in the package's `gen:index:src` (`--exclude 'cmd/*'`, `--min-depth 1`",
    'or an `--exclude` of its own), and point the build or the config at it.',
  ].join('\n');

if (isDirectlyExecuted(import.meta.url)) {
  const result = await checkIndexBarrels().catch((error: unknown) =>
    Result.err(unknownToString(error)),
  );

  if (Result.isErr(result)) {
    console.error(result.value);

    process.exit(1);
  }

  console.info(`Every index file only re-exports (${result.value} files).`);
}
