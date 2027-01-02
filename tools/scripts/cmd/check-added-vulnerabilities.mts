import * as fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import type { ReadonlyRecord } from 'ts-type-forge';

/**
 * Fails a pull request that adds a dependency with a known vulnerability, from
 * `verify-lockfile.yml`, under plain `node` before anything is installed.
 *
 * **What it reads** is GitHub's dependency graph: the comparison of the pull
 * request's base and head (`GET /repos/{owner}/{repo}/dependency-graph/compare`),
 * which GitHub builds from `pnpm-lock.yaml` and every `package.json`, and the
 * advisories of the GitHub Advisory Database each added version is affected by.
 * The same comparison is what GitHub's `dependency-review-action` reads; this
 * reads it with `fetch` instead, so that no third-party action and no pin of
 * one is added to a job that otherwise runs nothing but `git` and the lockfile
 * extension.
 *
 * **Only what the pull request adds is judged.** A version already on the base
 * that has an advisory is Dependabot's to report (its alerts are on), not a
 * reason to hold every pull request until it is fixed; one the pull request
 * removes is good news. So a dependency is refused when its version is `added`
 * and an advisory affects it, whatever its severity, unless the advisory is in
 * {@link ALLOWED_ADVISORIES} with its reason.
 *
 * **The verdict is not a property of the tree**: the same head passes today and
 * fails once an advisory is published. That is why this runs here, in a job
 * whose result is never reused (`check-gates.yml` does not gate it), and not in
 * `check:root`.
 *
 * **A comparison GitHub has not built yet** is asked for again, for up to
 * {@link waitForSnapshotMs}: the dependency graph reads a pushed commit's
 * manifests after the push, and a pull request run that starts first gets 404
 * for it. A comparison still missing after that is a failure without a verdict,
 * never a pass.
 */
export const main = async (env: Readonly<Env>): Promise<number> => {
  const read = readInputs(env);

  if (typeof read === 'string') {
    console.error(`❌ ${read}`);

    return 1;
  }

  const changes = await fetchComparison(read, fetch);

  if (typeof changes === 'string') {
    console.error(`❌ ${changes}`);

    return 1;
  }

  const refused = refusedChanges(changes, ALLOWED_ADVISORIES);

  if (refused.length === 0) {
    console.info(
      `No dependency this pull request adds has a known vulnerability (${changes.filter((change) => change.change_type === 'added').length} added, of ${changes.length} changed).`,
    );

    return 0;
  }

  console.error(describeRefused(refused));

  return 1;
};

/**
 * The advisories a pull request may add a dependency affected by, each with
 * why. An entry is an advisory's GHSA id, as the comparison names it.
 */
export const ALLOWED_ADVISORIES: ReadonlyMap<string, string> = new Map<
  string,
  string
>();

export type Env = ReadonlyRecord<string, string | undefined>;

export type Inputs = Readonly<{
  repository: string;
  base: string;
  head: string;
  token: string;
}>;

/** The comparison's entries, as far as this reads them. */
export type DependencyChange = Readonly<{
  change_type: string;
  manifest: string;
  ecosystem: string;
  name: string;
  version: string;
  vulnerabilities: readonly Readonly<{
    severity: string;
    advisory_ghsa_id: string;
    advisory_summary: string;
    advisory_url: string;
  }>[];
}>;

export type Refused = Readonly<{
  change: DependencyChange;
  advisories: DependencyChange['vulnerabilities'];
}>;

/** How long a comparison GitHub has not built yet is waited for. */
export const waitForSnapshotMs = 120_000;

/**
 * The repository (`owner/name`), the base and head commits (full SHAs: a branch
 * name may hold a `/` or a `.`, which the comparison's path cannot take) and
 * the token, from the environment the step sets; or what is missing.
 */
export const readInputs = (env: Env): Inputs | string => {
  const repository = env['GITHUB_REPOSITORY'] ?? '';

  const base = env['BASE_SHA'] ?? '';

  const head = env['HEAD_SHA'] ?? '';

  const token = env['GH_TOKEN'] ?? '';

  const problems = [
    ...(/^[\w.-]+\/[\w.-]+$/u.test(repository)
      ? ([] as const)
      : (['GITHUB_REPOSITORY is not owner/name'] as const)),
    ...(/^[0-9a-f]{40}$/u.test(base)
      ? ([] as const)
      : (['BASE_SHA is not a commit SHA'] as const)),
    ...(/^[0-9a-f]{40}$/u.test(head)
      ? ([] as const)
      : (['HEAD_SHA is not a commit SHA'] as const)),
    ...(token === '' ? (['GH_TOKEN is not set'] as const) : ([] as const)),
  ] as const;

  return problems.length === 0
    ? { repository, base, head, token }
    : problems.join('; ');
};

/**
 * The comparison of `base` and `head`, or why there is none. A 404, which is a
 * comparison not built yet, is asked again every 10 seconds until `waitMs` has
 * passed.
 */
export const fetchComparison = async (
  { repository, base, head, token }: Inputs,
  fetchFn: typeof globalThis.fetch,
  {
    waitMs = waitForSnapshotMs,
    pauseMs = 10_000,
  }: Readonly<{ waitMs?: number; pauseMs?: number }> = {},
): Promise<readonly DependencyChange[] | string> => {
  const url =
    `https://api.github.com/repos/${repository}/dependency-graph/compare/${base}...${head}` as const;

  const deadline = Date.now() + waitMs;

  for (;;) {
    const response = await fetchFn(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });

    if (response.ok) {
      const body: unknown = await response.json();

      return isComparison(body)
        ? body
        : 'the dependency graph comparison is not in the shape GitHub documents';
    }

    if (response.status !== 404 || Date.now() + pauseMs > deadline) {
      const text = await response.text();

      return `the dependency graph comparison ${base.slice(0, 7)}...${head.slice(0, 7)} answered ${response.status}: ${text.slice(0, 500)}`;
    }

    await sleep(pauseMs);
  }
};

/**
 * Each added dependency that an advisory not in `allowed` affects, with those
 * advisories.
 */
export const refusedChanges = (
  changes: readonly DependencyChange[],
  allowed: ReadonlyMap<string, string>,
): readonly Refused[] =>
  changes
    .filter((change) => change.change_type === 'added')
    .map((change) => ({
      change,
      advisories: change.vulnerabilities.filter(
        (advisory) => !allowed.has(advisory.advisory_ghsa_id),
      ),
    }))
    .filter(({ advisories }) => advisories.length > 0);

/** The failure: each refused dependency, its advisories and the way out. */
export const describeRefused = (refused: readonly Refused[]): string =>
  [
    '❌ This pull request adds dependencies with a known vulnerability:',
    '',
    ...refused.flatMap(({ change, advisories }) => [
      `  ${change.name}@${change.version} (${change.ecosystem}, ${change.manifest})`,
      ...advisories.map(
        (advisory) =>
          `    ${advisory.severity} ${advisory.advisory_ghsa_id}: ${advisory.advisory_summary} ${advisory.advisory_url}`,
      ),
    ]),
    '',
    'Take a version the advisory does not affect (a newer one, or an override in',
    'pnpm-workspace.yaml for a transitive one). When the advisory does not apply',
    'here, add its GHSA id with the reason to ALLOWED_ADVISORIES in',
    'tools/scripts/cmd/check-added-vulnerabilities.mts.',
  ].join('\n');

const isRecord = (value: unknown): value is ReadonlyRecord<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isComparison = (value: unknown): value is readonly DependencyChange[] =>
  Array.isArray(value) &&
  value.every(
    (change: unknown) =>
      isRecord(change) &&
      typeof change['change_type'] === 'string' &&
      typeof change['manifest'] === 'string' &&
      typeof change['ecosystem'] === 'string' &&
      typeof change['name'] === 'string' &&
      typeof change['version'] === 'string' &&
      Array.isArray(change['vulnerabilities']) &&
      change['vulnerabilities'].every(
        (advisory: unknown) =>
          isRecord(advisory) &&
          typeof advisory['severity'] === 'string' &&
          typeof advisory['advisory_ghsa_id'] === 'string' &&
          typeof advisory['advisory_summary'] === 'string' &&
          typeof advisory['advisory_url'] === 'string',
      ),
  );

/**
 * `isDirectlyExecuted` from `ts-repo-utils`, inlined: this runs with `node`
 * alone (see the header).
 */
const isDirectlyExecuted = (fileUrl: string): boolean =>
  process.argv[1] !== undefined &&
  // eslint-disable-next-line security/detect-non-literal-fs-filename
  fs.realpathSync(fileURLToPath(fileUrl)) === fs.realpathSync(process.argv[1]);

if (isDirectlyExecuted(import.meta.url)) {
  process.exit(await main(process.env));
}
