import * as path from 'node:path';
import { Obj, Result, unknownToString } from 'ts-data-forge';
import { isDirectlyExecuted } from 'ts-repo-utils';
import type { ReadonlyRecord } from 'ts-type-forge';
import { runFile } from '../lib/child-process.mjs';
import {
  downloadWithFetch,
  installReleaseBinary,
  platformKey,
  readReleaseBinaryPins,
  releaseBinaryCacheDir,
} from '../lib/release-binaries.mjs';
import { projectRootPath } from '../project-root-path.mjs';

/**
 * Runs the pinned zizmor over `.github/` — the workflows, the composite actions
 * under `.github/actions/` — and fails on any finding.
 *
 * zizmor is a security audit of GitHub Actions: a trigger that runs with the
 * base repository's token on a fork's event (`pull_request_target`,
 * `workflow_run`), a value an outsider controls spliced into a `run:`, a token
 * left in the checkout's git config, permissions wider than a job uses. It
 * overlaps actionlint only on the injection, and actionlint does not judge a
 * trigger or a permission at all.
 *
 * **What it is told** is `.github/zizmor.yml`, which says why each rule it
 * changes is changed. A finding that is wrong for its line is silenced there,
 * or by a `# zizmor: ignore[<audit>] <why>` comment on the line, as the three
 * `pull_request_target` triggers already are.
 *
 * **Offline.** The audits that ask GitHub's API (whether a pinned tag still
 * points where it did, whether an action is archived) need a token and give a
 * verdict that is not a property of the tree. `verify-lockfile.yml` already
 * asks the first of them on every pull request, so they are left out, and the
 * verdict depends on the files alone.
 *
 * **The verdict is CI's.** The binary is the one
 * `tools/configs/release-binaries.json` pins, never whatever `PATH` has, and
 * the configuration is named on the command line, so a `zizmor.yml` of the
 * user's or a `ZIZMOR_*` variable changes nothing.
 */
export const checkRepository = async (): Promise<Result<string, string>> => {
  const installed = await installPinnedZizmor();

  if (Result.isErr(installed)) {
    return installed;
  }

  const run = await runZizmor({
    zizmor: installed.value.binary,
    root: projectRootPath,
  });

  return interpretRun({ ...run, version: installed.value.version });
};

/**
 * One zizmor run over `<root>/.github/`, with `<root>/.github/zizmor.yml` as
 * its configuration.
 */
export const runZizmor = ({
  zizmor,
  root,
}: Readonly<{
  /** The path of the zizmor binary. */
  zizmor: string;
  root: string;
}>): ReturnType<typeof runFile> =>
  runFile(zizmor, zizmorArgs, {
    cwd: root,
    env: cleanEnv(process.env),
    maxBuffer: 64 * 1024 * 1024,
  });

/**
 * The arguments: offline, uncoloured, the repository's configuration, and
 * `.github/` as the one input.
 */
export const zizmorArgs: readonly string[] = [
  '--offline',
  '--no-progress',
  '--color=never',
  '--config',
  path.posix.join('.github', 'zizmor.yml'),
  '--',
  '.github/',
] as const;

/**
 * The environment zizmor runs in: the caller's, less the variables that would
 * change what it reads or asks (`GH_TOKEN` and `GITHUB_TOKEN` turn the online
 * audits back on in some versions; `ZIZMOR_*` sets its options).
 */
export const cleanEnv = (
  env: ReadonlyRecord<string, string | undefined>,
): ReadonlyRecord<string, string | undefined> =>
  Obj.map(env, (value, key) =>
    key === 'GH_TOKEN' || key === 'GITHUB_TOKEN' || key.startsWith('ZIZMOR_')
      ? undefined
      : value,
  );

/**
 * The verdict of one zizmor run. zizmor exits 0 when it finds nothing and
 * 10–14 when it finds something (the number is the highest severity found);
 * anything else, a signal included, is a run that reached no verdict.
 */
export const interpretRun = ({
  status,
  stdout,
  stderr,
  error,
  version,
}: Readonly<{
  status: number | null;
  stdout: string;
  stderr: string;
  error?: Readonly<{ message: string }> | undefined;
  version: string;
}>): Result<string, string> => {
  if (error === undefined && status === 0) {
    return Result.ok(`Nothing to report in .github/ (zizmor ${version}).`);
  }

  if (error === undefined && status !== null && 10 <= status && status <= 14) {
    return Result.err(
      [
        `❌ zizmor ${version} reported these:`,
        '',
        stdout.trim(),
        '',
        'Fix the step, or, when the finding is wrong for that line, silence it',
        'with `# zizmor: ignore[<audit>] <why>` on the line, or for a whole',
        'audit in .github/zizmor.yml, with the reason beside it.',
      ].join('\n'),
    );
  }

  return Result.err(
    `❌ zizmor stopped without a verdict (${error?.message ?? `exit status ${status ?? 'none'}`}): ${stderr.trim()}`,
  );
};

/** The pinned zizmor, installed, and its version. */
export const installPinnedZizmor = async (): Promise<
  Result<Readonly<{ binary: string; version: string }>, string>
> => {
  const pins = await readReleaseBinaryPins();

  if (Result.isErr(pins)) {
    return pins;
  }

  const pin = pins.value['zizmor'];

  if (pin === undefined) {
    return Result.err('❌ tools/configs/release-binaries.json pins no zizmor.');
  }

  return Result.map(
    await installReleaseBinary({
      name: 'zizmor',
      pin,
      platform: platformKey(process.platform, process.arch),
      cacheDir: releaseBinaryCacheDir,
      download: downloadWithFetch,
    }),
    (binary) => ({ binary, version: pin.version }),
  );
};

if (isDirectlyExecuted(import.meta.url)) {
  const result = await checkRepository().catch((error: unknown) =>
    Result.err(unknownToString(error)),
  );

  if (Result.isErr(result)) {
    console.error(result.value);

    process.exit(1);
  }

  console.info(result.value);
}
