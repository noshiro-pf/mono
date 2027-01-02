import {
  type DependencyChange,
  describeRefused,
  fetchComparison,
  readInputs,
  refusedChanges,
} from './check-added-vulnerabilities.mjs';

const advisory = {
  severity: 'high',
  advisory_ghsa_id: 'GHSA-aaaa-bbbb-cccc',
  advisory_summary: 'Prototype pollution',
  advisory_url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
} as const;

const change = (
  changeType: string,
  vulnerabilities: DependencyChange['vulnerabilities'],
): DependencyChange =>
  ({
    change_type: changeType,
    manifest: 'pnpm-lock.yaml',
    ecosystem: 'npm',
    name: 'left-pad',
    version: '1.0.0',
    vulnerabilities,
  }) as const;

const sha = (digit: string): string => digit.repeat(40);

describe(readInputs, () => {
  test('reads the repository, both commits and the token', () => {
    assert.deepStrictEqual(
      readInputs({
        GITHUB_REPOSITORY: 'o/r',
        BASE_SHA: sha('a'),
        HEAD_SHA: sha('b'),
        GH_TOKEN: 't',
      }),
      { repository: 'o/r', base: sha('a'), head: sha('b'), token: 't' },
    );
  });

  test('names each input that is missing or malformed', () => {
    assert.strictEqual(
      readInputs({ GITHUB_REPOSITORY: 'o/r', BASE_SHA: 'main', HEAD_SHA: '' }),
      'BASE_SHA is not a commit SHA; HEAD_SHA is not a commit SHA; GH_TOKEN is not set',
    );
  });
});

describe(refusedChanges, () => {
  test('refuses an added version an advisory affects, and only that', () => {
    const refused = refusedChanges(
      [
        change('added', [advisory]),
        change('removed', [advisory]),
        change('added', []),
      ],
      new Map<string, string>(),
    );

    assert.deepStrictEqual(refused, [
      { change: change('added', [advisory]), advisories: [advisory] },
    ]);
  });

  test('lets an allowed advisory through', () => {
    assert.deepStrictEqual(
      refusedChanges(
        [change('added', [advisory])],
        new Map<string, string>([
          [advisory.advisory_ghsa_id, 'not reachable here'],
        ]),
      ),
      [],
    );
  });
});

describe(describeRefused, () => {
  test('names the dependency, the advisory and the way out', () => {
    const message = describeRefused([
      { change: change('added', [advisory]), advisories: [advisory] },
    ]);

    assert.include(message, 'left-pad@1.0.0 (npm, pnpm-lock.yaml)');

    assert.include(message, 'high GHSA-aaaa-bbbb-cccc: Prototype pollution');

    assert.include(message, 'ALLOWED_ADVISORIES');
  });
});

describe(fetchComparison, () => {
  const inputs = {
    repository: 'o/r',
    base: sha('a'),
    head: sha('b'),
    token: 't',
  } as const;

  test('asks again after a 404, and returns the comparison once it is built', async () => {
    const mut_urls: string[] = [];

    const mut_answers: Response[] = [
      new Response('{}', { status: 404 }),
      Response.json([change('added', [])]),
    ];

    const result = await fetchComparison(
      inputs,
      (url) => {
        mut_urls.push(typeof url === 'string' ? url : 'not a string');

        return Promise.resolve(
          mut_answers.shift() ?? new Response('', { status: 500 }),
        );
      },
      { waitMs: 1000, pauseMs: 1 },
    );

    assert.deepStrictEqual(result, [change('added', [])]);

    assert.deepStrictEqual(mut_urls, [
      `https://api.github.com/repos/o/r/dependency-graph/compare/${sha('a')}...${sha('b')}`,
      `https://api.github.com/repos/o/r/dependency-graph/compare/${sha('a')}...${sha('b')}`,
    ]);
  });

  test('is an error, never an empty comparison, when it is still not built', async () => {
    const result = await fetchComparison(
      inputs,
      () => Promise.resolve(new Response('not found', { status: 404 })),
      { waitMs: 0, pauseMs: 1 },
    );

    assert.isTrue(
      typeof result === 'string' && result.includes('answered 404'),
    );
  });

  test('is an error for a body not in the documented shape', async () => {
    const result = await fetchComparison(
      inputs,
      () => Promise.resolve(Response.json([{ change_type: 'added' }])),
      { waitMs: 0, pauseMs: 1 },
    );

    assert.isString(result);
  });
});
