import {
  allRules,
  implementedRuleIds as checkerRuleIds,
  runRules,
  type CheckerDiagnostic,
} from '@sumi-lang/checker';
import {
  implementedRuleIds as oxlintRuleIds,
  runOxlint,
  type OxlintDiagnostic,
} from '@sumi-lang/oxlint-config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Result } from 'ts-data-forge';
import {
  applyExpectErrors,
  type InvalidExpectError,
  type SilencingDirective,
  type UnusedExpectError,
} from './expect-error.mjs';
import { showConfig } from './show-config.mjs';
import { typeCheck, type TypeCheckResult } from './type-check.mjs';
import {
  validateCompilerOptions,
  type CompilerOptionViolation,
} from './validate-compiler-options.mjs';

/**
 * The outcome of `sumi check` for the lint tier (D-46): the four steps in
 * order, each recorded so the caller can print them.
 *
 * - `config-violation`: the effective compilerOptions differ from the locked
 *   entries. Nothing else ran — a check under overridden options is not the
 *   language's check (D-7 / D-40).
 * - `checked`: the type check, the oxlint preset and the type-aware checker
 *   ran; `ok` is whether all three ran to completion and were clean, every
 *   `@sumi-expect-error` was well-formed and answered, and no `oxlint-disable*`
 *   silenced a Sumi rule.
 */
export type CheckResult = Readonly<
  | {
      kind: 'config-violation';
      tsconfigPath: string;
      violations: readonly CompilerOptionViolation[];
    }
  | {
      kind: 'checked';
      tsconfigPath: string;
      ok: boolean;
      fileCount: number;
      typeCheck: TypeCheckResult;
      lint: Readonly<{
        /** After `@sumi-expect-error` suppression. */
        diagnostics: readonly OxlintDiagnostic[];
        stderr: string;
        /** Why oxlint did not finish or report, when it did not. */
        failure: string | undefined;
      }>;
      checker: Readonly<{
        /** After `@sumi-expect-error` suppression. */
        diagnostics: readonly CheckerDiagnostic[];

        /** Set when the checker could not open the project at all. */
        error: string | undefined;
      }>;

      /**
       * Markers that named a diagnostic which did not appear. A failure in its
       * own right — the directive is an assertion, not a mute button.
       */
      unusedExpectErrors: readonly UnusedExpectError[];
      /**
       * The markers naming a rule of an engine (oxlint, the checker) that
       * failed, or that may have left rules out in the file: not evaluated, so
       * neither used nor unused.
       */
      unevaluatedExpectErrors: readonly UnusedExpectError[];

      /** Marker-like comments that are not markers, and so suppress nothing. */
      invalidExpectErrors: readonly InvalidExpectError[];

      /**
       * `oxlint-disable*` comments that silence a Sumi rule, which only a
       * marker may answer (D-60).
       */
      silencingDirectives: readonly SilencingDirective[];
    }
>;

/**
 * Runs the whole Sumi lint check for one project: locked compilerOptions
 * validation, then the native type check, then the oxlint preset over exactly
 * the files the project's program contains (so the two never disagree about
 * what is in scope), then the type-aware checker (D-55) over the same project.
 *
 * `project` is a tsconfig path or a directory holding `tsconfig.json`.
 */
export const runCheck = async (
  project: string,
  /** The scripts of the compiler and oxlint; replaced only by tests. */
  {
    compilerPath,
    oxlintPath,
  }: Readonly<{ compilerPath?: string; oxlintPath?: string }> = {},
): Promise<Result<CheckResult, string>> => {
  const tsconfigPath = resolveTsconfigPath(project);

  if (Result.isErr(tsconfigPath)) {
    return tsconfigPath;
  }

  const config = await showConfig(tsconfigPath.value);

  if (Result.isErr(config)) {
    return config;
  }

  const violations = validateCompilerOptions(config.value.compilerOptions);

  if (violations.length > 0) {
    return Result.ok({
      kind: 'config-violation',
      tsconfigPath: tsconfigPath.value,
      violations,
    });
  }

  const typeCheckResult = await typeCheck(tsconfigPath.value, compilerPath);

  const lintResult =
    config.value.files.length === 0
      ? ({ diagnostics: [], stderr: '', failure: undefined } as const)
      : await runOxlint(config.value.files, oxlintPath);

  // The checker opens the same tsconfig, so it sees the same program the type
  // check just ran on; `files` is passed only to keep the two from disagreeing
  // about scope when the project pulls in something outside its own roots.
  const projectFiles: ReadonlySet<string> = new Set(config.value.files);

  const checkerResult =
    config.value.files.length === 0
      ? Result.ok<readonly CheckerDiagnostic[]>([])
      : runRules(tsconfigPath.value, allRules, (fileName) =>
          projectFiles.has(fileName),
        );

  const checkerDiagnostics = Result.isOk(checkerResult)
    ? checkerResult.value
    : ([] as const);

  // Both engines at once, because a neutral rule ID is the whole of what a
  // marker says and which engine answered it is not part of that (D-51; the
  // corpus merges the two lists for the same reason). Applying the markers to
  // one engine at a time would report every marker the other engine answered as
  // unused.
  //
  // When an engine failed, its rules were not evaluated: a marker naming one is
  // set apart instead of reported as unused. So is one naming an oxlint rule in
  // a file whose lint may be partial. An ID neither engine implements is unused.
  const expectErrors = applyExpectErrors(
    config.value.files,
    lintResult.diagnostics,
    checkerDiagnostics,
    (ruleId, file) =>
      (checkerRuleIds.has(ruleId) && Result.isErr(checkerResult)) ||
      (oxlintRuleIds.has(ruleId) &&
        (lintResult.failure !== undefined ||
          mayBePartlyLinted(lintResult.diagnostics, file))),
  );

  return Result.ok({
    kind: 'checked',
    tsconfigPath: tsconfigPath.value,
    ok:
      typeCheckResult.diagnostics.length === 0 &&
      typeCheckResult.failure === undefined &&
      lintResult.failure === undefined &&
      expectErrors.lint.length === 0 &&
      expectErrors.checker.length === 0 &&
      expectErrors.unused.length === 0 &&
      expectErrors.unevaluated.length === 0 &&
      expectErrors.invalid.length === 0 &&
      expectErrors.silencingDirectives.length === 0 &&
      Result.isOk(checkerResult),
    fileCount: config.value.files.length,
    typeCheck: typeCheckResult,
    lint: {
      diagnostics: expectErrors.lint,
      stderr: lintResult.stderr,
      failure: lintResult.failure,
    },
    checker: {
      diagnostics: expectErrors.checker,
      error: Result.isErr(checkerResult) ? checkerResult.value : undefined,
    },
    unusedExpectErrors: expectErrors.unused,
    unevaluatedExpectErrors: expectErrors.unevaluated,
    invalidExpectErrors: expectErrors.invalid,
    silencingDirectives: expectErrors.silencingDirectives,
  });
};

/**
 * Whether oxlint may have left rules out in `file`. It runs none of its own on
 * a file with a syntax error, which it reports with no code or as `TS(<n>)`; a
 * plugin rule that throws has no code either; a file it cannot open is named in
 * the message alone; and a tsconfig it refuses, named in place of the files
 * under it, leaves out the type-aware rules.
 */
const mayBePartlyLinted = (
  diagnostics: readonly OxlintDiagnostic[],
  file: string,
): boolean =>
  diagnostics.some(
    ({ code, filename, message }) =>
      code === 'typescript(tsconfig-error)' ||
      (filename === ''
        ? message.includes(file)
        : filename === file && (code === '' || code.startsWith('TS('))),
  );

const resolveTsconfigPath = (project: string): Result<string, string> => {
  const absolute = path.resolve(project);

  // eslint-disable-next-line security/detect-non-literal-fs-filename
  if (!fs.existsSync(absolute)) {
    return Result.err(`No such file or directory: ${absolute}`);
  }

  // eslint-disable-next-line security/detect-non-literal-fs-filename
  const tsconfigPath = fs.statSync(absolute).isDirectory()
    ? path.join(absolute, 'tsconfig.json')
    : absolute;

  // eslint-disable-next-line security/detect-non-literal-fs-filename
  return fs.existsSync(tsconfigPath)
    ? Result.ok(tsconfigPath)
    : Result.err(`No tsconfig.json in ${absolute}`);
};
