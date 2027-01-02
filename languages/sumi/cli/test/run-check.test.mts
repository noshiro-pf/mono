import dedent from 'dedent';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Arr, Result } from 'ts-data-forge';
import type { ReadonlyRecord } from 'ts-type-forge';
import { runCheck } from '../src/index.mjs';

const projectRootPath = path.resolve(import.meta.dirname, '..');

/**
 * End to end: a throwaway project per case, its tsconfig extending the base one
 * by path (a package name would need a node_modules), and the real native tsc
 * and oxlint spawned.
 */
const baseTsconfigPath = path.join(projectRootPath, 'tsconfig.base.json');

const makeProject = (
  files: ReadonlyRecord<string, string>,
  compilerOptions: ReadonlyRecord<string, unknown> = {},
): string => {
  // Nested well below the temporary directory: the compiler prints paths
  // relative to its working directory, and a project one level under `/tmp`
  // resolves correctly from anywhere by accident — `..` stops at the root.
  const dir = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), 'sumi-check-')),
    ...Arr.seq(8).map((i) => `nested-${i}`),
  );

  // eslint-disable-next-line security/detect-non-literal-fs-filename
  fs.mkdirSync(dir, { recursive: true });

  // eslint-disable-next-line security/detect-non-literal-fs-filename
  fs.writeFileSync(
    path.join(dir, 'tsconfig.json'),
    JSON.stringify({
      extends: baseTsconfigPath,
      compilerOptions,
      include: ['**/*.mts'],
    }),
  );

  for (const [name, content] of Object.entries(files)) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.writeFileSync(path.join(dir, name), `${content}\n`);
  }

  return dir;
};

describe(runCheck, () => {
  test('a clean project passes', async () => {
    const dir = makeProject({
      'a.mts': dedent`
        export const double = (x: number): number => x * 2;
      `,
    });

    const result = await runCheck(dir);

    assert.isTrue(Result.isOk(result));

    assert.strictEqual(result.value.kind, 'checked');

    if (result.value.kind !== 'checked') {
      return;
    }

    assert.strictEqual(result.value.ok, true);

    assert.strictEqual(result.value.fileCount, 1);

    assert.deepStrictEqual(result.value.typeCheck.diagnostics, []);

    assert.deepStrictEqual(result.value.lint.diagnostics, []);
  });

  test('a compiler that exits non-zero and prints nothing fails the check', async () => {
    const dir = makeProject({
      'a.mts': dedent`
        export const double = (x: number): number => x * 2;
      `,
    });

    const compilerPath = path.join(dir, 'crashing-tsc.mjs');

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.writeFileSync(compilerPath, 'process.exit(2);\n');

    const result = await runCheck(dir, { compilerPath });

    assert.isTrue(Result.isOk(result));

    assert.strictEqual(result.value.kind, 'checked');

    if (result.value.kind !== 'checked') {
      return;
    }

    assert.isFalse(result.value.ok);

    assert.strictEqual(
      result.value.typeCheck.failure,
      'the native compiler exited with status 2 and reported no diagnostic',
    );
  });

  test('a marker no engine could answer, as oxlint failed, is not unused', async () => {
    const dir = makeProject({
      'a.mts': dedent`
        // @sumi-expect-error banned-syntax/no-var
        export var x = 1;
      `,
      'b.mts': dedent`
        // @sumi-expect-error null/no-null-propagation
        export const y = 1;
      `,
      'c.mts': dedent`
        // @sumi-expect-error banned-syntax/no-vars
        export const z = 1;
      `,
    });

    const oxlintPath = path.join(dir, 'killed-oxlint.mjs');

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.writeFileSync(
      oxlintPath,
      dedent`
        process.kill(process.pid, 'SIGKILL');
        setInterval(() => {}, 1000);
      `,
    );

    const result = await runCheck(dir, { oxlintPath });

    assert.isTrue(Result.isOk(result));

    assert.strictEqual(result.value.kind, 'checked');

    if (result.value.kind !== 'checked') {
      return;
    }

    assert.isFalse(result.value.ok);

    assert.strictEqual(
      result.value.lint.failure,
      'oxlint was killed by SIGKILL',
    );

    assert.deepStrictEqual(
      result.value.unevaluatedExpectErrors.map((m) => m.ruleId),
      ['banned-syntax/no-var'],
    );

    // The checker did run, and did not report the one; nothing implements the
    // other, a misspelled ID.
    assert.deepStrictEqual(
      result.value.unusedExpectErrors
        .map((m) => m.ruleId)
        .toSorted((x, y) => x.localeCompare(y)),
      ['banned-syntax/no-vars', 'null/no-null-propagation'],
    );
  });

  test.each([
    ['a syntax error with no code', 'export const y = ;'],
    ['a syntax error with a code', 'export const id = <T>(a: T): T => a;'],
    ['a byte that is not UTF-8', Buffer.from([0x2f, 0x2f, 0xff])],
  ] as const)(
    'a marker in a file oxlint did not lint is not unused (%s)',
    async (_, lastLine) => {
      const dir = makeProject({
        'b.mts': dedent`
          // @sumi-expect-error banned-syntax/no-bitwise
          export const z = 1;
        `,
      });

      const file = path.join(dir, 'a.mts');

      // eslint-disable-next-line security/detect-non-literal-fs-filename
      fs.writeFileSync(
        file,
        dedent`
          // @sumi-expect-error banned-syntax/no-var
          export var x = 1;
        `,
      );

      // eslint-disable-next-line security/detect-non-literal-fs-filename
      fs.appendFileSync(file, '\n');

      // eslint-disable-next-line security/detect-non-literal-fs-filename
      fs.appendFileSync(file, lastLine);

      const result = await runCheck(dir);

      assert.isTrue(Result.isOk(result));

      assert.strictEqual(result.value.kind, 'checked');

      if (result.value.kind !== 'checked') {
        return;
      }

      assert.isFalse(result.value.ok);

      assert.isUndefined(result.value.lint.failure);

      assert.deepStrictEqual(
        result.value.unevaluatedExpectErrors.map((m) => m.ruleId),
        ['banned-syntax/no-var'],
      );

      assert.deepStrictEqual(
        result.value.unusedExpectErrors.map((m) => m.ruleId),
        ['banned-syntax/no-bitwise'],
      );
    },
  );

  test('a file linted in part does not pass, its syntax error answered', async () => {
    const dir = makeProject({
      'a.mts': dedent`
        // @ts-expect-error TS7060
        // @sumi-expect-error compiler/7060
        export const id = <T>(a: T): T => a;
        // @sumi-expect-error banned-syntax/no-var
        export var x = 1;
      `,
    });

    const result = await runCheck(dir);

    assert.isTrue(Result.isOk(result));

    assert.strictEqual(result.value.kind, 'checked');

    if (result.value.kind !== 'checked') {
      return;
    }

    assert.deepStrictEqual(result.value.typeCheck.diagnostics, []);

    assert.deepStrictEqual(result.value.lint.diagnostics, []);

    assert.lengthOf(result.value.unevaluatedExpectErrors, 1);

    assert.isFalse(result.value.ok);
  });

  test('a marker of a type-aware rule is not unused where oxlint refuses the tsconfig', async () => {
    const dir = makeProject({
      'a.mts': dedent`
        declare const u: unknown;
        // @sumi-expect-error banned-syntax/no-unsafe-type-assertion
        export const s = u as string;
      `,
    });

    const checked = path.join(dir, 'tsconfig.check.json');

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.renameSync(path.join(dir, 'tsconfig.json'), checked);

    // The one oxlint finds by itself, which its type-aware half refuses.
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { baseUrl: '.' } }),
    );

    const result = await runCheck(checked);

    assert.isTrue(Result.isOk(result));

    assert.strictEqual(result.value.kind, 'checked');

    if (result.value.kind !== 'checked') {
      return;
    }

    assert.isFalse(result.value.ok);

    assert.deepStrictEqual(result.value.unusedExpectErrors, []);

    assert.deepStrictEqual(
      result.value.unevaluatedExpectErrors.map((m) => m.ruleId),
      ['banned-syntax/no-unsafe-type-assertion'],
    );
  });

  test('reports type errors and lint problems together', async () => {
    const dir = makeProject({
      'a.mts': dedent`
        var n: number = 'x';
        export const m = n;
      `,
    });

    const result = await runCheck(path.join(dir, 'tsconfig.json'));

    assert.isTrue(Result.isOk(result));

    assert.strictEqual(result.value.kind, 'checked');

    if (result.value.kind !== 'checked') {
      return;
    }

    assert.strictEqual(result.value.ok, false);

    assert.deepStrictEqual(
      // The full path, not the basename: the compiler prints paths relative to
      // its working directory, which is not this test's.
      result.value.typeCheck.diagnostics.map((d) => [
        d.filename,
        d.line,
        d.code,
      ]),
      [[path.join(dir, 'a.mts'), 1, 'TS2322']],
    );

    assert.deepStrictEqual(
      result.value.lint.diagnostics.map((d) => [
        path.basename(d.filename),
        d.line,
        d.code,
      ]),
      [['a.mts', 1, 'eslint(no-var)']],
    );
  });

  test('stops at a locked option overridden by the project', async () => {
    const dir = makeProject(
      { 'a.mts': 'export const x = 1;' },
      { strict: false, module: 'esnext' },
    );

    const result = await runCheck(dir);

    assert.isTrue(Result.isOk(result));

    assert.deepStrictEqual(result.value, {
      kind: 'config-violation',
      tsconfigPath: path.join(dir, 'tsconfig.json'),
      violations: [
        { option: 'strict', expected: true, actual: false },
        { option: 'module', expected: 'nodenext', actual: 'esnext' },
      ],
    });
  });

  test('fails to start without a tsconfig', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sumi-check-empty-'));

    const result = await runCheck(dir);

    assert.isTrue(Result.isErr(result));
  });
});
