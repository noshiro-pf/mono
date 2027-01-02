import { AsyncLocalStorage } from 'node:async_hooks';
import type { ExecException } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as prettier from 'prettier';
import { Arr, isNotUndefined, pipe, Result } from 'ts-data-forge';
import { pathExists } from './assert-path-exists.mjs';
import {
  getDiffFrom,
  getGitRoot,
  getModifiedFiles,
  getStagedFiles,
  getUntrackedFiles,
} from './diff.mjs';
import { glob } from './glob.mjs';

/**
 * Format a list of files using Prettier
 *
 * @param files - Array of file paths to format
 */
export const formatFiles = async (
  files: readonly string[],
  options?: Readonly<{
    silent?: boolean;
    ignore?: false | ((filePath: string) => boolean);
    ignoreUnknown?: boolean;
  }>,
): Promise<Result<undefined, readonly unknown[]>> => {
  const silent = options?.silent ?? false;

  const noIgnore = options?.ignore === false;

  const conditionalEcho = silent ? () => {} : console.info;

  if (Arr.isEmpty(files)) {
    conditionalEcho('No files to format');

    return Result.ok(undefined);
  }

  conditionalEcho(`Formatting ${files.length} files...`);

  // Prettier caches the configuration it resolves, `.editorconfig` included
  // (since 3.10 also for each `.editorconfig` path it looked up, found or not,
  // which a file new to that directory then shares), until told to forget it.
  // Clearing it makes each call read the configuration as it stands, as a run
  // of the CLI does. This also clears Prettier's plugin cache, and both are the
  // process's: any other use of Prettier in it resolves its configuration and
  // plugins again too.
  await prettier.clearConfigCache();

  // Get git root for display purposes
  const gitRootResult = await getGitRoot({ silent: true });

  const gitRoot = Result.isOk(gitRootResult) ? gitRootResult.value : undefined;

  // Helper function to get display path (relative to git root if available)
  const getDisplayPath = (filePath: string): string => {
    if (gitRoot === undefined) {
      return filePath;
    }

    const relativePath = path.relative(gitRoot, filePath);

    return relativePath.startsWith('..') ? filePath : relativePath;
  };

  // Skips are counted rather than named. A repository can hand this function
  // thousands of files it will not touch — a subtree formatted by another tool,
  // or a first diff that contains a whole imported directory — and a line each
  // is both unreadable and enough output to overflow the stdout buffer of a
  // parent process capturing this run.
  const mut_skipped = { nonExistent: 0, ignored: 0, noParser: 0 };

  // Format each file
  const formatAll = async (): Promise<
    readonly PromiseSettledResult<Result<undefined, unknown>>[]
  > =>
    // NOTE: Using Promise.allSettled to ensure all files are processed even if some fail
    Promise.allSettled(
      files.map(async (filePath) => {
        try {
          // Check if file exists first
          if (!(await pathExists(filePath))) {
            mut_skipped.nonExistent += 1;

            return Result.ok(undefined);
          }

          if (!noIgnore && (options?.ignore ?? defaultIgnoreFn)(filePath)) {
            mut_skipped.ignored += 1;

            return Result.ok(undefined);
          }

          // Check if file is ignored by prettier
          const fileInfo = await prettier.getFileInfo(filePath, {
            ignorePath: '.prettierignore',
          });

          if (!noIgnore && fileInfo.ignored) {
            mut_skipped.ignored += 1;

            return Result.ok(undefined);
          }

          // Not tied to `ignore: false`, which turns off the ignore rules
          // alone: a file with no parser cannot be formatted either way.
          if (
            (options?.ignoreUnknown ?? true) &&
            fileInfo.inferredParser === null
          ) {
            mut_skipped.noParser += 1;

            return Result.ok(undefined);
          }

          // Read file content
          // eslint-disable-next-line security/detect-non-literal-fs-filename
          const content = await fs.readFile(filePath, 'utf8');

          // Resolve the config for this file as the Prettier CLI does, which
          // reads `.editorconfig`; the API does only when asked. Without it a
          // `max_line_length` there is ignored, and this formatter and the
          // checks that read the CLI's width keep undoing each other.
          const prettierOptions = await prettier.resolveConfig(filePath, {
            editorconfig: true,
          });

          // Format the content
          const formatted = await prettier.format(content, {
            ...prettierOptions,
            filepath: filePath,
          });

          // Only write if content changed
          if (formatted === content) {
            conditionalEcho(`Unchanged: ${getDisplayPath(filePath)}`);
          } else {
            // eslint-disable-next-line security/detect-non-literal-fs-filename
            await fs.writeFile(filePath, formatted, 'utf8');

            conditionalEcho(`Formatted: ${getDisplayPath(filePath)}`);
          }

          return Result.ok(undefined);
        } catch (error) {
          if (!silent) {
            console.error(
              `Error formatting ${getDisplayPath(filePath)}:`,
              error,
            );
          }

          return Result.err(error);
        }
      }),
    );

  // Prettier's API logs nothing itself, but a plugin or a bundled parser (YAML,
  // PostCSS) may write to the console, and no Prettier option stops that.
  const results = await (silent ? withConsoleMuted(formatAll) : formatAll());

  const skipReport = [
    mut_skipped.ignored === 0 ? '' : `${mut_skipped.ignored} ignored`,
    mut_skipped.noParser === 0 ? '' : `${mut_skipped.noParser} with no parser`,
    mut_skipped.nonExistent === 0
      ? ''
      : `${mut_skipped.nonExistent} non-existent`,
  ].filter((part) => part !== '');

  if (Arr.isNonEmpty(skipReport)) {
    conditionalEcho(`Skipped ${skipReport.join(', ')}.`);
  }

  if (results.every((r) => r.status === 'fulfilled')) {
    const fulfilled = results.map((r) => r.value);

    return fulfilled.every(Result.isOk)
      ? Result.ok(undefined)
      : Result.err(fulfilled.filter(Result.isErr).map((r) => r.value));
  }

  return Result.err(
    results
      .filter((r) => r.status === 'rejected')
      .map((r): unknown => r.reason),
  );
};

/**
 * Format files matching the given glob pattern using Prettier
 *
 * @param pathGlob - Glob pattern to match files
 */
export const formatFilesGlob = async (
  pathGlob: string,
  options?: Readonly<{
    silent?: boolean;
    ignoreUnknown?: boolean;
    ignore?: false | ((filePath: string) => boolean);
  }>,
): Promise<Result<undefined, unknown>> => {
  const silent = options?.silent ?? false;

  const ignoreUnknown = options?.ignoreUnknown ?? true;

  const ignore = options?.ignore;

  const conditionalEcho = silent ? () => {} : console.info;

  // Find all files matching the glob
  const globResult = await glob(pathGlob, {
    absolute: true,
    ignore: ignore === false ? [] : ['**/node_modules/**', '**/.git/**'],
    dot: true,
  });

  if (Result.isErr(globResult)) {
    const error = globResult.value;

    if (!silent) {
      console.error('Error in formatFiles:', error);
    }

    return Result.err(error);
  }

  const files = globResult.value;

  if (Arr.isEmpty(files)) {
    conditionalEcho('No files found matching pattern:', pathGlob);

    return Result.ok(undefined);
  }

  return formatFiles(files, { silent, ignoreUnknown, ignore });
};

/**
 * Format only files that have been changed (git status)
 *
 * @param options - Options for formatting
 * @param options.cwd - If provided, only files within this directory will be
 *   formatted. Relative paths are resolved against `process.cwd()`. Defaults to
 *   undefined (no filtering; all changed files in the repository are
 *   formatted).
 */
export const formatUncommittedFiles = async (
  options?: Readonly<{
    untracked?: boolean;
    modified?: boolean;
    staged?: boolean;
    silent?: boolean;
    ignoreUnknown?: boolean;
    ignore?: false | ((filePath: string) => boolean);
    cwd?: string;
  }>,
): Promise<
  Result<
    undefined,
    ExecException | Readonly<{ message: string }> | readonly unknown[]
  >
> => {
  const {
    untracked = true,
    modified = true,
    staged = true,
    silent = false,
    ignoreUnknown = true,
    ignore,
    cwd,
  } = options ?? {};

  const mut_files: string[] = [];

  if (untracked) {
    const untrackedFilesResult = await getUntrackedFiles({ silent });

    if (Result.isErr(untrackedFilesResult)) {
      if (!silent) {
        console.error(
          'Error getting changed files:',
          untrackedFilesResult.value,
        );
      }

      return untrackedFilesResult;
    }

    mut_files.push(...untrackedFilesResult.value);
  }

  if (modified) {
    const diffFilesResult = await getModifiedFiles({ silent });

    if (Result.isErr(diffFilesResult)) {
      if (!silent) {
        console.error('Error getting changed files:', diffFilesResult.value);
      }

      return diffFilesResult;
    }

    mut_files.push(...diffFilesResult.value);
  }

  if (staged) {
    const stagedFilesResult = await getStagedFiles({ silent });

    if (Result.isErr(stagedFilesResult)) {
      if (!silent) {
        console.error('Error getting changed files:', stagedFilesResult.value);
      }

      return stagedFilesResult;
    }

    mut_files.push(...stagedFilesResult.value);
  }

  return formatFiles(filterFilesByCwd(Arr.uniq(mut_files), cwd), {
    silent,
    ignoreUnknown,
    ignore,
  });
};

/**
 * Format only files that differ from the specified base branch or commit
 *
 * @param base - Base branch name or commit hash to compare against (defaults to
 *   'main'). It names exactly one revision and reaches `git` as a single
 *   argument; see {@link getDiffFrom}.
 * @param options - Options for formatting
 * @param options.includeUntracked - Include untracked files in addition to diff
 *   files (default is true)
 * @param options.includeStaged - Include staged files in addition to diff files
 *   (default is true)
 * @param options.silent - Silent mode to suppress command output (default is
 *   false)
 */
export const formatDiffFrom = async (
  base: string,
  options?: Readonly<{
    includeUntracked?: boolean;
    includeModified?: boolean;
    includeStaged?: boolean;
    silent?: boolean;
    ignoreUnknown?: boolean;
    ignore?: false | ((filePath: string) => boolean);
    /**
     * If provided, only files within this directory will be formatted.
     * Relative paths are resolved against `process.cwd()`. Defaults to
     * undefined (no filtering; all changed files in the repository are
     * formatted).
     */
    cwd?: string;
  }>,
): Promise<
  Result<
    undefined,
    | ExecException
    | Readonly<{
        message: string;
      }>
    | readonly unknown[]
  >
> => {
  // const silent = options?.silent ?? false;
  const {
    silent = false,
    includeUntracked = true,
    includeModified = true,
    includeStaged = true,
    ignoreUnknown = true,
    ignore,
    cwd,
  } = options ?? {};

  const conditionalEcho = silent ? () => {} : console.info;

  // Get files that differ from base branch/commit (excluding deleted files)
  const diffFromBaseResult = await getDiffFrom(base, {
    silent,
  });

  if (Result.isErr(diffFromBaseResult)) {
    if (!silent) {
      console.error('Error getting changed files:', diffFromBaseResult.value);
    }

    return diffFromBaseResult;
  }

  const diffFiles = diffFromBaseResult.value;

  const mut_allFiles: string[] = diffFiles.slice();

  // If includeUntracked is true, also get untracked files
  for (const { type, flag, fn } of [
    { type: 'untracked', flag: includeUntracked, fn: getUntrackedFiles },
    { type: 'modified', flag: includeModified, fn: getModifiedFiles },
    { type: 'staged', flag: includeStaged, fn: getStagedFiles },
  ]) {
    if (!flag) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop
    const filesResult = await fn({ silent });

    if (Result.isErr(filesResult)) {
      if (!silent) {
        console.error(`Error getting ${type} files:`, filesResult.value);
      }

      return filesResult;
    }

    const files = filesResult.value;

    // Combine and deduplicate files
    mut_allFiles.push(...files);
  }

  const allFiles = filterFilesByCwd(Arr.uniq(mut_allFiles), cwd);

  if (!silent) {
    const includedFileTypes = [
      includeUntracked ? 'untracked files' : undefined,
      includeModified ? 'modified files' : undefined,
      includeStaged ? 'staged files' : undefined,
    ].filter(isNotUndefined);

    const message = [
      `Formatting files that differ from ${base}`,
      includedFileTypes
        .map((s, i) =>
          i !== includedFileTypes.length - 1 ? `, ${s}` : ` and ${s}`,
        )
        .join(''),
    ].join('');

    conditionalEcho(`${message}:`, allFiles);
  }

  if (Arr.isEmpty(allFiles)) {
    conditionalEcho('No files to format');

    return Result.ok(undefined);
  }

  return formatFiles(allFiles, {
    silent,
    ignoreUnknown,
    ignore,
  });
};

/**
 * The console methods {@link withConsoleMuted} mutes: everything that writes to
 * stdout, and `warn`, which plugins use for chatter. Node prints `assert`,
 * `count`, `group` and `time*` through `log` or `warn`, so those are muted too;
 * `error` and `trace` are left alone.
 */
const mutedConsoleMethods = [
  'debug',
  'dir',
  'dirxml',
  'info',
  'log',
  'table',
  'warn',
] as const;

type MutedConsoleMethod = (typeof mutedConsoleMethods)[number];

/** A wrapper on the console, with the descriptor it replaced. */
type InstalledConsoleWrapper = Readonly<{
  wrapper: (...args: readonly unknown[]) => unknown;
  replaced: PropertyDescriptor | undefined;
}>;

/** Set inside a {@link withConsoleMuted} run, and only there. */
const consoleMutedContext = new AsyncLocalStorage<true>();

/**
 * The console {@link withConsoleMuted} installed its wrappers on, each wrapper
 * with the descriptor it replaced, and how many runs are using them.
 */
const mut_consoleMuting: {
  depth: number;
  target: Console | undefined;
  readonly installed: Map<MutedConsoleMethod, InstalledConsoleWrapper>;
} = {
  depth: 0,
  target: undefined,
  installed: new Map<MutedConsoleMethod, InstalledConsoleWrapper>(),
};

const installConsoleWrappers = (): void => {
  const target = console;

  mut_consoleMuting.target = target;

  for (const method of mutedConsoleMethods) {
    const original: unknown = Reflect.get(target, method);

    if (typeof original !== 'function') {
      continue;
    }

    const replaced = Object.getOwnPropertyDescriptor(target, method);

    // Forwards to the method it replaced, never to what the console holds now:
    // a replacement that calls through would otherwise loop back here.
    const wrapper = (...args: readonly unknown[]): unknown =>
      consoleMutedContext.getStore() === true
        ? undefined
        : Reflect.apply(original, target, args);

    // Reflect.defineProperty reports a frozen console by returning false; that
    // method is then left as it is.
    if (
      Reflect.defineProperty(target, method, {
        enumerable: replaced?.enumerable ?? true,
        value: wrapper,
        writable: true,
        configurable: true,
      })
    ) {
      mut_consoleMuting.installed.set(method, { wrapper, replaced });
    }
  }
};

const removeConsoleWrappers = (): void => {
  const target = mut_consoleMuting.target;

  if (target !== undefined) {
    for (const [method, { wrapper, replaced }] of mut_consoleMuting.installed) {
      // Something else replaced the method during the run; leave it there.
      if (Reflect.get(target, method) !== wrapper) {
        continue;
      }

      if (replaced === undefined) {
        // The method was inherited, so dropping the own wrapper restores it.
        Reflect.deleteProperty(target, method);
      } else {
        Reflect.defineProperty(target, method, replaced);
      }
    }
  }

  mut_consoleMuting.installed.clear();

  mut_consoleMuting.target = undefined;
};

/**
 * Run `run` with the console methods in {@link mutedConsoleMethods} dropping
 * what is printed from inside it.
 *
 * The methods are replaced, for as long as any run is going, by wrappers that
 * drop a call made from the run's async context and forward any other. So work
 * running alongside still prints, and a module that keeps a reference to a
 * wrapper (one Prettier loads during the run) goes on printing once the run
 * ends.
 */
const withConsoleMuted = async <T,>(run: () => Promise<T>): Promise<T> => {
  mut_consoleMuting.depth += 1;

  try {
    if (mut_consoleMuting.depth === 1) {
      installConsoleWrappers();
    }

    return await consoleMutedContext.run(true, run);
  } finally {
    mut_consoleMuting.depth -= 1;

    if (mut_consoleMuting.depth === 0) {
      removeConsoleWrappers();
    }
  }
};

const defaultIgnoreFn = (filePath: string): boolean => {
  const filename = path.basename(filePath);

  return (
    ignoreFiles.has(filename) ||
    filename.startsWith('.env') ||
    ignoreExtensions.some((ext) => filePath.endsWith(ext)) ||
    pipe(filePath.split(path.sep)).map((pathSegments) =>
      pathSegments.some((segment) => ignoreDirs.includes(segment)),
    ).value
  );
};

const ignoreFiles: ReadonlySet<string> = new Set<string>([
  '.DS_Store',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'LICENSE',
  '.prettierignore',
  '.editorconfig',
  '.gitignore',
  '.npmignore',
  '.envrc',
  '.nvmrc',
  '.npmrc',
]);

const ignoreExtensions: readonly `.${string}`[] = [
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.bmp',
  '.tiff',
  '.bak',
  '.log',
  '.zip',
  '.tar',
  '.gz',
  '.7z',
  '.mp3',
  '.mp4',
  '.avi',
  '.mkv',
  '.tsbuildinfo',
] as const;

const ignoreDirs: readonly string[] = [
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  '.cache',
  '.vscode',
  '.yarn',
  '.wireit',
] as const;

/**
 * Filter a list of file paths to those inside `cwd`. If `cwd` is undefined,
 * returns the original list unchanged. Relative `cwd` is resolved against
 * `process.cwd()`.
 */
const filterFilesByCwd = (
  files: readonly string[],
  cwd: string | undefined,
): readonly string[] => {
  if (cwd === undefined) {
    return files;
  }

  const resolvedCwd = path.resolve(cwd);

  const cwdWithSep = resolvedCwd.endsWith(path.sep)
    ? resolvedCwd
    : (`${resolvedCwd}${path.sep}` as const);

  return files.filter((file) => {
    const absFile = path.isAbsolute(file) ? file : path.resolve(file);

    return absFile === resolvedCwd || absFile.startsWith(cwdWithSep);
  });
};
