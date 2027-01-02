import dedent from 'dedent';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Result } from 'ts-data-forge';
import type { ReadonlyRecord } from 'ts-type-forge';
import {
  getDiffFrom,
  getGitRoot,
  getModifiedFiles,
  getStagedFiles,
  getUntrackedFiles,
} from './diff.mjs';
import {
  formatDiffFrom,
  formatFiles,
  formatFilesGlob,
  formatUncommittedFiles,
} from './format.mjs';

vi.mock(import('./diff.mjs'), () => ({
  getDiffFrom: vi.fn(),
  getGitRoot: vi.fn(),
  getModifiedFiles: vi.fn(),
  getStagedFiles: vi.fn(),
  getUntrackedFiles: vi.fn(),
}));

describe(formatFilesGlob, () => {
  const testDir = path.join(
    process.cwd(),
    `test-format-files-${crypto.randomUUID()}`,
  );

  // Helper to create a test file with unformatted content
  const createTestFile = async (
    filename: string,
    content: string,
  ): Promise<string> => {
    const filePath = path.join(testDir, filename);

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(filePath, content, 'utf8');

    return filePath;
  };

  // Helper to read file content
  const readTestFile = async (filePath: string): Promise<string> =>
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.readFile(filePath, 'utf8');

  test('should format files matching glob pattern', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // Setup test directory
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      // Create test files with unformatted code
      const file1 = await createTestFile(
        'test1.ts',
        dedent`
          const   foo    =    "bar"
          const baz = {a:1,b:2}
        `,
      );

      const file2 = await createTestFile(
        'test2.ts',
        dedent`
          function test  (  x:number,y:string  )   {
          return x+1
          }
        `,
      );

      // Create a non-matching file
      await createTestFile('test.md', '# Test\n\nSome    spaces');

      // Format TypeScript files
      const result = await formatFilesGlob(`${testDir}/*.ts`, { silent: true });

      assert.isTrue(Result.isOk(result));

      // Check that files were formatted
      const content1 = await readTestFile(file1);

      expect(content1).toBe(
        `${dedent`
          const foo = 'bar';
          const baz = { a: 1, b: 2 };
        `}\n`,
      );

      const content2 = await readTestFile(file2);

      expect(content2).toBe(
        `${dedent`
          function test(x: number, y: string) {
            return x + 1;
          }
        `}\n`,
      );

      // Check that non-matching file was not touched
      const mdContent = await readTestFile(path.join(testDir, 'test.md'));

      expect(mdContent).toBe('# Test\n\nSome    spaces');
    } finally {
      // Cleanup
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should return ok when no files match pattern', async () => {
    vi.clearAllMocks();

    const result = await formatFilesGlob('/non-existent-path/*.ts', {
      silent: true,
    });

    assert.isTrue(Result.isOk(result));
  });

  test('should handle nested directories with glob pattern', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // Setup test directory with nested structure
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(path.join(testDir, 'src', 'utils'), { recursive: true });

    try {
      // Create nested test file
      const nestedFile = await createTestFile(
        path.join('src', 'utils', 'helper.ts'),
        dedent`
          export const helper=(x:number)=>{return x*2}
        `,
      );

      // Format with recursive glob
      const result = await formatFilesGlob(`${testDir}/**/*.ts`, {
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      // Check that nested file was formatted
      const content = await readTestFile(nestedFile);

      expect(content).toBe(
        `${dedent`
          export const helper = (x: number) => {
            return x * 2;
          };
        `}\n`,
      );
    } finally {
      // Cleanup
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });
});

describe(formatFiles, () => {
  const testDir = path.join(
    process.cwd(),
    `test-format-files-list-${crypto.randomUUID()}`,
  );

  // Helper to create a test file with unformatted content
  const createTestFile = async (
    filename: string,
    content: string,
  ): Promise<string> => {
    const filePath = path.join(testDir, filename);

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(filePath, content, 'utf8');

    return filePath;
  };

  // Helper to read file content
  const readTestFile = async (filePath: string): Promise<string> =>
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.readFile(filePath, 'utf8');

  test('should format a list of files', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      // Create test files
      const file1 = await createTestFile(
        'file1.ts',
        dedent`
          const x={a:1,b:2}
        `,
      );

      const file2 = await createTestFile(
        'file2.ts',
        dedent`
          function test(){return"hello"}
        `,
      );

      // Format the files
      const result = await formatFiles([file1, file2], {
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      // Check formatted content
      const content1 = await readTestFile(file1);

      expect(content1).toBe(
        `${dedent`
          const x = { a: 1, b: 2 };
        `}\n`,
      );

      const content2 = await readTestFile(file2);

      expect(content2).toBe(
        `${dedent`
          function test() {
            return 'hello';
          }
        `}\n`,
      );
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('with `ignore: false`, should still skip a file with no parser, and format the rest', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const unknown = await createTestFile('data.unknownext', 'any  content\n');

      const file = await createTestFile('a.ts', 'const x={a:1}');

      const result = await formatFiles([unknown, file], {
        silent: true,
        ignore: false,
      });

      assert.isTrue(Result.isOk(result));

      assert.strictEqual(await readTestFile(file), 'const x = { a: 1 };\n');

      assert.strictEqual(await readTestFile(unknown), 'any  content\n');
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('with `ignore: false` and `ignoreUnknown: false`, should fail on a file with no parser', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const unknown = await createTestFile('data.unknownext', 'any content\n');

      const result = await formatFiles([unknown], {
        silent: true,
        ignore: false,
        ignoreUnknown: false,
      });

      assert.isTrue(Result.isErr(result));
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('with `ignore: false`, should format a file the built-in ignore list skips', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(path.join(testDir, 'dist'), { recursive: true });

    try {
      const file = await createTestFile('dist/a.ts', 'const x={a:1}');

      assert.isTrue(Result.isOk(await formatFiles([file], { silent: true })));

      assert.strictEqual(await readTestFile(file), 'const x={a:1}');

      const result = await formatFiles([file], { silent: true, ignore: false });

      assert.isTrue(Result.isOk(result));

      assert.strictEqual(await readTestFile(file), 'const x = { a: 1 };\n');
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should take the print width from .editorconfig, as the Prettier CLI does', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      // A Prettier configuration of its own with no `printWidth`, and an
      // `.editorconfig` that is the root, so neither the repository's
      // `.prettierrc` nor its `.editorconfig` decides the width: the
      // `.editorconfig` one applies, as it does for `prettier --write`.
      await createTestFile('.prettierrc', '{}\n');

      await createTestFile(
        '.editorconfig',
        dedent`
          root = true

          [*.ts]
          max_line_length = 40
        `,
      );

      const file = await createTestFile(
        'wide.ts',
        dedent`
          const sum = (first: number, second: number) => first + second;
        `,
      );

      const result = await formatFiles([file], { silent: true });

      assert.isTrue(Result.isOk(result));

      assert.strictEqual(
        await readTestFile(file),
        `${dedent`
          const sum = (
            first: number,
            second: number,
          ) => first + second;
        `}\n`,
      );
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should read an .editorconfig written after an earlier call in the same directory', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      await createTestFile('.prettierrc', '{}\n');

      const line =
        'const sum = (first: number, second: number) => first + second;';

      const file = await createTestFile('wide.ts', `${line}\n`);

      // The first call resolves this directory's configuration with no
      // `.editorconfig` in it, so the line stays as it is.
      assert.isTrue(Result.isOk(await formatFiles([file], { silent: true })));

      assert.strictEqual(await readTestFile(file), `${line}\n`);

      await createTestFile(
        '.editorconfig',
        dedent`
          root = true

          [*.ts]
          max_line_length = 40
        `,
      );

      // `wide.ts` was resolved before, and `narrow.ts` is new in a directory
      // whose missing `.editorconfig` was looked up before: both have to read
      // the one now there.
      const other = await createTestFile('narrow.ts', `${line}\n`);

      assert.isTrue(
        Result.isOk(await formatFiles([file, other], { silent: true })),
      );

      const wrapped = `${dedent`
        const sum = (
          first: number,
          second: number,
        ) => first + second;
      `}\n` as const;

      assert.strictEqual(await readTestFile(file), wrapped);

      assert.strictEqual(await readTestFile(other), wrapped);
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should return ok for empty file list', async () => {
    vi.clearAllMocks();

    const result = await formatFiles([], {
      silent: true,
    });

    assert.isTrue(Result.isOk(result));
  });

  // Writes a directory holding a Prettier plugin that prints to the console
  // while it parses, as the YAML and PostCSS parsers bundled with Prettier do
  // for some inputs; no option of the Prettier API turns that off. Each call
  // gets a directory of its own, because Prettier caches the config it finds
  // per directory.
  const createNoisyPluginDir = async (
    sampleText = '  hello  ',
  ): Promise<Readonly<{ dir: string; file: string }>> => {
    const dir = path.join(testDir, crypto.randomUUID());

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(dir, { recursive: true });

    const write = async (filename: string, content: string): Promise<void> =>
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      fs.writeFile(path.join(dir, filename), content, 'utf8');

    await write(
      'noisy-plugin.mjs',
      dedent`
        export const languages = [
          { name: 'noisy', parsers: ['noisy'], extensions: ['.noisy'] },
        ];

        export const parsers = {
          noisy: {
            astFormat: 'noisy',
            locStart: () => 0,
            locEnd: () => 0,
            parse: async (text) => {
              await globalThis.noisyPluginGate;

              globalThis.noisyPluginLog = console.log;

              console.log('noisy log', text);
              console.info('noisy info', text);
              console.debug('noisy debug', text);
              console.warn('noisy warn', text);

              return { type: 'root', text };
            },
          },
        };

        export const printers = {
          noisy: { print: (path) => path.node.text.trim() },
        };
      `,
    );

    await write(
      '.prettierrc.json',
      JSON.stringify({ plugins: ['./noisy-plugin.mjs'] }),
    );

    await write('sample.noisy', sampleText);

    return { dir, file: path.join(dir, 'sample.noisy') };
  };

  const stubConsole = (): ReadonlyRecord<
    'log' | 'info' | 'debug' | 'warn',
    ReturnType<typeof vi.fn>
  > => {
    const stubs = {
      log: vi.fn(),
      info: vi.fn(),
      debug: vi.fn(),
      warn: vi.fn(),
    } as const;

    vi.stubGlobal('console', { ...console, ...stubs });

    return stubs;
  };

  test('should keep what a Prettier plugin prints off the console when silent', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    const stubs = stubConsole();

    try {
      const { file } = await createNoisyPluginDir();

      const result = await formatFiles([file], { silent: true });

      assert.isTrue(Result.isOk(result));

      // The plugin did run.
      await expect(readTestFile(file)).resolves.toBe('hello');

      for (const stub of Object.values(stubs)) {
        expect(stub).not.toHaveBeenCalled();
      }

      // The console is handed back once formatting ends.
      console.log('after');

      expect(stubs.log).toHaveBeenCalledWith('after');
    } finally {
      vi.unstubAllGlobals();

      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should let a Prettier plugin print when not silent', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    const stubs = stubConsole();

    try {
      const { file } = await createNoisyPluginDir();

      const result = await formatFiles([file], { silent: false });

      assert.isTrue(Result.isOk(result));

      expect(stubs.log).toHaveBeenCalledWith('noisy log', '  hello  ');

      expect(stubs.info).toHaveBeenCalledWith('noisy info', '  hello  ');

      expect(stubs.debug).toHaveBeenCalledWith('noisy debug', '  hello  ');

      expect(stubs.warn).toHaveBeenCalledWith('noisy warn', '  hello  ');
    } finally {
      vi.unstubAllGlobals();

      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should restore the console after overlapping silent runs', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    const stubs = stubConsole();

    try {
      const first = await createNoisyPluginDir();

      const second = await createNoisyPluginDir();

      const results = await Promise.all([
        formatFiles([first.file], { silent: true }),
        formatFiles([second.file], { silent: true }),
      ]);

      assert.isTrue(results.every(Result.isOk));

      await expect(readTestFile(first.file)).resolves.toBe('hello');

      await expect(readTestFile(second.file)).resolves.toBe('hello');

      for (const stub of Object.values(stubs)) {
        expect(stub).not.toHaveBeenCalled();
      }

      console.log('after');

      expect(stubs.log).toHaveBeenCalledWith('after');
    } finally {
      vi.unstubAllGlobals();

      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  // Holds the noisy plugin's parse until `open` is called. A test opens it in
  // `finally` too, or a failure before that would leave the run waiting.
  const closeNoisyPluginGate = (): (() => void) => {
    const gate = Promise.withResolvers<undefined>();

    Reflect.set(globalThis, 'noisyPluginGate', gate.promise);

    return () => {
      gate.resolve(undefined);
    };
  };

  // Starts a silent run and resolves once it has muted the console. The run's
  // promise is wrapped, or awaiting this would await the run itself.
  const startSilentRun = async (
    file: string,
  ): Promise<Readonly<{ running: ReturnType<typeof formatFiles> }>> => {
    const logBefore: unknown = console.log;

    const running = formatFiles([file], { silent: true });

    await vi.waitFor(() => {
      expect(console.log).not.toBe(logBefore);
    });

    return { running };
  };

  test('should let what runs outside a silent run print while it runs', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    const stubs = stubConsole();

    const open = closeNoisyPluginGate();

    try {
      const { file } = await createNoisyPluginDir();

      const { running } = await startSilentRun(file);

      console.log('outside');

      // The wrappers keep the methods where Object.keys and spreads see them.
      expect(Object.getOwnPropertyDescriptor(console, 'log')?.enumerable).toBe(
        true,
      );

      open();

      assert.isTrue(Result.isOk(await running));

      expect(stubs.log).toHaveBeenCalledWith('outside');

      expect(stubs.log).not.toHaveBeenCalledWith('noisy log', '  hello  ');
    } finally {
      // A failure before open() would leave the run waiting for good.
      open();

      Reflect.deleteProperty(globalThis, 'noisyPluginGate');

      vi.unstubAllGlobals();

      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should keep a console method replaced during a silent run', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    const stubs = stubConsole();

    const open = closeNoisyPluginGate();

    try {
      const { file } = await createNoisyPluginDir();

      const { running } = await startSilentRun(file);

      // A replacement that calls through, as a logger's or a spy's does.
      const wrapperBelow: unknown = console.log;

      assert.isTrue(typeof wrapperBelow === 'function');

      const replacement = vi.fn((...args: readonly unknown[]): unknown =>
        Reflect.apply(wrapperBelow, console, args),
      );

      Reflect.set(console, 'log', replacement);

      console.log('outside');

      open();

      assert.isTrue(Result.isOk(await running));

      expect(console.log).toBe(replacement);

      expect(stubs.log).toHaveBeenCalledWith('outside');
    } finally {
      // A failure before open() would leave the run waiting for good.
      open();

      Reflect.deleteProperty(globalThis, 'noisyPluginGate');

      vi.unstubAllGlobals();

      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should let a console method kept during a silent run print after it', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    const stubs = stubConsole();

    try {
      const { file } = await createNoisyPluginDir();

      const result = await formatFiles([file], { silent: true });

      assert.isTrue(Result.isOk(result));

      const kept: unknown = Reflect.get(globalThis, 'noisyPluginLog');

      assert.isTrue(typeof kept === 'function');

      Reflect.apply(kept, undefined, ['later']);

      expect(stubs.log).toHaveBeenCalledWith('later');
    } finally {
      Reflect.deleteProperty(globalThis, 'noisyPluginLog');

      vi.unstubAllGlobals();

      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should leave a console method it found inherited inherited', async () => {
    vi.clearAllMocks();

    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    const log = vi.fn();

    const inheriting: unknown = Object.create({ ...console, log });

    vi.stubGlobal('console', inheriting);

    try {
      const { file } = await createNoisyPluginDir();

      const result = await formatFiles([file], { silent: true });

      assert.isTrue(Result.isOk(result));

      expect(log).not.toHaveBeenCalled();

      expect(Object.getOwnPropertyDescriptor(console, 'log')).toBeUndefined();

      console.log('after');

      expect(log).toHaveBeenCalledWith('after');
    } finally {
      vi.unstubAllGlobals();

      await fs.rm(testDir, { recursive: true, force: true });
    }
  });
});

describe(formatUncommittedFiles, () => {
  const testDir = path.join(
    process.cwd(),
    `test-format-uncommitted-${crypto.randomUUID()}`,
  );

  const createTestFile = async (
    filename: string,
    content: string,
  ): Promise<string> => {
    const filePath = path.join(testDir, filename);

    const dir = path.dirname(filePath);

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(dir, { recursive: true });

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(filePath, content, 'utf8');

    return filePath;
  };

  const setupTest = async (): Promise<void> => {
    vi.clearAllMocks();

    // Mock getGitRoot to return testDir as git root for relative path display
    vi.mocked(getGitRoot).mockResolvedValue(Result.ok(testDir));

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });
  };

  const cleanupTest = async (): Promise<void> => {
    await fs.rm(testDir, { recursive: true, force: true });
  };

  test('should format all uncommitted files by default', async () => {
    await setupTest();

    try {
      const untrackedFiles = ['untracked1.ts', 'untracked2.ts'] as const;

      const modifiedFiles = ['modified1.ts', 'modified2.ts'] as const;

      const stagedFiles = ['staged1.ts', 'staged2.ts'] as const;

      // Create test files
      const allFiles = [
        ...untrackedFiles,
        ...modifiedFiles,
        ...stagedFiles,
      ] as const;

      const filePromises = allFiles.map((file) =>
        createTestFile(file, 'const x=1'),
      );

      await Promise.all(filePromises);

      // Mock git functions
      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok(untrackedFiles.map((f) => path.join(testDir, f))),
      );

      vi.mocked(getModifiedFiles).mockResolvedValue(
        Result.ok(modifiedFiles.map((f) => path.join(testDir, f))),
      );

      vi.mocked(getStagedFiles).mockResolvedValue(
        Result.ok(stagedFiles.map((f) => path.join(testDir, f))),
      );

      const result = await formatUncommittedFiles({ silent: true });

      assert.isTrue(Result.isOk(result));

      // Verify all git functions were called
      expect(getUntrackedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getModifiedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getStagedFiles).toHaveBeenCalledWith({ silent: true });

      // Verify files were formatted
      const verifyPromises = allFiles.map(async (file) => {
        // eslint-disable-next-line security/detect-non-literal-fs-filename
        const content = await fs.readFile(path.join(testDir, file), 'utf8');

        expect(content).toBe('const x = 1;\n');
      });

      await Promise.all(verifyPromises);
    } finally {
      await cleanupTest();
    }
  });

  test('should format only untracked files when specified', async () => {
    await setupTest();

    try {
      const untrackedFiles = ['untracked.ts'] as const;

      await createTestFile(untrackedFiles[0], 'const x=1');

      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok(untrackedFiles.map((f) => path.join(testDir, f))),
      );

      const result = await formatUncommittedFiles({
        untracked: true,
        modified: false,
        staged: false,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      expect(getUntrackedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getModifiedFiles).not.toHaveBeenCalled();

      expect(getStagedFiles).not.toHaveBeenCalled();
    } finally {
      await cleanupTest();
    }
  });

  test('should format only modified files when specified', async () => {
    await setupTest();

    try {
      const modifiedFiles = ['modified.ts'] as const;

      await createTestFile(modifiedFiles[0], 'const x=1');

      vi.mocked(getModifiedFiles).mockResolvedValue(
        Result.ok(modifiedFiles.map((f) => path.join(testDir, f))),
      );

      const result = await formatUncommittedFiles({
        untracked: false,
        modified: true,
        staged: false,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      expect(getUntrackedFiles).not.toHaveBeenCalled();

      expect(getModifiedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getStagedFiles).not.toHaveBeenCalled();
    } finally {
      await cleanupTest();
    }
  });

  test('should format only staged files when specified', async () => {
    await setupTest();

    try {
      const stagedFiles = ['staged.ts'] as const;

      await createTestFile(stagedFiles[0], 'const x=1');

      vi.mocked(getStagedFiles).mockResolvedValue(
        Result.ok(stagedFiles.map((f) => path.join(testDir, f))),
      );

      const result = await formatUncommittedFiles({
        untracked: false,
        modified: false,
        staged: true,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      expect(getUntrackedFiles).not.toHaveBeenCalled();

      expect(getModifiedFiles).not.toHaveBeenCalled();

      expect(getStagedFiles).toHaveBeenCalledWith({ silent: true });
    } finally {
      await cleanupTest();
    }
  });

  test('should handle combinations of file types', async () => {
    await setupTest();

    try {
      const untrackedFiles = ['untracked.ts'] as const;

      const stagedFiles = ['staged.ts'] as const;

      const allFiles = [...untrackedFiles, ...stagedFiles] as const;

      const filePromises = allFiles.map((file) =>
        createTestFile(file, 'const x=1'),
      );

      await Promise.all(filePromises);

      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok(untrackedFiles.map((f) => path.join(testDir, f))),
      );

      vi.mocked(getStagedFiles).mockResolvedValue(
        Result.ok(stagedFiles.map((f) => path.join(testDir, f))),
      );

      const result = await formatUncommittedFiles({
        untracked: true,
        modified: false,
        staged: true,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      expect(getUntrackedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getModifiedFiles).not.toHaveBeenCalled();

      expect(getStagedFiles).toHaveBeenCalledWith({ silent: true });
    } finally {
      await cleanupTest();
    }
  });

  test('should deduplicate files that appear in multiple categories', async () => {
    await setupTest();

    try {
      const duplicateFile = path.join(testDir, 'duplicate.ts');

      await createTestFile('duplicate.ts', 'const x=1');

      // Mock the same file appearing in multiple categories
      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok([duplicateFile]),
      );

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([duplicateFile]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([duplicateFile]));

      const result = await formatUncommittedFiles({ silent: true });

      assert.isTrue(Result.isOk(result));

      // Verify file was formatted (only once despite appearing in all categories)
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      const content = await fs.readFile(duplicateFile, 'utf8');

      expect(content).toBe('const x = 1;\n');
    } finally {
      await cleanupTest();
    }
  });

  test('should handle empty file lists', async () => {
    await setupTest();

    try {
      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatUncommittedFiles({ silent: true });

      assert.isTrue(Result.isOk(result));
    } finally {
      await cleanupTest();
    }
  });

  test('should filter files by cwd when option is provided', async () => {
    await setupTest();

    try {
      // Create files inside and outside the target subdirectory
      const inside1 = path.join(testDir, 'sub', 'inside1.ts');

      const inside2 = path.join(testDir, 'sub', 'nested', 'inside2.ts');

      const outside1 = path.join(testDir, 'outside1.ts');

      const outside2 = path.join(testDir, 'other', 'outside2.ts');

      await createTestFile(path.join('sub', 'inside1.ts'), 'const a=1');

      await createTestFile(
        path.join('sub', 'nested', 'inside2.ts'),
        'const b=2',
      );

      await createTestFile('outside1.ts', 'const c=3');

      await createTestFile(path.join('other', 'outside2.ts'), 'const d=4');

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([inside1]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([outside1]));

      vi.mocked(getStagedFiles).mockResolvedValue(
        Result.ok([inside2, outside2]),
      );

      const result = await formatUncommittedFiles({
        silent: true,
        cwd: path.join(testDir, 'sub'),
      });

      assert.isTrue(Result.isOk(result));

      // Files inside cwd should be formatted
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      await expect(fs.readFile(inside1, 'utf8')).resolves.toBe(
        'const a = 1;\n',
      );

      // eslint-disable-next-line security/detect-non-literal-fs-filename
      await expect(fs.readFile(inside2, 'utf8')).resolves.toBe(
        'const b = 2;\n',
      );

      // Files outside cwd should be untouched
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      await expect(fs.readFile(outside1, 'utf8')).resolves.toBe('const c=3');

      // eslint-disable-next-line security/detect-non-literal-fs-filename
      await expect(fs.readFile(outside2, 'utf8')).resolves.toBe('const d=4');
    } finally {
      await cleanupTest();
    }
  });

  test('should resolve relative cwd against process.cwd()', async () => {
    await setupTest();

    try {
      const inside = path.join(testDir, 'sub', 'inside.ts');

      const outside = path.join(testDir, 'outside.ts');

      await createTestFile(path.join('sub', 'inside.ts'), 'const a=1');

      await createTestFile('outside.ts', 'const b=2');

      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok([inside, outside]),
      );

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      // Run with relative cwd value, but chdir to testDir first so that
      // process.cwd() based resolution lands inside testDir/sub
      const originalCwd = process.cwd();

      process.chdir(testDir);

      try {
        const result = await formatUncommittedFiles({
          silent: true,
          cwd: './sub',
        });

        assert.isTrue(Result.isOk(result));

        // eslint-disable-next-line security/detect-non-literal-fs-filename
        await expect(fs.readFile(inside, 'utf8')).resolves.toBe(
          'const a = 1;\n',
        );

        // eslint-disable-next-line security/detect-non-literal-fs-filename
        await expect(fs.readFile(outside, 'utf8')).resolves.toBe('const b=2');
      } finally {
        process.chdir(originalCwd);
      }
    } finally {
      await cleanupTest();
    }
  });

  test('should return error when getUntrackedFiles fails', async () => {
    await setupTest();

    try {
      const error = { message: 'Git error' } as const;

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.err(error));

      const result = await formatUncommittedFiles({
        untracked: true,
        modified: false,
        staged: false,
        silent: true,
      });

      assert.isTrue(Result.isErr(result));

      assert.deepStrictEqual(result.value, error);
    } finally {
      await cleanupTest();
    }
  });

  test('should return error when getModifiedFiles fails', async () => {
    await setupTest();

    try {
      const error = { message: 'Git error' } as const;

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.err(error));

      const result = await formatUncommittedFiles({
        untracked: false,
        modified: true,
        staged: false,
        silent: true,
      });

      assert.isTrue(Result.isErr(result));

      assert.deepStrictEqual(result.value, error);
    } finally {
      await cleanupTest();
    }
  });

  test('should return error when getStagedFiles fails', async () => {
    await setupTest();

    try {
      const error = { message: 'Git error' } as const;

      vi.mocked(getStagedFiles).mockResolvedValue(Result.err(error));

      const result = await formatUncommittedFiles({
        untracked: false,
        modified: false,
        staged: true,
        silent: true,
      });

      assert.isTrue(Result.isErr(result));

      assert.deepStrictEqual(result.value, error);
    } finally {
      await cleanupTest();
    }
  });

  test('should respect silent option', async () => {
    await setupTest();

    try {
      // Using vi.stubGlobal to avoid direct assignment
      const consoleErrorStub = vi.fn();

      vi.stubGlobal('console', {
        ...console,
        error: consoleErrorStub,
      });

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result1 = await formatUncommittedFiles({ silent: false });

      assert.isTrue(Result.isOk(result1));
      // With silent: false, console output may occur

      const result2 = await formatUncommittedFiles({ silent: true });

      assert.isTrue(Result.isOk(result2));
      // With silent: true, console output should be suppressed

      vi.unstubAllGlobals();
    } finally {
      await cleanupTest();
    }
  });

  test('should format TypeScript files correctly', async () => {
    await setupTest();

    try {
      const testFile = 'test.ts';

      await createTestFile(
        testFile,
        dedent`
          function test(){return"hello"}
          const obj={a:1,b:2}
        `,
      );

      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok([path.join(testDir, testFile)]),
      );

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatUncommittedFiles({ silent: true });

      assert.isTrue(Result.isOk(result));

      // eslint-disable-next-line security/detect-non-literal-fs-filename
      const content = await fs.readFile(path.join(testDir, testFile), 'utf8');

      expect(content).toBe(
        `${dedent`
          function test() {
            return 'hello';
          }
          const obj = { a: 1, b: 2 };
        `}\n`,
      );
    } finally {
      await cleanupTest();
    }
  });

  test('should handle non-formattable files gracefully', async () => {
    await setupTest();

    try {
      const binaryFile = 'test.bin';

      const binaryPath = path.join(testDir, binaryFile);

      await createTestFile(
        binaryFile,
        Buffer.from([0x00, 0x01, 0x02]).toString(),
      );

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([binaryPath]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatUncommittedFiles({ silent: true });

      // Should handle error gracefully
      assert.isTrue(Result.isResult(result));
    } finally {
      await cleanupTest();
    }
  });
});

describe(formatDiffFrom, () => {
  const testDir = path.join(
    process.cwd(),
    `test-format-diff-${crypto.randomUUID()}`,
  );

  const createTestFile = async (
    filename: string,
    content: string,
  ): Promise<string> => {
    const filePath = path.join(testDir, filename);

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(filePath, content, 'utf8');

    return filePath;
  };

  const readTestFile = async (filePath: string): Promise<string> =>
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    fs.readFile(filePath, 'utf8');

  test('should format files from diff', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const file1 = await createTestFile(
        'diff1.ts',
        dedent`
          const a=1;const b=2
        `,
      );

      // Mock getDiffFrom to return our test file
      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([file1]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatDiffFrom('main', { silent: true });

      assert.isTrue(Result.isOk(result));

      // Check file was formatted
      const content = await readTestFile(file1);

      expect(content).toBe(
        `${dedent`
          const a = 1;
          const b = 2;
        `}\n`,
      );

      expect(getDiffFrom).toHaveBeenCalledWith('main', { silent: true });
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should include untracked files when option is set', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const diffFile = await createTestFile(
        'diff.ts',
        dedent`
          const diff=true
        `,
      );

      const untrackedFile = await createTestFile(
        'untracked.ts',
        dedent`
          const untracked=true
        `,
      );

      // Mock both functions
      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([diffFile]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok([untrackedFile]),
      );

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatDiffFrom('main', {
        includeUntracked: true,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      // Check both files were formatted
      const diffContent = await readTestFile(diffFile);

      expect(diffContent).toBe(
        `${dedent`
          const diff = true;
        `}\n`,
      );

      const untrackedContent = await readTestFile(untrackedFile);

      expect(untrackedContent).toBe(
        `${dedent`
          const untracked = true;
        `}\n`,
      );

      expect(getDiffFrom).toHaveBeenCalledWith('main', { silent: true });

      expect(getUntrackedFiles).toHaveBeenCalledWith({ silent: true });
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should deduplicate files when including untracked', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const sharedFile = await createTestFile(
        'shared.ts',
        dedent`
          const shared={value:1}
        `,
      );

      // Mock both functions to return the same file
      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([sharedFile]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([sharedFile]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatDiffFrom('main', {
        includeUntracked: true,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      // Verify both functions were called
      expect(getDiffFrom).toHaveBeenCalledWith('main', { silent: true });

      expect(getUntrackedFiles).toHaveBeenCalledWith({ silent: true });

      // Check that the file was formatted (content should change)
      const finalContent = await readTestFile(sharedFile);

      expect(finalContent).toBe(
        `${dedent`
          const shared = { value: 1 };
        `}\n`,
      );
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should include both staged and untracked files by default', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const diffFile = await createTestFile(
        'diff.ts',
        dedent`
          const diff=true
        `,
      );

      const stagedFile = await createTestFile(
        'staged.ts',
        dedent`
          const staged=true
        `,
      );

      const untrackedFile = await createTestFile(
        'untracked.ts',
        dedent`
          const untracked=true
        `,
      );

      // Mock all functions
      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([diffFile]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(
        Result.ok([untrackedFile]),
      );

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([stagedFile]));

      // Test default behavior (no options provided)
      const result = await formatDiffFrom('main', { silent: true });

      assert.isTrue(Result.isOk(result));

      // Check all files were formatted
      const diffContent = await readTestFile(diffFile);

      expect(diffContent).toBe(
        `${dedent`
          const diff = true;
        `}\n`,
      );

      const stagedContent = await readTestFile(stagedFile);

      expect(stagedContent).toBe(
        `${dedent`
          const staged = true;
        `}\n`,
      );

      const untrackedContent = await readTestFile(untrackedFile);

      expect(untrackedContent).toBe(
        `${dedent`
          const untracked = true;
        `}\n`,
      );

      // Verify all functions were called by default
      expect(getDiffFrom).toHaveBeenCalledWith('main', { silent: true });

      expect(getStagedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getUntrackedFiles).toHaveBeenCalledWith({ silent: true });
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should include staged files when option is set', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const diffFile = await createTestFile(
        'diff.ts',
        dedent`
          const diff=true
        `,
      );

      const stagedFile = await createTestFile(
        'staged.ts',
        dedent`
          const staged=true
        `,
      );

      // Mock all functions
      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([diffFile]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([stagedFile]));

      const result = await formatDiffFrom('main', {
        includeStaged: true,
        includeUntracked: false,
        includeModified: false,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      // Check both files were formatted
      const diffContent = await readTestFile(diffFile);

      expect(diffContent).toBe(
        `${dedent`
          const diff = true;
        `}\n`,
      );

      const stagedContent = await readTestFile(stagedFile);

      expect(stagedContent).toBe(
        `${dedent`
          const staged = true;
        `}\n`,
      );

      expect(getDiffFrom).toHaveBeenCalledWith('main', { silent: true });

      expect(getStagedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getUntrackedFiles).not.toHaveBeenCalled();
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should deduplicate files when including both staged and untracked', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const sharedFile = await createTestFile(
        'shared.ts',
        dedent`
          const shared={value:1}
        `,
      );

      // Mock all functions to return the same file
      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([sharedFile]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([sharedFile]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([sharedFile]));

      const result = await formatDiffFrom('main', {
        includeUntracked: true,
        includeStaged: true,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      // Verify all functions were called
      expect(getDiffFrom).toHaveBeenCalledWith('main', { silent: true });

      expect(getUntrackedFiles).toHaveBeenCalledWith({ silent: true });

      expect(getStagedFiles).toHaveBeenCalledWith({ silent: true });

      // Check that the file was formatted (content should change)
      const finalContent = await readTestFile(sharedFile);

      expect(finalContent).toBe(
        `${dedent`
          const shared = { value: 1 };
        `}\n`,
      );
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should exclude staged files when option is set to false', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(testDir, { recursive: true });

    try {
      const diffFile = await createTestFile(
        'diff.ts',
        dedent`
          const diff=true
        `,
      );

      // Mock functions - staged should not be called
      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([diffFile]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatDiffFrom('main', {
        includeStaged: false,
        includeUntracked: false,
        includeModified: false,
        silent: true,
      });

      assert.isTrue(Result.isOk(result));

      // Check only diff file was formatted
      const diffContent = await readTestFile(diffFile);

      expect(diffContent).toBe(
        `${dedent`
          const diff = true;
        `}\n`,
      );

      expect(getDiffFrom).toHaveBeenCalledWith('main', { silent: true });

      expect(getStagedFiles).not.toHaveBeenCalled();

      expect(getUntrackedFiles).not.toHaveBeenCalled();

      expect(getModifiedFiles).not.toHaveBeenCalled();
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });

  test('should filter files by cwd when option is provided', async () => {
    vi.clearAllMocks();

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.mkdir(path.join(testDir, 'sub'), { recursive: true });

    try {
      const inside = await createTestFile(
        path.join('sub', 'inside.ts'),
        dedent`
          const a=1
        `,
      );

      const outside = await createTestFile(
        'outside.ts',
        dedent`
          const b=2
        `,
      );

      vi.mocked(getDiffFrom).mockResolvedValue(Result.ok([inside, outside]));

      vi.mocked(getUntrackedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getModifiedFiles).mockResolvedValue(Result.ok([]));

      vi.mocked(getStagedFiles).mockResolvedValue(Result.ok([]));

      const result = await formatDiffFrom('main', {
        silent: true,
        cwd: path.join(testDir, 'sub'),
      });

      assert.isTrue(Result.isOk(result));

      // Inside cwd should be formatted, outside should be left untouched
      await expect(readTestFile(inside)).resolves.toBe(
        `${dedent`
          const a = 1;
        `}\n`,
      );

      await expect(readTestFile(outside)).resolves.toBe('const b=2');
    } finally {
      await fs.rm(testDir, { recursive: true, force: true });
    }
  });
});
