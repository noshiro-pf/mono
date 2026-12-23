import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Arr, Result } from 'ts-data-forge';
import { isDirectlyExecuted } from 'ts-repo-utils';
import { plural } from '../lib/plural.mjs';
import { listWorkflowFiles } from '../lib/repo-files.mjs';
import { readShellCommands } from '../lib/shell-commands.mjs';
import {
  isPosixShell,
  readWorkflowJobs,
  readWorkflowTriggers,
  type WorkflowJob,
} from '../lib/workflow-jobs.mjs';
import { pathFromRoot } from '../project-root-path.mjs';

/**
 * Holds every job that opens a pull request (`gh pr create`) in a workflow that
 * takes `workflow_dispatch` to the default branch.
 *
 * A dispatch runs on whatever ref it is given, and a job that builds its branch
 * from the checked-out tree and opens it into `main` would then open that ref's
 * commits, which nobody reviewed, under a bot's title, queued or armed as the
 * workflow leaves it: `pnpm-update.yml` (#3508) and `node-support-update.yml` (#3509)
 * both did. The job holds when its own `if:` requires
 * {@link DEFAULT_BRANCH_CONDITION} (it alone, or joined by `&&` with no `||`),
 * or when it needs a job that holds and its `if:` names no status function
 * (`always()`, `failure()`, `cancelled()`, `success()`), so that it is skipped
 * with that job.
 *
 * What opens a pull request here is `gh pr create`, the one way the workflows
 * do; a job that opened one otherwise (an action, `gh api` on `/pulls`) would
 * not be seen. A step of a job that holds no such `if:` is an error when the
 * shell reader cannot read it, or when it is in another language and names
 * `gh`, since either could hide one.
 */
export const checkDispatchDefaultBranch = (): Promise<Result<number, string>> =>
  Result.safeTry(async function* () {
    const paths = yield* Result.safeUnwrap(await listWorkflowFiles());

    const mut_messages: string[] = [];

    for (const workflowPath of paths) {
      const relativePath = pathFromRoot(workflowPath);

      // eslint-disable-next-line security/detect-non-literal-fs-filename -- a workflow file listWorkflowFiles found.
      const text = await fs.readFile(workflowPath, 'utf8');

      const found = findPullRequestJobsOnAnyRef(text);

      if (Result.isErr(found)) {
        mut_messages.push(`${relativePath}: ${found.value}`);

        continue;
      }

      mut_messages.push(
        ...found.value.map(
          (job) =>
            `${relativePath}: job "${job}" opens a pull request, and a dispatch runs it on any ref. Give it \`if: ${DEFAULT_BRANCH_CONDITION}\`, or have it need a job that has it (as pnpm-update.yml's \`commit\` needs \`update\`).`,
        ),
      );
    }

    return Arr.isNonEmpty(mut_messages)
      ? Result.err(mut_messages.join('\n'))
      : Result.ok(paths.length);
  });

/**
 * The jobs of one workflow that open a pull request on any dispatched ref; none
 * when the workflow takes no `workflow_dispatch`.
 */
export const findPullRequestJobsOnAnyRef = (
  text: string,
): Result<readonly string[], string> =>
  Result.safeTry(function* () {
    const triggers = yield* Result.safeUnwrap(readWorkflowTriggers(text));

    if (!triggers.includes('workflow_dispatch')) {
      return Result.ok([]);
    }

    const jobs = yield* Result.safeUnwrap(readWorkflowJobs(text));

    const byName = new Map(jobs.map((job) => [job.name, job] as const));

    const isGated = (job: WorkflowJob, seen: ReadonlySet<string>): boolean => {
      if (job.condition !== undefined && hasDefaultBranchCondition(job)) {
        return true;
      }

      if (job.condition !== undefined && STATUS_FUNCTION.test(job.condition)) {
        return false;
      }

      const visited = new Set<string>([...seen, job.name]);

      return job.needs.some((name) => {
        const needed = byName.get(name);

        return (
          needed !== undefined && !visited.has(name) && isGated(needed, visited)
        );
      });
    };

    const onAnyRef = jobs.filter((job) => !isGated(job, new Set<string>()));

    // The shell reader stops at what it cannot read, and a `gh pr create` after
    // it would go unseen; a gated job may open a pull request anyway.
    const unread = onAnyRef.flatMap((job) =>
      job.steps.flatMap(({ run, shell }, index) =>
        unreadIn(run, shell).map(
          (problem) => `job "${job.name}", step ${index + 1}: ${problem}`,
        ),
      ),
    );

    if (Arr.isNonEmpty(unread)) {
      return Result.err(
        `${unread.join('; ')}. Write it in a form the shell reader reads, or gate the job to the default branch, so that a \`gh pr create\` in it is not missed.`,
      );
    }

    return Result.ok(onAnyRef.filter(opensPullRequest).map(({ name }) => name));
  });

/**
 * The `if:` that runs a job on the default branch only, as `pnpm-update.yml`
 * writes it. The full ref is compared because a tag is not a branch, and
 * `default_branch` is empty in a run a schedule started, hence the fallback.
 */
export const DEFAULT_BRANCH_CONDITION =
  "github.ref == format('refs/heads/{0}', case(github.event.repository.default_branch != '', github.event.repository.default_branch, 'main'))";

/**
 * Another language can spell `gh pr create` any way (`gh "pr" "create"`, an
 * argument list), so a script in one that names `gh` at all is not read;
 * `gh-pages` is not `gh`.
 */
const MENTIONS_GH = /(?<![\w-])gh(?![\w-])/u;

const STATUS_FUNCTION = /\b(?:always|failure|cancelled|success)\s*\(/u;

/** Whitespace taken out, so that a folded `if:` reads as one line. */
const normalize = (expression: string): string =>
  expression.replaceAll(/\s+/gu, '');

/** An `||` anywhere could let another ref through, so it is not accepted. */
const hasDefaultBranchCondition = (job: WorkflowJob): boolean => {
  const condition = normalize(job.condition ?? '');

  return (
    condition.includes(normalize(DEFAULT_BRANCH_CONDITION)) &&
    !condition.includes('||')
  );
};

const readsAsShell = (shell: string | undefined): boolean =>
  shell === undefined || isPosixShell(shell);

/**
 * Why a step's script may hide a `gh pr create`: the shell reader's problems,
 * or a script in another language (`pwsh`, `python`) that names `gh`
 * ({@link MENTIONS_GH}).
 */
const unreadIn = (
  run: string | undefined,
  shell: string | undefined,
): readonly string[] => {
  if (run === undefined) {
    return [];
  }

  if (readsAsShell(shell)) {
    return readShellCommands(run).problems;
  }

  return MENTIONS_GH.test(run)
    ? [
        `a \`${shell ?? ''}\` script that names \`gh\`, which this does not read`,
      ]
    : [];
};

/**
 * A step in the shell runs `gh pr create`; a script in another language has
 * been reported by {@link unreadIn} already. A command is compared by its base
 * name, so `/usr/bin/gh` is `gh`.
 */
const opensPullRequest = (job: WorkflowJob): boolean =>
  job.steps.some(
    ({ run, shell }) =>
      run !== undefined &&
      readsAsShell(shell) &&
      readShellCommands(run).commands.some(
        ([command, sub, action]) =>
          command !== undefined &&
          path.posix.basename(command) === 'gh' &&
          sub === 'pr' &&
          action === 'create',
      ),
  );

if (isDirectlyExecuted(import.meta.url)) {
  const result = await checkDispatchDefaultBranch();

  if (Result.isErr(result)) {
    console.error(result.value);

    process.exit(1);
  }

  console.info(
    `✓ No job opens a pull request from a dispatched ref other than the default branch (${plural(result.value, 'workflow')} read).`,
  );
}
