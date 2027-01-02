#!/usr/bin/env node

import * as cmd from 'cmd-ts';
import { Result } from 'ts-data-forge';
import type { ReadonlyRecord } from 'ts-type-forge';
import { runCheck, type CheckResult } from '../check/index.mjs';

/**
 * The `sumi` command (D-46). One verb set for every tier; a project's tier
 * decides what a verb does. Only the lint tier exists, so `check` is the verb
 * that works; the others are reserved and say so.
 */

const check = cmd.command({
  name: 'check',
  description:
    'Run the whole Sumi check: locked compilerOptions, type check (native tsc), lint (oxlint preset).',
  args: {
    project: cmd.positional({
      type: cmd.string,
      displayName: 'project',
      description: 'A tsconfig path, or a directory holding tsconfig.json.',
    }),
  },
  handler: async ({ project }) => {
    const result = await runCheck(project);

    if (Result.isErr(result)) {
      console.error(result.value);

      process.exit(2);
    }

    process.exit(report(result.value));
  },
});

type ReservedCommand = ReturnType<
  // A reserved command takes no arguments, so its args record is empty.
  // eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type
  typeof cmd.command<ReadonlyRecord<never, never>, () => never>
>;

const reserved = (name: string, description: string): ReservedCommand =>
  cmd.command({
    name,
    description: `${description} (reserved — not implemented in the lint tier)`,
    args: {},
    handler: () => {
      console.error(
        `sumi ${name} is reserved for a later tier (languages/sumi/docs/decisions.md, D-46) and does nothing yet.`,
      );

      process.exit(2);
    },
  });

const sumi = cmd.subcommands({
  name: 'sumi',
  description: 'The Sumi language tools.',
  cmds: {
    check,
    build: reserved('build', 'Emit TypeScript from the sources'),
    eject: reserved('eject', 'Rewrite the sources down one tier'),
    test: reserved('test', 'Run the tests'),
    fix: reserved('fix', 'Apply the fixers and codemods'),
    init: reserved('init', 'Write the configuration files'),
  },
});

/** Prints the result the way the CLI shows it; returns the exit code. */
const report = (result: CheckResult): number => {
  if (result.kind === 'config-violation') {
    console.error(
      `${result.tsconfigPath}: the effective compilerOptions differ from the Sumi lock (languages/sumi/docs/spec/compiler-options.md). Nothing else was checked.`,
    );

    for (const violation of result.violations) {
      console.error(
        `  ${violation.option}: expected ${JSON.stringify(violation.expected)}, got ${JSON.stringify(violation.actual)}`,
      );
    }

    return 1;
  }

  if (
    (result.typeCheck.diagnostics.length > 0 ||
      result.typeCheck.failure !== undefined) &&
    result.typeCheck.output.trim() !== ''
  ) {
    console.error(result.typeCheck.output.trimEnd());
  }

  if (result.typeCheck.failure !== undefined) {
    console.error(`sumi check: ${result.typeCheck.failure}.`);
  }

  for (const diagnostic of result.lint.diagnostics) {
    console.error(
      `${diagnostic.filename}(${diagnostic.line}): ${diagnostic.code}: ${diagnostic.message}`,
    );
  }

  for (const unused of result.unusedExpectErrors) {
    console.error(
      unused.fileScoped
        ? `${unused.filename}(${unused.line}): unused @sumi-expect-error-file: ${unused.ruleId} was not reported in this file.`
        : `${unused.filename}(${unused.line}): unused @sumi-expect-error: ${unused.ruleId} was not reported on the next line.`,
    );
  }

  for (const invalid of result.invalidExpectErrors) {
    console.error(`${invalid.filename}(${invalid.line}): ${invalid.message}`);
  }

  for (const directive of result.silencingDirectives) {
    console.error(
      `${directive.filename}(${directive.line}): ${directive.message}`,
    );
  }

  if (result.lint.stderr.trim() !== '') {
    console.error(result.lint.stderr.trimEnd());
  }

  if (result.lint.failure !== undefined) {
    console.error(`sumi check: ${result.lint.failure}`);
  }

  for (const diagnostic of result.checker.diagnostics) {
    console.error(
      `${diagnostic.fileName}(${diagnostic.line},${diagnostic.column}): ${diagnostic.ruleId}: ${diagnostic.message}`,
    );
  }

  if (result.checker.error !== undefined) {
    console.error(result.checker.error);
  }

  // Not reported as unused, since nothing checked them: deleting one now would
  // bring its violation back once its rule runs again.
  for (const unevaluated of result.unevaluatedExpectErrors) {
    console.error(
      `${unevaluated.filename}(${unevaluated.line}): ${unevaluated.fileScoped ? '@sumi-expect-error-file' : '@sumi-expect-error'} not evaluated: ${unevaluated.ruleId} may not have run on this file.`,
    );
  }

  console.error(
    result.ok
      ? `sumi check: ${result.fileCount} files, no problems.`
      : `sumi check: ${result.fileCount} files, ${result.typeCheck.failure === undefined ? '' : 'type check incomplete, '}${result.lint.failure === undefined ? '' : 'lint incomplete, '}${result.checker.error === undefined ? '' : 'checker incomplete, '}${result.typeCheck.diagnostics.length} type errors, ${result.lint.diagnostics.length + result.checker.diagnostics.length} lint problems, ${result.unusedExpectErrors.length} unused @sumi-expect-error, ${result.unevaluatedExpectErrors.length} not evaluated, ${result.invalidExpectErrors.length} invalid @sumi-expect-error, ${result.silencingDirectives.length} oxlint-disable directives silencing a Sumi rule.`,
  );

  return result.ok ? 0 : 1;
};

await cmd.run(cmd.binary(sumi), process.argv);
