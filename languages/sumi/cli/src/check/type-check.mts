import { runNodeScript } from '@sumi-lang/oxlint-config';
import * as path from 'node:path';
import { nativeTscPath } from './native-tsc.mjs';

/** One diagnostic of the native compiler, as `tsc --pretty false` prints it. */
export type TypeCheckDiagnostic = Readonly<{
  /** Absolute; empty for a diagnostic with no location (a config error). */
  filename: string;
  /** 1-based; 0 when the diagnostic has no location. */
  line: number;
  /** `TS<n>`. */
  code: string;
  message: string;
}>;

export type TypeCheckResult = Readonly<{
  diagnostics: readonly TypeCheckDiagnostic[];
  /** The compiler's own text, for printing as is. */
  output: string;

  /**
   * Set when the compiler did not finish normally — it could not be started,
   * its output overran the buffer, it was killed by a signal, or it exited
   * non-zero without printing a diagnostic or with the trace of a crash. The
   * type check is then incomplete: `diagnostics` holds what was printed first,
   * and its being empty must not read as clean.
   */
  failure: string | undefined;
}>;

/**
 * Type-checks the project with the native compiler, no emit. The locked
 * options are already verified at this point (languages/sumi/docs/spec/compiler-options.md),
 * so these diagnostics are the language's.
 */
export const typeCheck = async (
  tsconfigPath: string,
  /** The compiler script run with this Node.js; replaced only by tests. */
  compilerPath: string = nativeTscPath,
): Promise<TypeCheckResult> => {
  const result = await runNodeScript(
    [compilerPath, '-p', tsconfigPath, '--noEmit', '--pretty', 'false'],
    'the native compiler',
  );

  const output = `${result.stdout}${result.stderr}` as const;

  // The compiler prints each file relative to its working directory — this
  // process's, which is also what makes the printed output usable from the
  // terminal it ran in. Resolved against the project directory instead, every
  // filename came out wrong but its basename.
  const diagnostics = parseDiagnostics(output, process.cwd());

  return {
    diagnostics,
    output,
    failure:
      result.failure ??
      statusFailure(result.status, diagnostics.length > 0, result.stderr),
  };
};

/**
 * What a crash leaves on stderr: a Go panic, fatal error or signal names itself
 * at the start of a line, and the trace of an uncaught error in the script that
 * starts the compiler ends with the Node.js version. Text on stderr alone says
 * nothing, since Node.js writes its warnings there too (`NODE_USE_ENV_PROXY=1`
 * under Node.js 22).
 */
const crashTracePattern =
  /^(?:panic: |fatal error: |SIG[A-Z]+: |Node\.js v\d)/mu;

/**
 * The compiler exits non-zero when it reports a diagnostic — 1 for most, 2 for
 * some config errors (a missing `files` entry) — so a non-zero status is a
 * failure only when nothing was parsed, or when stderr shows a crash: a Go panic
 * also exits 2, and the diagnostics printed before it are not all there are.
 */
const statusFailure = (
  status: number | null,
  hasDiagnostics: boolean,
  stderr: string,
): string | undefined =>
  status === 0
    ? undefined
    : !hasDiagnostics
      ? (`the native compiler exited with status ${status ?? 'null'} and reported no diagnostic` as const)
      : crashTracePattern.test(stderr)
        ? (`the native compiler crashed with status ${status ?? 'null'} after some diagnostics` as const)
        : undefined;

const parseDiagnosticLine = (
  text: string,
  workingDir: string,
): TypeCheckDiagnostic | undefined => {
  const marker = 'error TS';

  const markerAt = text.indexOf(marker);

  if (markerAt === -1) {
    return undefined;
  }

  const head = text.slice(0, markerAt);

  const rest = text.slice(markerAt + 'error '.length);

  const codeEnd = rest.indexOf(': ');

  if (codeEnd === -1) {
    return undefined;
  }

  const code = rest.slice(0, codeEnd);

  const message = rest.slice(codeEnd + 2);

  if (head === '') {
    return { filename: '', line: 0, code, message };
  }

  // `<file>(<line>,<column>): `
  if (!head.endsWith('): ')) {
    return undefined;
  }

  const open = head.lastIndexOf('(');

  if (open === -1) {
    return undefined;
  }

  const lineText = head.slice(open + 1, -3).split(',', 1)[0] ?? '0';

  return {
    filename: path.resolve(workingDir, head.slice(0, open)),
    line: Number.parseInt(lineText, 10),
    code,
    message,
  };
};

/**
 * `src/a.mts(3,7): error TS2322: Type 'string' is not ...` — a diagnostic with
 * a location — or `error TS5083: Cannot read file ...` without one.
 * Continuation lines of a multi-line message carry no `error TS` marker and are
 * skipped (the caller prints the compiler's own text in full).
 */
const parseDiagnostics = (
  output: string,
  workingDir: string,
): readonly TypeCheckDiagnostic[] =>
  output.split('\n').flatMap((text) => {
    const diagnostic = parseDiagnosticLine(text, workingDir);

    return diagnostic === undefined ? [] : [diagnostic];
  });
