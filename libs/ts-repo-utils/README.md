# ts-repo-utils

[![npm version](https://img.shields.io/npm/v/ts-repo-utils.svg)](https://www.npmjs.com/package/ts-repo-utils)

## Documentation

- API reference: <https://noshiro-pf.github.io/mono/ts-repo-utils/>

[![npm downloads](https://img.shields.io/npm/dm/ts-repo-utils.svg)](https://www.npmjs.com/package/ts-repo-utils)
[![License](https://img.shields.io/npm/l/ts-repo-utils.svg)](https://github.com/noshiro-pf/mono/blob/main/libs/ts-repo-utils/LICENSE)
[![codecov](https://codecov.io/gh/noshiro-pf/mono/graph/badge.svg?component=ts-repo-utils)](https://codecov.io/gh/noshiro-pf/mono)

Utilities for TypeScript Repositories.

A comprehensive toolkit for managing TypeScript projects with strict ESM support, providing essential utilities for file validation, code formatting, git operations, and project automation.

## Installation

```bash
npm add --save-dev ts-repo-utils
```

```bash
yarn add --dev ts-repo-utils
```

```bash
pnpm add --save-dev ts-repo-utils
```

## CLI Commands

`ts-repo-utils` provides several CLI commands that can be used directly or through npm scripts.

### `assert-repo-is-clean`

Checks if the repository is clean (i.e., there are no uncommitted changes, untracked files, or staged files) and exits with code 1 if any are present.

```bash
# Basic usage
npm exec -- assert-repo-is-clean

# Silent mode
npm exec -- assert-repo-is-clean --silent
```

```yaml
# Example in GitHub Actions
- name: Format check
  run: npm run fmt
- name: Check if there is no file diff
  run: npm exec -- assert-repo-is-clean
```

**Options:**

- `--silent` - Suppress output messages (optional)

### `format-uncommitted`

Formats only untracked/modified files using Prettier.

```bash
# Basic usage
npm exec -- format-uncommitted

# Silent mode
npm exec -- format-uncommitted --silent
```

**Options:**

- `--exclude-untracked` - Exclude untracked files (default: false)
- `--exclude-modified` - Exclude modified files (default: false)
- `--exclude-staged` - Exclude staged files (default: false)
- `--silent` - Suppress output messages (default: false)
- `--ignore-unknown` - Skip files without a Prettier parser instead of erroring (default: true)
- `--cwd <dir>` - Only format files within this directory (relative paths are resolved against the current working directory)

### `format-diff-from`

Formats only files that differ from the specified base branch or commit.

```bash
# Format files different from main branch
npm exec -- format-diff-from main

# Format files different from origin/main
npm exec -- format-diff-from origin/main

# Exclude untracked files
npm exec -- format-diff-from main --exclude-untracked

# Silent mode
npm exec -- format-diff-from main --silent
```

Example in npm scripts:

```json
{
    "scripts": {
        "fmt": "npm exec -- format-diff-from origin/main"
    }
}
```

**Options:**

- `<base>` - Base branch name or commit hash to compare against (required). It names exactly one revision and is handed to `git` as a single argument, never as part of a command line.
- `--exclude-untracked` - Exclude untracked files (default: false)
- `--exclude-modified` - Exclude modified files (default: false)
- `--exclude-staged` - Exclude staged files (default: false)
- `--silent` - Suppress output messages (default: false)
- `--ignore-unknown` - Skip files without a Prettier parser instead of erroring (default: true)
- `--cwd <dir>` - Only format files within this directory (relative paths are resolved against the current working directory)

### `gen-index-ts`

Generates index.ts files recursively in target directories with automatic barrel exports.

```bash
# Basic usage with required options
npm exec -- gen-index-ts ./src --target-ext .mts --index-ext .mts --export-ext .mjs

# With formatting command
npm exec -- gen-index-ts ./src --target-ext .mts --index-ext .mts --export-ext .mjs --fmt 'npm run fmt'

# Multiple target extensions
npm exec -- gen-index-ts ./src --target-ext .mts --target-ext .tsx --index-ext .mts --export-ext .mjs

# With exclude patterns
npm exec -- gen-index-ts ./src --target-ext .ts --index-ext .ts --export-ext .js --exclude '*.test.ts' --exclude '*.spec.ts'

# Skip generating index files at the root level (depth 0), only generate from depth 1 onwards
npm exec -- gen-index-ts ./src --target-ext .mts --index-ext .mts --export-ext .mjs --min-depth 1

# Leave hand-written index files alone: an executable entry point at ./src/index.mts,
# and a curated list of named re-exports in every ./src/v*/index.mts
npm exec -- gen-index-ts ./src --target-ext .mts --index-ext .mts --export-ext .mjs --preserve index.mts --preserve 'v*/index.mts'

# Example in npm scripts
"gi": "gen-index-ts ./src --index-ext .mts --export-ext .mjs --target-ext .mts --target-ext .tsx --fmt 'npm run fmt'"
```

**Features:**

- Creates barrel exports for all subdirectories
- Supports complex glob exclusion patterns (using micromatch)
- Automatically formats generated files using the project's Prettier config
- Works with both single directories and directory arrays
- Respects source and export extension configuration

**Benefits:**

- Prevents forgetting to export modules
- TypeScript can detect duplicate variables, type names, etc.

**Options:**

- `<target-directory>` - Directory where the index file will be generated (comma-separated list can be used)
- `--target-ext` - File extensions to include in the index file (required, can be specified multiple times)
- `--index-ext` - Extension of the index file to be generated (required)
- `--export-ext` - Extension of the export statements in the index file (required, or 'none')
- `--exclude` - Glob patterns of files to exclude (optional, can be specified multiple times)
- `--fmt` - Command to format after generating the index file (optional)
- `--min-depth` - Minimum depth to start generating index files (default: 0)
- `--preserve` - Glob patterns of index files to leave untouched (optional, can be specified multiple times)
- `--silent` - Suppress output messages (optional)

`--exclude` and `--preserve` answer different questions. `--exclude` says what an
index file may not _export_, and its patterns are matched against a bare file
name as well as a path relative to the target directory. `--preserve` says which
index files must not be _written_, and matches on the relative path alone — so
`--preserve index.mts` names the one at the root of the walk, where
`--exclude index.mts` would name every index file in the tree (and, index files
never being exported in the first place, does nothing at all).

A preserved directory is still walked, so index files below it are still
generated, and its parent still re-exports it.

### `check-should-run`

Checks whether a CI step should run, based on which files differ from the base branch. Reports `false` when every changed file matches one of the `--paths-ignore` patterns, so a step can be skipped when nothing it checks has changed. A deleted file counts as changed, and so does the old path of a renamed one, so a diff that only deletes or moves source still runs the step.

Prefer this over a workflow-level `paths-ignore` trigger filter: a workflow that a path filter skips never reports a status check, so a pull request that changed only the filtered paths waits forever on a required check that never arrives. Gating the individual steps keeps the workflow running — and reporting — while doing no work.

```bash
# Skip when the diff only touches a directory nothing checks
npm exec -- check-should-run --paths-ignore 'experimental/'

# Several patterns, and a custom base branch
npm exec -- check-should-run \
  --paths-ignore 'experimental/' \
  --paths-ignore 'docs/' \
  --paths-ignore '**.md' \
  --base-branch origin/develop
```

```yaml
# Example in GitHub Actions
- name: Check diff
  id: check_diff
  run: npm exec -- check-should-run --paths-ignore 'experimental/'

- name: Run the checks
  if: steps.check_diff.outputs.should_run == 'true'
  run: npm run check
```

**Options:**

- `--paths-ignore` - Patterns whose files do not affect the gated step (optional, can be specified multiple times). Matched with [micromatch](https://github.com/micromatch/micromatch) (with `dot: true`) against paths relative to the repository root, with one shorthand: a pattern ending with `/` is a directory prefix.
    - Exact file matches: `.editorconfig`
    - Directory prefixes: `docs/` (the same as `docs/**`)
    - Globs: `**.md`, `libs/*/samples/**`
    - Default: `[]` — nothing is ignored, so the step always runs when anything changed
- `--base-branch` - Base branch to compare against for determining changed files (default: `origin/main`). It names exactly one revision and is handed to `git` as a single argument, never as part of a command line.

An empty diff reads as "nothing changed", so it reports `should_run=false`. On a push to the base branch itself the diff against that branch is empty for that reason; pass the commit the branch pointed at before the push as `--base-branch` there.

**GitHub Actions Integration:**

When running in GitHub Actions, the command appends `should_run=true` or `should_run=false` to the file named by the `GITHUB_OUTPUT` environment variable, which can be used in subsequent steps.

### `check-should-run-type-checks`

Checks whether TypeScript type checks should run based on file changes from the base branch. Optimizes CI/CD pipelines by skipping type checks when only non-TypeScript files have changed. The determination of "non-TypeScript files" is based on configurable ignore patterns, which can be specified using the `--paths-ignore` option.

This is [`check-should-run`](#check-should-run) with a default ignore list of the files a TypeScript project typically has but never type-checks. For a step that is not a type check, use `check-should-run` and state its paths. As there, a deleted file counts as changed, and so does the old path of a renamed one.

```bash
# Basic usage (compares against origin/main)
npm exec -- check-should-run-type-checks

# Custom base branch
npm exec -- check-should-run-type-checks --base-branch origin/develop

# Custom ignore patterns
npm exec -- check-should-run-type-checks \
  --paths-ignore '.github/' \
  --paths-ignore 'docs/' \
  --paths-ignore '**.md' \
  --paths-ignore '**.yml'
```

```yaml
# Example in GitHub Actions
- name: Check if type checks should run
  id: check_diff
  run: npm exec -- check-should-run-type-checks

- name: Run type checks
  if: steps.check_diff.outputs.should_run == 'true'
  run: npm run check:types
```

**Options:**

- `--paths-ignore` - Patterns to ignore when checking if type checks should run (optional, can be specified multiple times). Matched as described for [`check-should-run`](#check-should-run); passing it replaces the default list rather than adding to it.
    - Supports exact file matches: `.cspell.config.yaml`
    - Directory prefixes: `docs/` (matches any file in docs directory)
    - File extensions: `**.md` (matches any markdown file)
    - Default: `['LICENSE', '.editorconfig', '.gitignore', '.cspell.json', '.cspell.config.yaml', '.markdownlint-cli2.mjs', '.npmignore', '.prettierignore', '.prettierrc', 'docs/', '**.md', '**.txt']`
- `--base-branch` - Base branch to compare against for determining changed files (default: `origin/main`). It names exactly one revision and is handed to `git` as a single argument, never as part of a command line.

**GitHub Actions Integration:**

When running in GitHub Actions, the command appends `should_run=true` or `should_run=false` to the file named by the `GITHUB_OUTPUT` environment variable, which can be used in subsequent steps.

## API Reference

### Command Execution

#### `$(command, options?)`

Executes a shell command asynchronously with type-safe results. Its output is a `string`, or a `Buffer` when `options` asks for one:

- `$(command: string, options?: ShellOptionsWithStringEncoding): Promise<ExecResult<string>>`
- `$(command: string, options: ShellOptionsWithBufferEncoding): Promise<ExecResult<Buffer>>`, for `encoding: 'buffer'` or `null`

```tsx
import { $, Result } from 'ts-repo-utils';

const result = await $('npm test');

if (Result.isOk(result)) {
    console.log('Tests passed:', result.value.stdout);
} else {
    console.error('Tests failed:', result.value.message);
}
```

**Options:**

- `silent?: boolean` - Don't log command/output (default: false)
- `'node:child_process'` `exec` function options

**Return Type:**

```tsx
import type { ExecException } from 'node:child_process';
import type { Result } from 'ts-data-forge';

type Ret = Promise<
    Result<
        Readonly<{ stdout: string | Buffer; stderr: string | Buffer }>,
        ExecException
    >
>;
```

### Script Execution Utilities

#### `isDirectlyExecuted(fileUrl: string): boolean`

Determines whether a script is being executed directly via CLI or imported as a module. This is useful for creating scripts that can both be imported as libraries and executed directly.

```tsx
import { isDirectlyExecuted } from 'ts-repo-utils';

// calculator.mjs
export const add = (a: number, b: number): number => a + b;

export const multiply = (a: number, b: number): number => a * b;

// Only run main logic when executed directly: node calculator.mjs (or tsx calculator.mts)
// When imported elsewhere, only the functions are available
if (isDirectlyExecuted(import.meta.url)) {
    console.log('Calculator CLI');

    console.log('2 + 3 =', add(2, 3));

    console.log('4 × 5 =', multiply(4, 5));
}
```

When executed directly (`node calculator.mjs`), it runs the main function and prints the results. When imported (`import { add } from './calculator.mjs'`), it only provides the functions without executing the main logic.

NOTE: If you use [tsx](https://www.npmjs.com/package/tsx) or [ts-node](https://www.npmjs.com/package/ts-node), run your scripts with the extension `.(m)ts` instead of `.(m)js` so that `isDirectlyExecuted` can correctly determine if the script is executed directly.

**Use Cases:**

- Creating CLI tools that can also be used as libraries
- Preventing automatic execution when a file is imported
- Running initialization code only during direct execution

### Path and File System Utilities

#### `pathExists(filePath: string): Promise<boolean>`

Checks if a file or directory exists at the specified path.

```tsx
import { pathExists } from 'ts-repo-utils';

const exists = await pathExists('./src/index.ts');

console.log(exists satisfies boolean); // true or false
```

#### `assertPathExists(filePath: string, description?): Promise<void>`

Validates that a path exists and exits with code 1 if it doesn't.

```tsx
import { assertPathExists } from 'ts-repo-utils';

// If the file doesn't exist, this will exit the process with code 1
await assertPathExists('./src/index.ts', 'Entry point file');
```

#### `checkExt(config: CheckExtConfig): Promise<Result<undefined, CheckExtError>>`

Runs the extension validation and reports findings without exiting the process. Useful when you want to combine extension checks with other validations or surface the failure information in a custom way.

On failure the error is a `CheckExtError`: a `message` summarizing the failure and the `files` with an incorrect extension.

```tsx
import { Result } from 'ts-data-forge';
import { checkExt } from 'ts-repo-utils';

const result = await checkExt({
    directories: [
        { path: './src', extension: '.ts' },
        { path: './scripts', extension: '.mjs' },
    ],
});

if (Result.isErr(result)) {
    console.error(result.value.message);

    console.error('Files with wrong extensions:', result.value.files);
}
```

#### `assertExt(config)`

Validates that all files in specified directories have the correct extensions. Exits with code 1 if any files have incorrect extensions.

```tsx
import { assertExt } from 'ts-repo-utils';

await assertExt({
    directories: [
        {
            path: './src',
            extension: '.ts',
            ignorePatterns: ['*.d.ts', '*.test.ts'],
        },
        {
            path: './scripts',
            extension: '.mjs',
        },
    ],
});
```

**Configuration Type:**

```tsx
type CheckExtConfig = Readonly<{
    directories: readonly Readonly<{
        path: string; // Directory path to check
        extension: `.${string}` | readonly `.${string}`[]; // Expected file extension(s) (including the dot)
        ignorePatterns?: readonly string[]; // Optional glob patterns to ignore (default: ['tsconfig.json'])
    }>[];
}>;
```

### Result Utilities

#### `createResultAssert<Config, Ok, Err>(options): (config: Config) => Promise<Ok>`

Creates an assert-style wrapper around a function that returns a `Result`, exiting the process with a non-zero code when the underlying function yields an error. The wrapper keeps success handling customizable while reusing the composable Result-based variant elsewhere.

```tsx
import { hasKey, isNumber, isRecord, Result } from 'ts-data-forge';
import { createResultAssert } from 'ts-repo-utils';

type AppConfig = Readonly<{ port: number }>;

const parseConfig = (
    raw: string,
): Promise<Result<AppConfig, Readonly<{ message: string }>>> => {
    const parsed: unknown = ((): unknown => {
        try {
            return JSON.parse(raw);
        } catch {
            return undefined;
        }
    })();

    return !isRecord(parsed) ||
        !hasKey(parsed, 'port') ||
        !isNumber(parsed.port)
        ? Promise.resolve(Result.err({ message: 'Invalid config shape' }))
        : Promise.resolve(Result.ok({ port: parsed.port }));
};

const assertValidConfig = createResultAssert({
    run: parseConfig,
    onSuccess: (config) => {
        console.log(`✓ Config loaded on port ${config.port}`);
    },
});

await assertValidConfig('{"port":3000}');
```

**Options:**

- `run` - Function returning a `Result` to assert (required)
- `onSuccess` - Optional callback invoked with the OK value
- `onError` - Optional callback invoked with the Err value before exiting
- `exitCode` - Custom exit code on failure (default: `1`)

#### `makeEmptyDir(dir: string): Promise<void>`

Removes any existing directory at `dir` and recreates it, ensuring a clean target for generated assets or build output.

```tsx
import { makeEmptyDir } from 'ts-repo-utils';

// Reset ./tmp/build before writing artifacts
await makeEmptyDir('./tmp/build');
```

This helper uses `fs.rm` with `recursive` cleanup before calling `fs.mkdir`, so prefer it over manual `rimraf` + `mkdir` sequences when scripting workflows.

### Git Repository Utilities

#### `repoIsDirty(options?): Promise<boolean>`

Checks if the repository has uncommitted changes.

```tsx
import { repoIsDirty } from 'ts-repo-utils';

const isDirty = await repoIsDirty();

if (isDirty) {
    console.log('Repository has uncommitted changes');
}
```

#### `assertRepoIsClean(options?): Promise<void>`

Checks if the repository is clean and exits with code 1 if it has uncommitted changes (shows changes and diff).
(Function version of the `assert-repo-is-clean` command)

```tsx
import { assertRepoIsClean } from 'ts-repo-utils';

// Use in CI/build scripts to ensure clean state
await assertRepoIsClean();
```

**Options:**

- `silent?` - Suppress output messages (default: false)

#### Getting Git diff files

##### `getUntrackedFiles(options?)`

Gets untracked files from the working tree (files not added to git).  
Runs `git ls-files --others --exclude-standard [--deleted]`

##### `getModifiedFiles(options?)`

Gets modified files from the working tree (files that have been changed but not staged).  
Runs `git diff --name-only -z --diff-filter=d`, or `git diff --name-only -z --no-renames` with `excludeDeleted: false`

##### `getStagedFiles(options?)`

Gets files that are staged for commit (files added with git add).  
Runs `git diff --staged --name-only -z --diff-filter=d`, or `git diff --staged --name-only -z --no-renames` with `excludeDeleted: false`, which reports a staged rename under both its old path and its new one

##### `getDiffFrom(base: string, options?)`

Gets files that differ from the specified base branch or commit.  
Runs `git diff --name-only -z --diff-filter=d <base> --`, or `git diff --name-only -z --no-renames <base> --` with `excludeDeleted: false`

With `excludeDeleted: false`, a renamed file is reported under both its old path and its new one; otherwise only the new path is.

`base` names exactly one revision. It reaches `git` as a single argument and never as part of a command line, so whatever it contains is read as the name of a revision and nothing else; a `base` git cannot resolve comes back as an `Err`. A `base` beginning with `-` is rejected without invoking git, since git would read it as an option.

**Common options:**

- `excludeDeleted?: boolean` - Exclude deleted files (for formatters etc.) (default: true)
- `silent?: boolean` - Don't log command/output (default: false)

**Common Return Type:**

```tsx
import type { ExecException } from 'node:child_process';
import type { Result } from 'ts-data-forge';

type Ret = Result<
    readonly string[],
    ExecException | Readonly<{ message: string }>
>;
```

#### Build Optimization Utilities

##### `checkShouldRun(options?): Promise<boolean>`

Checks whether a CI step should run, based on which files differ from the base branch. Reports `false` when every changed file matches one of the ignored patterns. A deleted file counts as changed, and so does the old path of a renamed one.
(Function version of the `check-should-run` command)

##### `checkShouldRunTypeChecks(options?): Promise<boolean>`

`checkShouldRun` with a default ignore list of the files a TypeScript project typically has but never type-checks, and the same reading of deleted and renamed files. Optimizes CI/CD pipelines by skipping type checks when only non-TypeScript files have changed.
(Function version of the `check-should-run-type-checks` command)

```tsx
import { $, checkShouldRun, checkShouldRunTypeChecks } from 'ts-repo-utils';

// Gate any step on the paths it cares about
const shouldRunStyleChecks = await checkShouldRun({
    pathsIgnore: ['experimental/'],
});

if (shouldRunStyleChecks) {
    await $('npm run fmt:check');
}

// Use default settings (compare against origin/main)
const shouldRun = await checkShouldRunTypeChecks();

if (shouldRun) {
    await $('npm run type-check');
}

// Custom ignore patterns and base branch
const shouldRun2 = await checkShouldRunTypeChecks({
    pathsIgnore: ['.eslintrc.json', 'docs/', '**.md', 'scripts/'],
    baseBranch: 'origin/develop',
});
```

**Options (both functions):**

- `pathsIgnore?` - Patterns whose files do not affect the gated step. Matched with [micromatch](https://github.com/micromatch/micromatch) (with `dot: true`) against paths relative to the repository root, with a trailing `/` as the shorthand for a directory:
    - Exact file matches: `.cspell.config.yaml`
    - Directory prefixes: `docs/` (the same as `docs/**`)
    - Globs: `**.md` (matches any markdown file), `libs/*/samples/**`
    - Default: `[]` for `checkShouldRun`; for `checkShouldRunTypeChecks`, `['LICENSE', '.editorconfig', '.gitignore', '.cspell.json', '.cspell.config.yaml', '.markdownlint-cli2.mjs', '.npmignore', '.prettierignore', '.prettierrc', 'docs/', '**.md', '**.txt']` — passing the option replaces that list rather than adding to it
- `baseBranch?` - Base branch to compare against (default: `origin/main`). It names exactly one revision and reaches `git` as a single argument.

Both return whether the step should run, and, in GitHub Actions, append `should_run=<result>` to the file named by `GITHUB_OUTPUT`. An empty diff reads as "nothing changed" and so returns `false`.

### Code Formatting Utilities

These functions, and the `format-*` commands built on them, resolve each file's Prettier options as the `prettier` CLI does, `.editorconfig` included: where the Prettier configuration does not set an option, the `.editorconfig` value for it applies — `max_line_length` (`printWidth`), `indent_style` and `indent_size` / `tab_width` (`useTabs`, `tabWidth`), `end_of_line` and `quote_type`. Which files are formatted is decided as described for each function, not as the CLI decides it.

Each call reads the configuration as it stands, as a run of the CLI does: it first clears Prettier's caches of configuration and plugins. Those caches are the whole process's, so any other use of Prettier in the same process resolves its configuration and plugins again too.

With `silent: true` (`--silent` for the commands), these functions also drop what a Prettier plugin or bundled parser prints while it formats, because no Prettier option stops that. The calls dropped are `console.log`, `info`, `debug`, `dir`, `dirxml`, `table` and `warn` (and `assert`, `count`, `group` and `time*`, which Node prints through `log` or `warn`) made from inside the formatting run, which includes an `ignore` callback; the rest of the process prints as usual. `console.error` and `trace`, and direct writes to `process.stdout` or `process.stderr`, still get through.

#### `formatFilesGlob(pathGlob: string, options?): Promise<Result<undefined, unknown>>`

Formats files matching a glob pattern using Prettier.

```tsx
import { formatFilesGlob } from 'ts-repo-utils';

// Format all TypeScript files in src
await formatFilesGlob('src/**/*.ts');

// Format specific files
await formatFilesGlob('src/{index,utils}.ts');

// With custom ignore function
await formatFilesGlob('src/**/*.ts', {
    ignore: (filePath) => filePath.includes('generated'),
    ignoreUnknown: false, // Error on files without parser
});
```

**Options:**

- `silent?` - Suppress output messages (default: false)
- `ignoreUnknown?` - Skip files without a Prettier parser instead of erroring (default: true)
- `ignore?` - Custom function to ignore files (default: built-in ignore list), or `false` to turn off the built-in ignore list and `.prettierignore`, and nothing else: `ignoreUnknown` still applies

#### `formatUncommittedFiles(options?)`

Formats only files that have been changed according to git status.
(Function version of the `format-uncommitted` command)

```tsx
import { formatUncommittedFiles } from 'ts-repo-utils';

// Format only modified files
await formatUncommittedFiles();

// With custom options
await formatUncommittedFiles({
    untracked: false, // Skip untracked files
    ignore: (filePath) => filePath.includes('test'),
});
```

**Options:**

- `untracked?` - Format untracked files (default: true)
- `modified?` - Format modified files (default: true)
- `staged?` - Format staged files (default: true)
- `silent?` - Suppress output messages (default: false)
- `ignoreUnknown?` - Skip files without a Prettier parser instead of erroring (default: true)
- `ignore?` - Custom function to ignore files (default: built-in ignore list), or `false` to turn off the built-in ignore list and `.prettierignore`, and nothing else: `ignoreUnknown` still applies

**Return Type:**

```tsx
import type { ExecException } from 'node:child_process';
import type { Result } from 'ts-data-forge';

type Ret = Promise<
    Result<
        undefined,
        ExecException | Readonly<{ message: string }> | readonly unknown[]
    >
>;
```

#### `formatDiffFrom(base: string, options?)`

Formats only files that differ from the specified base branch or commit.
(Function version of the `format-diff-from` command)

`base` is passed through to [`getDiffFrom`](#getdifffrombase-string-options), so it names exactly one revision and reaches `git` as a single argument.

```tsx
import { formatDiffFrom } from 'ts-repo-utils';

// Format files different from main branch
await formatDiffFrom('main');

// Format files different from specific commit
await formatDiffFrom('abc123');

// With custom options
await formatDiffFrom('main', {
    includeUntracked: false,
    ignore: (filePath) => filePath.includes('vendor'),
    ignoreUnknown: false, // Error on files without parser
});
```

**Options:**

- `includeUntracked?` - Include untracked files in addition to diff files (default: true)
- `includeModified?` - Include modified files in addition to diff files (default: true)
- `includeStaged?` - Include staged files in addition to diff files (default: true)
- `silent?` - Suppress output messages (default: false)
- `ignoreUnknown?` - Skip files without a Prettier parser instead of erroring (default: true)
- `ignore?` - Custom function to ignore files (default: built-in ignore list), or `false` to turn off the built-in ignore list and `.prettierignore`, and nothing else: `ignoreUnknown` still applies

**Return Type:**

```tsx
import type { ExecException } from 'node:child_process';
import type { Result } from 'ts-data-forge';

type Ret = Promise<
    Result<
        undefined,
        ExecException | Readonly<{ message: string }> | readonly unknown[]
    >
>;
```

### Index File Generation

#### `genIndex(config: GenIndexConfig): Promise<Result<undefined, unknown>>`

Generates index files recursively in target directories with automatic barrel exports.
(Function version of the `gen-index-ts` command)

```tsx
import { genIndex } from 'ts-repo-utils';

await genIndex({
    targetDirectory: './src',
    exclude: ['*.test.ts', '*.spec.ts'],
});
```

**Configuration Type:**

```tsx
type GenIndexConfig = Readonly<{
    /** Target directories to generate index files for (string or array of strings) */
    targetDirectory: string | readonly string[];

    /**
     * Glob patterns for files or predicate function to exclude from exports
     * (default: excludes `'**\/*.{test,spec}.?(c|m)[jt]s?(x)'` and
     * `'**\/*.d.?(c|m)ts'`)
     */
    exclude?:
        | readonly string[]
        | ((
              args: Readonly<{
                  absolutePath: string;
                  relativePath: string;
                  fileName: string;
              }>,
          ) => boolean);

    /**
     * File extensions of source files to include in exports (default: ['.ts',
     * '.tsx'])
     */
    targetExtensions?: readonly `.${string}`[];

    /** File extension of index files to generate (default: '.ts') */
    indexFileExtension?: `.${string}`;

    /** File extension to use in export statements (default: '.js') */
    exportStatementExtension?: `.${string}` | 'none';

    /** Command to run for formatting generated files (optional) */
    formatCommand?: string;

    /** Whether to suppress output during execution (default: false) */
    silent?: boolean;

    /** Minimum depth to start generating index files (default: 0) */
    minDepth?: number;

    /**
     * Glob patterns of index files to leave untouched, matched against the index
     * file's own path relative to the target directory (default: none)
     */
    preserve?: readonly string[];
}>;
```

**Features:**

- Creates barrel exports for all subdirectories
- Supports complex glob exclusion patterns (using micromatch)
- Automatically formats generated files using the project's Prettier config
- Works with both single directories and directory arrays
- Respects source and export extension configuration

**Benefits:**

- Prevents forgetting to export modules
- TypeScript can detect duplicate variables, type names, etc.

### Monorepo Workspace Management Utilities

#### `runCmdInStagesAcrossWorkspaces(options): Promise<void>`

Executes an npm script command across all workspace packages in dependency order stages. Packages are grouped into stages where each stage contains packages whose dependencies have been completed in previous stages. Uses fail-fast behavior.

```tsx
import { runCmdInStagesAcrossWorkspaces } from 'ts-repo-utils';

// Run build in dependency order
await runCmdInStagesAcrossWorkspaces({
    rootPackageJsonDir: '../',
    cmd: 'build',
    concurrency: 4,
    filterWorkspacePattern: (name) => !name.includes('experimental'),
});
```

**Options:**

- `rootPackageJsonDir` - Directory containing the root package.json file
- `cmd` - The npm script command to execute in each package
- `concurrency?` - Maximum packages to process simultaneously within each stage (default: 3)
- `filterWorkspacePattern?` - Optional function to filter packages by name
- `dependencyFields?` - Which `package.json` fields the stage ordering is derived from (default: `['dependencies', 'devDependencies', 'peerDependencies']`)

#### `runCmdInParallelAcrossWorkspaces(options): Promise<void>`

Executes an npm script command across all workspace packages in parallel. Uses fail-fast behavior: on the first failure it stops the scripts still running, as `executeParallel` does, and exits the process with code 1.

```tsx
import { runCmdInParallelAcrossWorkspaces } from 'ts-repo-utils';

// Run tests in parallel across all packages
await runCmdInParallelAcrossWorkspaces({
    rootPackageJsonDir: '../',
    cmd: 'test',
    concurrency: 5,
    filterWorkspacePattern: (name) => !name.includes('experimental'),
});
```

**Options:**

- `rootPackageJsonDir` - Directory containing the root package.json file
- `cmd` - The npm script command to execute in each package
- `concurrency?` - Maximum packages to process simultaneously (default: 3)
- `filterWorkspacePattern?` - Optional function to filter packages by name

#### `getWorkspacePackages(rootPackageJsonDir, dependencyFields?): Promise<readonly Package[]>`

Retrieves all workspace packages from a monorepo based on the workspace patterns defined in the root package.json file.

```tsx
import { getWorkspacePackages } from 'ts-repo-utils';

const packages = await getWorkspacePackages('.');

console.log(packages.map((pkg) => pkg.name));
// ['@myorg/package-a', '@myorg/package-b', ...]
```

**Return Type:**

```tsx
import type { JsonValue, ReadonlyRecord } from 'ts-type-forge';

type Package = Readonly<{
    name: string;
    path: string;
    packageJson: JsonValue;
    dependencies: ReadonlyRecord<string, string>;
}>;
```

#### `executeParallel(packages, scriptName, concurrency?): Promise<readonly Readonly<{ code?: number; skipped?: boolean }>[]>`

Executes an npm script across multiple packages in parallel with a concurrency limit. Lower-level function used by `runCmdInParallelAcrossWorkspaces`. Resolves to each package's result in the order of `packages`.

On the first failure — a script that exits with a code other than 0, or one killed by a signal — it starts no further script, stops the scripts still running, waits for them to exit, and then rejects with that failure, so that nothing is still writing when the caller reads it. A script is stopped with `SIGTERM` to it and every process it started, as `ps` lists them, and `SIGKILL` to what is left after 5 seconds, or up to about 9 when `ps` fails or does not answer (`taskkill /T /F` on Windows). If `ps` cannot list the processes within 2 seconds when the stop starts, only the scripts' shells are signalled. If it lists them at the start, but neither the read at the end of the 5 seconds nor the one made after it succeeds, only the shells still running get `SIGKILL`. On Windows, if `taskkill` fails or has not answered within 30 seconds, the shell is killed if it is still running. In each case a warning says that what the scripts started may be left running. A process that is no longer under the script's shell, such as one it left in the background after its shell exited, is not stopped, and the script's output is no longer waited for a second after that. `executeParallel` reports only the failure, not the scripts it stopped, though npm may still print its own error for a script it was running.

```tsx
import { executeParallel, getWorkspacePackages } from 'ts-repo-utils';

const packages = await getWorkspacePackages('.');

await executeParallel(packages, 'lint', 4);
```

#### `executeStages(packages, scriptName, concurrency?): Promise<void>`

Executes an npm script across packages in dependency order stages. Lower-level function used by `runCmdInStagesAcrossWorkspaces`.

```tsx
import { executeStages, getWorkspacePackages } from 'ts-repo-utils';

const packages = await getWorkspacePackages('.');

await executeStages(packages, 'build', 4);
```

**Features:**

- Automatic dependency graph construction
- Topological sorting for correct build order
- Parallel execution within each stage
- Fail-fast behavior on errors: the failing stage's scripts still running are stopped, as `executeParallel` does, and no later stage starts
- Circular dependency detection

## Common Patterns

### Pre-commit Hook

```tsx
import {
    assertExt,
    assertRepoIsClean,
    formatUncommittedFiles,
} from 'ts-repo-utils';

// Validate file extensions
await assertExt({
    directories: [{ path: './src', extension: '.ts' }],
});

// Format changed files
await formatUncommittedFiles();

// Ensure repository is clean (exits if dirty)
await assertRepoIsClean();
```

### Build Pipeline

```tsx
import { $, formatFilesGlob, genIndex } from 'ts-repo-utils';

// Generate barrel exports
await genIndex({ targetDirectory: './src' });

// Type check
await $('tsc --noEmit');

// Build
await $('rollup -c');

// Format output
await formatFilesGlob('dist/**/*.js');
```

### Project Validation

```tsx
import { assertExt, assertPathExists, assertRepoIsClean } from 'ts-repo-utils';

// Check required files exist (exits with code 1 if files don't exist)
await assertPathExists('./package.json', 'Package manifest');

await assertPathExists('./tsconfig.json', 'TypeScript config');

// Validate extensions
await assertExt({
    directories: [
        { path: './src', extension: '.ts' },
        { path: './scripts', extension: '.mjs' },
    ],
});

// Verify clean repository state (exits with code 1 if repo is dirty)
await assertRepoIsClean();
```

## License

Apache-2.0
