import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { Result } from 'ts-data-forge';
import { projectRootPath } from '../project-root-path.mjs';
import {
  cleanEnv,
  installPinnedZizmor,
  interpretRun,
  runZizmor,
} from './check-zizmor.mjs';

describe(interpretRun, () => {
  test('passes on exit status 0', () => {
    assert.deepStrictEqual(
      interpretRun({ status: 0, stdout: '', stderr: '', version: '1.0.0' }),
      Result.ok('Nothing to report in .github/ (zizmor 1.0.0).'),
    );
  });

  test('fails with the report on an exit status of 10 to 14', () => {
    for (const status of [10, 14]) {
      const result = interpretRun({
        status,
        stdout: 'error[template-injection]: …\n',
        stderr: '',
        version: '1.0.0',
      });

      assert.isTrue(Result.isErr(result));

      assert.include(result.value, 'error[template-injection]');
    }
  });

  test('is a run without a verdict on any other status or an error', () => {
    for (const run of [
      { status: 1, error: undefined },
      { status: 2, error: undefined },
      { status: null, error: new Error('killed') },
    ]) {
      const result = interpretRun({
        ...run,
        stdout: '',
        stderr: 'boom',
        version: '1.0.0',
      });

      assert.isTrue(Result.isErr(result));

      assert.include(result.value, 'stopped without a verdict');
    }
  });
});

describe(cleanEnv, () => {
  test('leaves out the tokens and every ZIZMOR_ variable, and keeps the rest', () => {
    assert.deepStrictEqual(
      cleanEnv({
        PATH: '/bin',
        GH_TOKEN: 'a',
        GITHUB_TOKEN: 'b',
        ZIZMOR_CONFIG: 'c',
      }),
      {
        PATH: '/bin',
        GH_TOKEN: undefined,
        GITHUB_TOKEN: undefined,
        ZIZMOR_CONFIG: undefined,
      },
    );
  });
});

describe(runZizmor, () => {
  test('finds an injection the configuration does not silence, and nothing in a clean workflow', async () => {
    const installed = await installPinnedZizmor();

    assert.isTrue(Result.isOk(installed));

    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'check-zizmor-'));

    try {
      const workflows = path.join(root, '.github', 'workflows');

      // eslint-disable-next-line security/detect-non-literal-fs-filename -- inside the temporary directory just made.
      await fs.mkdir(workflows, { recursive: true });

      await fs.copyFile(
        path.join(projectRootPath, '.github', 'zizmor.yml'),
        path.join(root, '.github', 'zizmor.yml'),
      );

      const workflow = (run: string): string =>
        [
          'name: x',
          'on:',
          '  pull_request:',
          'permissions: {}',
          'jobs:',
          '  x:',
          '    runs-on: ubuntu-latest',
          '    timeout-minutes: 1',
          '    steps:',
          `      - run: ${run}`,
          '',
        ].join('\n');

      // eslint-disable-next-line security/detect-non-literal-fs-filename -- inside the temporary directory just made.
      await fs.writeFile(path.join(workflows, 'x.yml'), workflow('echo hello'));

      const clean = await runZizmor({ zizmor: installed.value.binary, root });

      assert.deepStrictEqual(
        interpretRun({ ...clean, version: installed.value.version }),
        Result.ok(
          `Nothing to report in .github/ (zizmor ${installed.value.version}).`,
        ),
      );

      // eslint-disable-next-line security/detect-non-literal-fs-filename -- inside the temporary directory just made.
      await fs.writeFile(
        path.join(workflows, 'x.yml'),
        // eslint-disable-next-line no-template-curly-in-string -- the workflow expression is the point.
        workflow('echo "${{ github.event.pull_request.title }}"'),
      );

      const planted = await runZizmor({ zizmor: installed.value.binary, root });

      const verdict = interpretRun({
        ...planted,
        version: installed.value.version,
      });

      assert.isTrue(Result.isErr(verdict));

      assert.include(verdict.value, 'template-injection');
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
