/**
 * How a check workflow's matrix job runs its entry: `pnpm run z:ci-job --build
 * <script> --command <script>` (`tools/scripts/cmd/ci-job.mts`, whose
 * `parseArgs` declares its options by these names). The guards that read the
 * workflows (`check-ci-commands.mts`, `check-ci-job-shape.mts`,
 * `check-auto-fix-contexts/main.mts`) and the messages that quote it name it
 * through these, so that renaming an option renames it for every reader.
 */
export const CI_JOB = 'z:ci-job';

/** The `parseArgs` name of the option naming the script to check. */
export const CI_JOB_COMMAND_OPTION = 'command';

/** The `parseArgs` name of the option naming the script built first. */
export const CI_JOB_BUILD_OPTION = 'build';

export const CI_JOB_COMMAND = `--${CI_JOB_COMMAND_OPTION}` as const;

export const CI_JOB_BUILD = `--${CI_JOB_BUILD_OPTION}` as const;
