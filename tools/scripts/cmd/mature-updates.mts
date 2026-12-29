import { execFile, spawn, type PromiseWithChild } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as util from 'node:util';
// A top-level `import type`, not the inline `import { type … }` the lint
// prefers: Node erases the former and keeps the latter as a bare
// `import {} from 'ts-type-forge'`, which fails to resolve before
// `pnpm install`. `check:root:node-run-scripts` guards this.
import type { MutableRecord, ReadonlyRecord, StrictOmit } from 'ts-type-forge';
// Erased the same way: the module itself imports packages this cannot load.
import type { ReleaseBinaryPin } from '../lib/release-binaries.mjs';

/**
 * The three updates `pnpm-update.yml` makes that pnpm's own `minimumReleaseAge`
 * does not reach, held to the same age it applies to npm dependencies.
 *
 * ```sh
 * node ./tools/scripts/cmd/mature-updates.mts pnpm              # pnpm itself
 * node ./tools/scripts/cmd/mature-updates.mts actions           # the action pins
 * node ./tools/scripts/cmd/mature-updates.mts release-binaries  # tools/configs/release-binaries.json
 * node ./tools/scripts/cmd/mature-updates.mts release-binaries --to actionlint@2.0.0  # by hand
 * node ./tools/scripts/cmd/mature-updates.mts release-binaries --to shellcheck@0.10.0 --keep 'why'  # and kept there
 * ```
 *
 * **`pnpm`** pins the newest pnpm that is already older than the hold.
 * `pnpm self-update` ignores `minimumReleaseAge` by design and pins whatever
 * `latest` is into `packageManager`. It only rewrites the pin: the very next
 * pnpm command fetches that version through the registry like any other
 * package, and _that_ fetch honours the hold. So a pnpm release younger than
 * the hold made the job succeed at `self-update` and die one step later with
 * `ERR_PNPM_NO_MATURE_MATCHING_VERSION`, every day until the release matured
 * (2026-09-11, pnpm 12.4.1 one day old). Excluding `pnpm` from the hold would
 * exempt the one package that runs every install script in the tree; this picks
 * a version the hold already accepts instead and hands it to
 * `pnpm self-update <version>`, which is idempotent when the pin already says
 * so. The standalone pnpm binary does not reproduce the failure — it switches
 * versions by another route — which is why a local `pnpm self-update` passes;
 * CI runs the JS build that `pnpm/action-setup` installs with npm, and that one
 * adds the `pnpm` npm package to switch, `@pnpm/exe.*` optional dependencies
 * and all.
 *
 * **`actions`** moves every `uses: owner/repo@vX.Y.Z` pin in the workflows
 * (`.github/workflows/*.yml`) and in the composite actions they call (an
 * `action.yml` at any depth under `.github/actions/`) to the newest release of
 * the same major that is older than the hold, then regenerates
 * `.github/workflows/actions.lock` with `gh actions-lock`, which records the
 * commit each new tag points at. A pin anywhere else is not read, and nothing
 * says so: it simply stops moving. `pnpm update --include-github-actions`
 * cannot apply the hold: it resolves action versions from `git ls-remote` refs,
 * which carry a tag name and a SHA but no publication date. GitHub's
 * Releases API carries `published_at`, so that is what this reads. A major
 * still waits for a human, as before; it is reported, not taken. Set `GH_TOKEN`
 * (the workflow passes `GITHUB_TOKEN`) or the unauthenticated rate limit,
 * shared across a runner's whole IP range, will be hit; `gh` needs it too, and
 * the `gh actions-lock` extension installed
 * (`.github/actions/install-gh-actions-lock` says which release).
 *
 * **`release-binaries`** moves each tool in
 * `tools/configs/release-binaries.json` (actionlint and shellcheck, which
 * `check:root:actionlint` downloads, gitleaks, which `check:prose:gitleaks`
 * does, and zizmor, which `check:root:zizmor` does) to the newest release older
 * than the hold, within its line: the range a caret draws, so the major, or for
 * a `0.x` version the minor (a `0.0.x` one never moves on its own). So
 * actionlint 1.x moves on its own and 2.0 waits for a human; shellcheck 0.11.x
 * moves on its own and 0.12 waits. The tag is `v<version>`, and each platform's
 * new SHA-256 is the `digest` the Releases
 * API reports for that asset. The hold applies to each asset's upload too,
 * since a file can be replaced long after its release was published. A release
 * that cannot be taken — an asset missing or without a digest (a warning), or
 * uploaded too recently — gives way to the next one down the line, never to an
 * unverified pin. A new tool goes in the file with the same shape and needs
 * nothing here.
 *
 * **`release-binaries --to <tool>@<x.y.z>`** is the move that waits for a
 * human: it pins that one tool to that version, in any line (actionlint 2.0,
 * shellcheck 0.12, or back down), with every platform's digest read from the
 * Releases API as above, and leaves every other tool as it is. The hold still
 * applies — the release and each asset must be older than the cutoff, and a
 * prerelease is refused — and anything it refuses fails the run with the file
 * untouched, since a person asked for exactly that version. The same version
 * again changes nothing, and refuses a digest that differs from the
 * API's: a replaced upload is exactly what a pin is there to notice, and is
 * reported rather than re-pinned. A release that renamed its assets needs the
 * `name` templates in the file edited first; the refusal names the asset it
 * looked for. A pin moved down is moved up again by the next scheduled run, to
 * the newest mature release of the line it is now on, unless it is kept there.
 *
 * **`--keep <reason>`** after `--to` records that the version was chosen on
 * purpose: the tool's entry gains `"keep": { "version", "reason" }`, and the
 * scheduled run leaves a kept tool alone, saying why. A `--to` without `--keep`
 * drops it, so `--to <tool>@<the pinned version>` lets the tool move on its own
 * again. A `keep` whose version is not the pinned one — the version edited by
 * hand — fails every run until the tool is pinned again with `--to`.
 *
 * **Run with `node`, not `tsx`.** The workflow calls this before
 * `pnpm install`, so nothing from `node_modules` exists yet — no `tsx`, no
 * `ts-repo-utils`, no `ts-data-forge`. Node runs `.mts` directly by stripping
 * the types, which is why this file imports only `node:*` modules at runtime
 * and uses only erasable syntax (no `enum`, no parameter properties, no
 * namespaces). The same constraint is why version segments stay digit strings
 * compared by length and then lexically (the `ts-data-forge` rules object to
 * `Number()` and `parseInt`, and the helper they want is not there to import),
 * and why the root `eslint.config.mts` turns those rules off here
 * (`scriptsRunBeforeInstall` in `tools/configs/`). `Temporal` is what Node 26
 * has, so the script needs the Node the workflow runs on (`volta.node`), not
 * the floor of the compatibility matrix. The test runs the file under `node`
 * against a fake `pnpm` and a fake GitHub API to keep all of this true.
 *
 * `pnpm config get` reads `minimumReleaseAge` from `pnpm-workspace.yaml`, so
 * the cutoff cannot disagree with the one the next install applies.
 */
export const main = async (argv: readonly string[]): Promise<void> => {
  const command = argv[2];

  switch (command) {
    case 'pnpm': {
      await selfUpdatePnpm();

      break;
    }

    case 'actions': {
      await updateActionPins();

      break;
    }

    case 'release-binaries': {
      const to = parseToOption(argv.slice(3));

      if (to === 'invalid') {
        console.error(releaseBinariesUsage);

        process.exit(2);
      }

      const refused = await updateReleaseBinaryPins(
        to === undefined ? {} : { to },
      );

      if (refused !== undefined) {
        console.error(`❌ ${refused}`);

        process.exit(1);
      }

      break;
    }

    case undefined:
    default: {
      console.error(
        'Usage: node mature-updates.mts <pnpm | actions | release-binaries [--to <tool>@<x.y.z> [--keep <reason>]]>',
      );

      process.exit(2);
    }
  }
};

// ---------------------------------------------------------------------------
// `pnpm`
// ---------------------------------------------------------------------------

export const selfUpdatePnpm = async (
  now: number = Temporal.Now.instant().epochMilliseconds,
): Promise<void> => {
  const hold = await readMinimumReleaseAge();

  const cutoff = now - hold.milliseconds;

  const metadata = await readRegistryMetadata('pnpm');

  const selection = selectMatureVersion(metadata, cutoff);

  if (selection === undefined) {
    console.error(
      `No stable pnpm release is older than minimumReleaseAge (${hold.minutes} min).`,
    );

    process.exit(1);
  }

  const { target, heldBack } = selection;

  console.log(describeHold(hold, cutoff));

  console.log(`Newest mature pnpm: ${target}`);

  console.log(`Held back by minimumReleaseAge: [${heldBack.join(', ')}]`);

  await runStreamed('pnpm', ['self-update', target]);
};

/**
 * The newest stable version published at or before `cutoff` (epoch ms), and the
 * stable versions newer than it that the hold keeps back. `undefined` when no
 * stable version is old enough. A version whose publish time is missing or
 * unreadable is skipped — age unknown is not age proven.
 */
export const selectMatureVersion = (
  metadata: RegistryMetadata,
  cutoff: number,
): Readonly<{ target: string; heldBack: readonly string[] }> | undefined => {
  const stable = metadata.versions
    .map((version) => ({ version, parsed: parseStableVersion(version) }))
    .filter(
      (entry): entry is Readonly<{ version: string; parsed: StableVersion }> =>
        entry.parsed !== undefined,
    )
    .toSorted((a, b) => compareVersions(a.parsed, b.parsed));

  const mature = stable.filter(({ version }) => {
    const publishedAt = toEpochMilliseconds(metadata.time[version]);

    return publishedAt !== undefined && publishedAt <= cutoff;
  });

  const newest = mature.at(-1);

  if (newest === undefined) {
    return undefined;
  }

  return {
    target: newest.version,
    heldBack: stable
      .filter(({ parsed }) => compareVersions(parsed, newest.parsed) > 0)
      .map(({ version }) => version),
  };
};

/** What `pnpm view <name> versions time --json` answers. */
export type RegistryMetadata = Readonly<{
  versions: readonly string[];
  time: ReadonlyRecord<string, unknown>;
}>;

/**
 * Among `releases`, the newest on the same line as `currentTag` that is newer
 * than it and was published at or before `cutoff`; the same-line releases the
 * hold keeps back (newer than the chosen one, or than the current pin when
 * nothing is chosen); and the newer lines that wait for a human. Drafts and
 * prereleases are not candidates. A line is the major unless `lineOf` says
 * otherwise.
 */
export const selectMatureRelease = (
  releases: readonly Release[],
  currentTag: string,
  cutoff: number,
  lineOf: (version: StableVersion) => string = ({ major }) => major,
): ReleaseSelection => {
  const current = parseStableVersion(stripTagPrefix(currentTag));

  if (current === undefined) {
    return { target: undefined, heldBack: [], linesWaiting: [] };
  }

  const stable = releases
    .filter(isStableRelease)
    .map((release) => ({
      release,
      parsed: parseStableVersion(stripTagPrefix(release.tag)),
    }))
    .filter(
      (entry): entry is Readonly<{ release: Release; parsed: StableVersion }> =>
        entry.parsed !== undefined,
    )
    .toSorted((a, b) => compareVersions(a.parsed, b.parsed));

  const currentLine = lineOf(current);

  const newer = stable.filter(
    ({ parsed }) => compareVersions(parsed, current) > 0,
  );

  const newerSameLine = newer.filter(
    ({ parsed }) => lineOf(parsed) === currentLine,
  );

  const mature = newerSameLine.filter(({ release }) =>
    isPublishedBy(release, cutoff),
  );

  const target = mature.at(-1);

  const floor = target?.parsed ?? current;

  return {
    target: target?.release.tag,
    heldBack: newerSameLine
      .filter(({ parsed }) => compareVersions(parsed, floor) > 0)
      .map(({ release }) => release.tag),
    // `newer` is in ascending order, and so are the lines taken from it.
    linesWaiting: Array.from(
      new Set(
        newer
          .map(({ parsed }) => lineOf(parsed))
          .filter((line) => line !== currentLine),
      ),
    ),
  };
};

/**
 * The line a release-binary pin moves within: the range a caret puts around it.
 * Its major; for a `0.x` version, `0.<minor>`; for a `0.0.x` one, the version
 * itself, which then never moves on its own.
 *
 * `pnpm-update.yml`'s `commit` job repeats this rule inline in jq to check the
 * pins it is handed, together with the `v<version>` tag and what
 * {@link readAssetDigests} accepts; change that jq with any of them.
 */
export const releaseLine = ({ major, minor, patch }: StableVersion): string =>
  major !== '0'
    ? major
    : minor !== '0'
      ? (`0.${minor}` as const)
      : (`0.0.${patch}` as const);

/**
 * `uses: owner/repo[/path]@vX.Y.Z`, optionally followed by a comment — the
 * shape `gh actions-lock` writes, a full version whose commit the lockfile
 * records, and the only one this moves. A local action or workflow (`./…`,
 * `$/…`), a partial version (`v7`), a branch, or a SHA is left alone.
 */
export const parseActionPinLine = (
  line: string,
): StrictOmit<ActionPin, 'file' | 'line'> | undefined => {
  const match = /^(\s*-?\s*uses:\s+)(\S+)@(v?\d+\.\d+\.\d+)(.*)$/u.exec(line);

  if (match === null) {
    return undefined;
  }

  const [, prefix, reference, tag, comment] = match;

  // After the version, a comment, blanks or nothing: `@v7.0.1-rc.1` is another
  // tag.
  if (
    prefix === undefined ||
    reference === undefined ||
    tag === undefined ||
    comment === undefined ||
    !/^(?:\s*|\s+#.*)$/u.test(comment)
  ) {
    return undefined;
  }

  const [owner, name, ...rest] = reference.split('/');

  if (
    owner === undefined ||
    name === undefined ||
    !isRepositorySegment(owner) ||
    !isRepositorySegment(name)
  ) {
    return undefined;
  }

  return {
    prefix,
    repo: `${owner}/${name}`,
    subpath: rest.map((segment) => `/${segment}`).join(''),
    tag,
    comment,
  };
};

export const renderActionPin = (
  pin: StrictOmit<ActionPin, 'file' | 'line'>,
): string =>
  `${pin.prefix}${pin.repo}${pin.subpath}@${pin.tag}${pin.comment}` as const;

export const compareVersions = (a: StableVersion, b: StableVersion): number => {
  const major = compareDigits(a.major, b.major);

  if (major !== 0) {
    return major;
  }

  const minor = compareDigits(a.minor, b.minor);

  return minor !== 0 ? minor : compareDigits(a.patch, b.patch);
};

// ---------------------------------------------------------------------------
// `actions`
// ---------------------------------------------------------------------------

export const updateActionPins = async (
  options: Readonly<{
    githubDir?: string;
    api?: GitHubApi;
    now?: number;
  }> = {},
): Promise<void> => {
  const githubDir = options.githubDir ?? path.join(process.cwd(), '.github');

  // Asked before anything is rewritten: a missing extension fails the run with
  // the tree as it was, rather than with pins moved and a lockfile that no
  // longer covers them.
  await assertGhActionsLockInstalled();

  const api = options.api ?? createGitHubApi();

  const now = options.now ?? Temporal.Now.instant().epochMilliseconds;

  const hold = await readMinimumReleaseAge();

  const cutoff = now - hold.milliseconds;

  console.log(describeHold(hold, cutoff));

  const pins = readActionPins(githubDir);

  // Accepted by `gh actions-lock` and the runner alike, and never moved: say so
  // on every run, rather than let it fall behind without a word.
  for (const { file, line, text } of readUnmovablePins(githubDir)) {
    console.log(
      `::warning file=${path.relative(path.dirname(githubDir), file)},line=${line + 1}::Not moved by update-actions, which moves \`owner/repo@vX.Y.Z\` only: ${text.trim()}`,
    );
  }

  const groups = Object.groupBy(pins, (pin) => `${pin.repo}@${pin.tag}`);

  const mut_updates: ActionPinUpdate[] = [];

  for (const group of Object.values(groups)) {
    const first = group?.[0];

    if (group === undefined || first === undefined) {
      continue;
    }

    const releases = await api.releases(first.repo, first.tag);

    const selection = selectMatureRelease(releases, first.tag, cutoff);

    console.log(describeSelection(first, selection));

    if (selection.target === undefined) {
      continue;
    }

    mut_updates.push(
      ...group.map((pin) => ({ pin, tag: selection.target ?? '' })),
    );
  }

  for (const [file, fileUpdates] of Object.entries(
    Object.groupBy(mut_updates, ({ pin }) => pin.file),
  )) {
    if (fileUpdates === undefined) {
      continue;
    }

    // eslint-disable-next-line security/detect-non-literal-fs-filename -- files found by `listPinnedFiles`.
    const lines = fs.readFileSync(file, 'utf8').split('\n');

    const rewritten = fileUpdates.reduce(
      (acc, { pin, tag }) =>
        acc.with(pin.line, renderActionPin({ ...pin, tag })),
      lines,
    );

    // eslint-disable-next-line security/detect-non-literal-fs-filename -- files found by `listPinnedFiles`.
    fs.writeFileSync(file, rewritten.join('\n'));
  }

  console.log(`Moved ${mut_updates.length} action pin(s).`);

  // A workflow whose tag moved and whose lockfile entry did not fails at job
  // start once it runs, so the two move together. Nothing moved, nothing to
  // record: the lockfile is left as it is.
  if (mut_updates.length > 0) {
    await regenerateLockfile(path.dirname(githubDir));
  }
};

export type ActionPin = Readonly<{
  /** Absolute path of the workflow or `action.yml`. */
  file: string;
  /** Zero-based line index within `file`. */
  line: number;
  /** Everything before the action reference, e.g. `      - uses: `. */
  prefix: string;
  /** `owner/repo`. */
  repo: string;
  /** `/path` inside the repository, or `''`. */
  subpath: string;
  /** The version, as written (`v7.0.1`). */
  tag: string;
  /** What follows the version on the line (` # why`), or `''`. */
  comment: string;
}>;

export type Release = Readonly<{
  tag: string;
  publishedAt: string | undefined;
  draft: boolean;
  prerelease: boolean;
  assets: readonly ReleaseAsset[];
}>;

export type ReleaseAsset = Readonly<{
  name: string;
  /** `sha256:<hex>`, as the Releases API reports it; absent on old uploads. */
  digest: string | undefined;
  /** When the file was last uploaded, which can be long after `publishedAt`. */
  updatedAt: string | undefined;
}>;

export type ReleaseSelection = Readonly<{
  target: string | undefined;
  heldBack: readonly string[];
  linesWaiting: readonly string[];
}>;

export type GitHubApi = Readonly<{
  /**
   * The repository's releases, newest first, fetched at least as far back as
   * `currentTag` so that everything newer than it is in hand.
   */
  releases: (repo: string, currentTag: string) => Promise<readonly Release[]>;
  /** The release `tag` names, or `undefined` when there is none. */
  releaseByTag: (repo: string, tag: string) => Promise<Release | undefined>;
}>;

type ActionPinUpdate = Readonly<{ pin: ActionPin; tag: string }>;

/** `release-binaries --to <tool>@<x.y.z> [--keep <reason>]`. */
export type ReleaseBinaryTarget = Readonly<{
  name: string;
  version: string;
  /** Why the version is kept, which the scheduled run then leaves alone. */
  keep?: string;
}>;

const releaseBinariesUsage =
  'Usage: node mature-updates.mts release-binaries [--to <tool>@<x.y.z> [--keep <reason>]]';

// ---------------------------------------------------------------------------
// `release-binaries`
// ---------------------------------------------------------------------------

export const updateReleaseBinaryPins = async (
  options: Readonly<{
    configPath?: string;
    api?: GitHubApi;
    now?: number;
    /** The one tool to pin, and the version, chosen by hand. */
    to?: ReleaseBinaryTarget;
  }> = {},
): Promise<string | undefined> => {
  const configPath =
    options.configPath ??
    path.join(process.cwd(), 'tools', 'configs', 'release-binaries.json');

  const api = options.api ?? createGitHubApi();

  const now = options.now ?? Temporal.Now.instant().epochMilliseconds;

  const hold = await readMinimumReleaseAge();

  const cutoff = now - hold.milliseconds;

  console.log(describeHold(hold, cutoff));

  const tools = parseReleaseBinaryPins(
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the pin file.
    JSON.parse(fs.readFileSync(configPath, 'utf8')),
  );

  if (options.to !== undefined) {
    return pinByHand(configPath, tools, options.to, api, cutoff);
  }

  const staleKeeps = tools.filter(
    ({ pin, keep }) => keep !== undefined && keep.version !== pin.version,
  );

  if (staleKeeps.length > 0) {
    return staleKeeps
      .map(
        ({ name, pin, keep }) =>
          `${name}: "keep" names ${keep?.version ?? ''}, and the pinned version is ${pin.version}; pin it again with --to (and --keep, to keep it).`,
      )
      .join('\n');
  }

  const mut_next: MutableRecord<string, unknown> = {};

  const mut_moved: string[] = [];

  for (const { name, pin, raw, keep } of tools) {
    const currentTag = `v${pin.version}` as const;

    if (keep !== undefined) {
      console.log(
        `${name} (${pin.repository}): ${currentTag} kept by hand (${keep.reason}); not moved.`,
      );

      mut_next[name] = raw;

      continue;
    }

    // Only `v<version>` tags: that is the tag the download URL is built from
    // (`tools/scripts/lib/release-binaries.mts`).
    const fetched = await api.releases(pin.repository, currentTag);

    const releases = fetched.filter(({ tag }) => tag.startsWith('v'));

    const move = findMove(name, pin, releases, cutoff);

    // The move actually made, and everything newer on the line as held back —
    // what the hold kept and what `findMove` could not take, the lines it
    // printed saying why. With no cutoff, nothing newer is taken.
    console.log(
      describeMove(`${name} (${pin.repository})`, currentTag, {
        ...selectMatureRelease(
          releases,
          move?.release.tag ?? currentTag,
          Number.NEGATIVE_INFINITY,
          releaseLine,
        ),
        target: move?.release.tag,
      }),
    );

    mut_next[name] =
      move === undefined ? raw : movePin(raw, move.release.tag, move.digests);

    if (move !== undefined) {
      mut_moved.push(name);
    }
  }

  if (mut_moved.length > 0) {
    writePins(configPath, mut_next);
  }

  console.log(`Moved ${mut_moved.length} release-binary pin(s).`);

  return undefined;
};

// ---------------------------------------------------------------------------
// shared
// ---------------------------------------------------------------------------

/** `x.y.z` and nothing else — a prerelease or a tag is not a candidate. */
export const parseStableVersion = (
  version: string,
): StableVersion | undefined => {
  const match = /^(\d+)\.(\d+)\.(\d+)$/u.exec(version);

  if (match === null) {
    return undefined;
  }

  const [, major, minor, patch] = match;

  return major === undefined || minor === undefined || patch === undefined
    ? undefined
    : { major, minor, patch };
};

/** `pnpm view`, so the registry is the one the next install reads. */
export const readRegistryMetadata = async (
  packageName: string,
): Promise<RegistryMetadata> => {
  const raw: unknown = JSON.parse(
    await pnpmStdout(['view', packageName, 'versions', 'time', '--json']),
  );

  const metadata = parseRegistryMetadata(raw);

  if (metadata === undefined) {
    throw new Error(
      `\`pnpm view ${packageName} versions time --json\` did not return { versions: string[], time: object }.`,
    );
  }

  return metadata;
};

/** `minimumReleaseAge` is minutes; anything unparsable counts as no hold. */
export const readMinimumReleaseAge = async (): Promise<Hold> => {
  const minutes = await pnpmStdout(['config', 'get', 'minimumReleaseAge']);

  try {
    return {
      minutes,
      milliseconds: Temporal.Duration.from(`PT${minutes}M`).total(
        'milliseconds',
      ),
    };
  } catch {
    return { minutes, milliseconds: 0 };
  }
};

export const describeHold = (hold: Hold, cutoff: number): string =>
  `minimumReleaseAge: ${hold.minutes} min (cutoff ${Temporal.Instant.fromEpochMilliseconds(cutoff).toString()})` as const;

const toEpochMilliseconds = (value: unknown): number | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  try {
    return Temporal.Instant.from(value).epochMilliseconds;
  } catch {
    return undefined;
  }
};

/** Neither a draft nor a prerelease: what a pin may move to. */
const isStableRelease = (release: Release): boolean =>
  !release.draft && !release.prerelease;

/** Published at or before `cutoff`, which a release with no date is not. */
const isPublishedBy = (release: Release, cutoff: number): boolean => {
  const publishedAt = toEpochMilliseconds(release.publishedAt);

  return publishedAt !== undefined && publishedAt <= cutoff;
};

/**
 * Digit strings, as the regex captured them. Semver forbids leading zeros, so a
 * longer run is a larger number and equal-length runs compare lexically.
 */
export type StableVersion = Readonly<{
  major: string;
  minor: string;
  patch: string;
}>;

/** `minimumReleaseAge`, as pnpm reports it and in milliseconds. */
export type Hold = Readonly<{ minutes: string; milliseconds: number }>;

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const isRecord = (value: unknown): value is ReadonlyRecord<string, unknown> =>
  typeof value === 'object' && value !== null;

const isListOfStrings = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string');

const parseRegistryMetadata = (raw: unknown): RegistryMetadata | undefined => {
  if (!isRecord(raw)) {
    return undefined;
  }

  const { versions, time } = raw;

  return !isListOfStrings(versions) || !isRecord(time)
    ? undefined
    : { versions, time };
};

const execFileAsync = util.promisify(execFile);

/**
 * Closes the stdin of the process `util.promisify(execFile)` started and
 * returns the same promise. The promisified `execFile` leaves stdin an open
 * pipe, where `execFileSync` closed it at once: a process that reads it would
 * wait for input that never comes.
 */
const closingStdin = <T,>(
  // eslint-disable-next-line @typescript-eslint/prefer-readonly-parameter-types -- a ChildProcess, whose stdin is ended here
  running: PromiseWithChild<T>,
): PromiseWithChild<T> => {
  running.child.stdin?.end();

  return running;
};

/** Stdout only; stderr is passed on, so a pnpm warning is seen and not parsed. */
const pnpmStdout = async (args: readonly string[]): Promise<string> => {
  const { stdout, stderr } = await closingStdin(
    execFileAsync('pnpm', args, {
      encoding: 'utf8',
    }),
  );

  process.stderr.write(stderr);

  return stdout.trim();
};

const isRepositorySegment = (segment: string): boolean =>
  /^[\w.-]+$/u.test(segment);

/**
 * Where a pin can be: the workflows, which GitHub reads from
 * `.github/workflows/` alone, and the composite actions, which can live
 * anywhere in the tree and are kept under `.github/actions/` so that this finds
 * them. `pnpm-update.yml` allows the same two sets of paths in the patch its
 * `commit` job applies; a third place has to be added to both.
 */
const listPinnedFiles = (githubDir: string): readonly string[] => {
  const workflowsDir = path.join(githubDir, 'workflows');

  const actionsDir = path.join(githubDir, 'actions');

  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the workflows directory.
  const workflows = fs
    .readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/u.test(name))
    .map((name) => path.join(workflowsDir, name));

  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the actions directory.
  const hasActions = fs.existsSync(actionsDir);

  const actions = hasActions
    ? // eslint-disable-next-line security/detect-non-literal-fs-filename -- the actions directory.
      fs
        .readdirSync(actionsDir, { encoding: 'utf8', recursive: true })
        .filter((name) => /^action\.ya?ml$/u.test(path.basename(name)))
        .map((name) => path.join(actionsDir, name))
    : ([] as const);

  return [...workflows, ...actions].toSorted();
};

/** Fails, saying how to install it, unless `gh actions-lock` runs. */
const assertGhActionsLockInstalled = async (): Promise<void> => {
  try {
    await closingStdin(
      execFileAsync('gh', ['actions-lock', '--version'], { encoding: 'utf8' }),
    );
  } catch (error) {
    throw new Error(
      '`gh actions-lock --version` failed, and the lockfile has to be regenerated whenever a pin moves. Install the extension at the release `.github/actions/install-gh-actions-lock/action.yml` names (`gh extension install github/gh-actions-lock --pin <tag>`).',
      { cause: error },
    );
  }
};

/**
 * Runs `command`, its output going straight to the log as it runs, and rejects
 * unless it exits 0. `spawn` rather than `runInherited`, which this file cannot
 * import (see the header).
 */
const runStreamed = async (
  command: string,
  args: readonly string[],
  cwd?: string,
): Promise<void> => {
  const status = await new Promise<number | null>((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      ...(cwd === undefined ? {} : { cwd }),
    });

    child.once('error', reject);

    child.once('close', resolve);
  });

  if (status !== 0) {
    throw new Error(
      `${[command, ...args].join(' ')} exited with ${status ?? 'a signal'}.`,
    );
  }
};

/**
 * `gh actions-lock`, run at the repository `root`: it re-pins every entry whose
 * tag changed and writes `.github/workflows/actions.lock`. It onboards no
 * workflow on the default branch, where verify-lockfile.yml has already held
 * every merged one to the lockfile.
 */
const regenerateLockfile = (root: string): Promise<void> =>
  runStreamed('gh', ['actions-lock', '--no-interactive'], root);

const readActionPins = (githubDir: string): readonly ActionPin[] =>
  listPinnedFiles(githubDir).flatMap((file) =>
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a workflow or an `action.yml`.
    fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((text, line) => {
        const pin = parseActionPinLine(text);

        return pin === undefined ? [] : [{ ...pin, file, line }];
      }),
  );

/**
 * Each `uses:` of another repository's action that {@link parseActionPinLine}
 * does not read: a SHA, a partial version, a branch.
 */
const readUnmovablePins = (
  githubDir: string,
): readonly Readonly<{ file: string; line: number; text: string }>[] =>
  listPinnedFiles(githubDir).flatMap((file) =>
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a workflow or an `action.yml`.
    fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((text, line) =>
        /^\s*-?\s*uses:\s+[\w-][\w.-]*\/\S*@/u.test(text) &&
        parseActionPinLine(text) === undefined
          ? [{ file, line, text }]
          : [],
      ),
  );

const describeMove = (
  subject: string,
  currentTag: string,
  selection: ReleaseSelection,
): string => {
  const move =
    selection.target === undefined
      ? (`${currentTag} unchanged` as const)
      : (`${currentTag} -> ${selection.target}` as const);

  const heldBack =
    `held back by minimumReleaseAge: [${selection.heldBack.join(', ')}]` as const;

  const majors =
    `newer lines waiting for a human: [${selection.linesWaiting.join(', ')}]` as const;

  return `${subject}: ${move} (${heldBack}; ${majors})`;
};

const describeSelection = (
  pin: ActionPin,
  selection: ReleaseSelection,
): string => describeMove(pin.repo, pin.tag, selection);

const stripTagPrefix = (tag: string): string => tag.replace(/^v/u, '');

const isListOfRecords = (
  value: unknown,
): value is readonly ReadonlyRecord<string, unknown>[] =>
  Array.isArray(value) && value.every(isRecord);

const parseRelease = (raw: ReadonlyRecord<string, unknown>): Release =>
  ({
    tag: typeof raw['tag_name'] === 'string' ? raw['tag_name'] : ('' as const),
    publishedAt:
      typeof raw['published_at'] === 'string' ? raw['published_at'] : undefined,
    draft: raw['draft'] === true,
    prerelease: raw['prerelease'] === true,
    assets: isListOfRecords(raw['assets'])
      ? raw['assets'].map((asset) => ({
          name: typeof asset['name'] === 'string' ? asset['name'] : '',
          digest:
            typeof asset['digest'] === 'string' ? asset['digest'] : undefined,
          updatedAt:
            typeof asset['updated_at'] === 'string'
              ? asset['updated_at']
              : undefined,
        }))
      : ([] as const),
  }) as const;

/**
 * Not `libs/pr-merge-queue/src/lib/github-api.mts`, which every other command calls the
 * API through: it imports `ts-data-forge`, and this runs before `pnpm install`
 * (see `main`). The token is read in the same order.
 */
const createGitHubApi = (): GitHubApi => {
  const baseUrl = (
    process.env['GITHUB_API_URL'] ?? 'https://api.github.com'
  ).replace(/\/$/u, '');

  const token = process.env['GH_TOKEN'] ?? process.env['GITHUB_TOKEN'];

  /** The answer to `GET route`, or `undefined` for a 404 when `notFound` allows it. */
  const request = async (
    route: string,
    accept: string,
    notFound: 'throw' | 'undefined' = 'throw',
  ): Promise<Readonly<{ text: string; lastPage: boolean }> | undefined> => {
    const response = await fetch(`${baseUrl}${route}`, {
      headers: {
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
      },
    });

    if (notFound === 'undefined' && response.status === 404) {
      return undefined;
    }

    if (!response.ok) {
      throw new Error(
        `GET ${route} answered ${response.status} ${response.statusText}: ${await response.text()}`,
      );
    }

    const link = response.headers.get('link') ?? '';

    return {
      text: await response.text(),
      lastPage: !link.includes('rel="next"'),
    };
  };

  /** `request`, for the routes where a 404 is an error. */
  const requestFound = async (
    route: string,
    accept: string,
  ): Promise<Readonly<{ text: string; lastPage: boolean }>> => {
    const answer = await request(route, accept);

    // Unreachable: with `'throw'`, a 404 has thrown above. Here for the type.
    if (answer === undefined) {
      throw new Error(`GET ${route} answered 404.`);
    }

    return answer;
  };

  const releasesPage = async (
    repo: string,
    page: number,
  ): Promise<Readonly<{ releases: readonly Release[]; lastPage: boolean }>> => {
    const { text, lastPage } = await requestFound(
      `/repos/${repo}/releases?per_page=100&page=${page}`,
      'application/vnd.github+json',
    );

    const raw: unknown = JSON.parse(text);

    if (!isListOfRecords(raw)) {
      throw new Error(`GET /repos/${repo}/releases did not return a list.`);
    }

    return { releases: raw.map(parseRelease), lastPage };
  };

  return {
    releases: async (repo, currentTag) => {
      const current = parseStableVersion(stripTagPrefix(currentTag));

      const mut_collected: Release[] = [];

      for (let mut_page = 1; mut_page <= maxReleasePages; mut_page += 1) {
        const { releases, lastPage } = await releasesPage(repo, mut_page);

        mut_collected.push(...releases);

        const reachedCurrent = releases.some(({ tag }) => {
          const parsed = parseStableVersion(stripTagPrefix(tag));

          return (
            current !== undefined &&
            parsed !== undefined &&
            compareVersions(parsed, current) <= 0
          );
        });

        if (lastPage || reachedCurrent) {
          break;
        }
      }

      return mut_collected;
    },

    releaseByTag: async (repo, tag) => {
      // `tag` is `v<x.y.z>`, which needs no escaping. A draft has no tag route,
      // so it answers 404 like a release that does not exist.
      const route = `/repos/${repo}/releases/tags/${tag}` as const;

      const answer = await request(
        route,
        'application/vnd.github+json',
        'undefined',
      );

      if (answer === undefined) {
        return undefined;
      }

      const raw: unknown = JSON.parse(answer.text);

      if (!isRecord(raw)) {
        throw new Error(`GET ${route} did not return an object.`);
      }

      return parseRelease(raw);
    },
  };
};

/**
 * Releases come newest first, and the ones that matter are the ones newer than
 * the current pin; paging stops once a page reaches it. This cap is for a
 * repository that never does — 1,000 releases is more than any action here has.
 */
const maxReleasePages = 10;

/**
 * The SHA-256 of each of `pin`'s assets in `release`, by platform, or why the
 * move cannot be made: an asset the release does not carry or one with no
 * digest (both a warning, since they need a person), or one uploaded after
 * `cutoff`. A release's files can be uploaded or replaced long after it was
 * published, so the hold applies to each of them as well as to the release.
 * `pnpm-update.yml`'s `commit` job checks the pins against the same rule (see
 * {@link releaseLine}), more strictly: one asset per name, and the hold read
 * only from `pnpm-workspace.yaml`'s
 * top-level key, refusing the pins when it is not there.
 */
const readAssetDigests = (
  name: string,
  pin: ReleaseBinaryPin,
  release: Release,
  cutoff: number,
): ReadonlyRecord<string, string> | string => {
  const version = stripTagPrefix(release.tag);

  const entries = Object.entries(pin.assets).map(
    ([platform, { name: template }]) => {
      const assetName = template.replaceAll('{version}', () => version);

      const asset = release.assets.find(
        (candidate) => candidate.name === assetName,
      );

      const uploadedAt = toEpochMilliseconds(asset?.updatedAt);

      return {
        platform,
        assetName,
        found: asset !== undefined,
        uploadedAt,
        mature: uploadedAt !== undefined && uploadedAt <= cutoff,
        sha256: /^sha256:(?<hex>[0-9a-f]{64})$/u.exec(asset?.digest ?? '')
          ?.groups?.['hex'],
      };
    },
  );

  const missing = entries.find(({ found }) => !found);

  if (missing !== undefined) {
    return `::warning::${name}: ${release.tag} has no asset named ${missing.assetName}; not taken.`;
  }

  const undigested = entries.find(({ sha256 }) => sha256 === undefined);

  if (undigested !== undefined) {
    return `::warning::${name}: ${release.tag} has no SHA-256 digest for ${undigested.assetName}; not taken.`;
  }

  const young = entries.find(({ mature }) => !mature);

  if (young !== undefined) {
    return young.uploadedAt === undefined
      ? `${name}: ${young.assetName} of ${release.tag} has no upload time to hold it to; not taken.`
      : `${name}: ${young.assetName} of ${release.tag} was uploaded after the cutoff; not taken.`;
  }

  return Object.fromEntries(
    entries.map(({ platform, sha256 }) => [platform, sha256 ?? '']),
  );
};

/**
 * The newest release `pin` can move to and its digests: the one
 * `selectMatureRelease` picks, or, when that one cannot be taken
 * ({@link readAssetDigests}), the next one down the same line.
 */
const findMove = (
  name: string,
  pin: ReleaseBinaryPin,
  releases: readonly Release[],
  cutoff: number,
):
  | Readonly<{ release: Release; digests: ReadonlyRecord<string, string> }>
  | undefined => {
  const currentTag = `v${pin.version}` as const;

  const { target } = selectMatureRelease(
    releases,
    currentTag,
    cutoff,
    releaseLine,
  );

  const release = releases.find(({ tag }) => tag === target);

  if (release === undefined) {
    return undefined;
  }

  const digests = readAssetDigests(name, pin, release, cutoff);

  if (typeof digests === 'string') {
    console.log(digests);

    return findMove(
      name,
      pin,
      releases.filter((candidate) => candidate !== release),
      cutoff,
    );
  }

  return { release, digests };
};

/** The pin file as both moves write it. */
const writePins = (
  configPath: string,
  pins: ReadonlyRecord<string, unknown>,
): void => {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the pin file.
  fs.writeFileSync(configPath, `${JSON.stringify(pins, undefined, 2)}\n`);
};

/**
 * `raw` with its version and digests replaced and everything else, a key this
 * does not know included, as it was.
 */
const movePin = (
  raw: ReadonlyRecord<string, unknown>,
  tag: string,
  digests: ReadonlyRecord<string, string>,
): ReadonlyRecord<string, unknown> => {
  const assets = isRecord(raw['assets']) ? raw['assets'] : ({} as const);

  return {
    ...raw,
    version: stripTagPrefix(tag),
    assets: Object.fromEntries(
      Object.entries(assets).map(([platform, asset]) => [
        platform,
        { ...(isRecord(asset) ? asset : {}), sha256: digests[platform] },
      ]),
    ),
  };
};

/**
 * `release-binaries --to`: the one tool named pinned to the release
 * `v<version>`, every other tool left as it is, or why it cannot be, which
 * leaves the file untouched: no tool of that name, no such published release (a
 * draft has none), a prerelease, the release or one of its assets
 * ({@link readAssetDigests}) younger than the hold, or the pinned version whose
 * files were uploaded again.
 */
const pinByHand = async (
  configPath: string,
  tools: ReturnType<typeof parseReleaseBinaryPins>,
  to: ReleaseBinaryTarget,
  api: GitHubApi,
  cutoff: number,
): Promise<string | undefined> => {
  const tool = tools.find((entry) => entry.name === to.name);

  if (tool === undefined) {
    return `tools/configs/release-binaries.json pins no tool named "${to.name}".`;
  }

  const { name, pin, raw, keep } = tool;

  const tag = `v${to.version}` as const;

  const release = await api.releaseByTag(pin.repository, tag);

  if (release === undefined) {
    return `${name}: ${pin.repository} has no published release ${tag}, or cannot be read.`;
  }

  if (!isStableRelease(release)) {
    return `${name}: ${tag} is a draft or a prerelease; not taken.`;
  }

  if (!isPublishedBy(release, cutoff)) {
    return toEpochMilliseconds(release.publishedAt) === undefined
      ? `${name}: ${tag} has no publication time to hold it to; not taken.`
      : `${name}: ${tag} was published after the cutoff; not taken.`;
  }

  const digests = readAssetDigests(name, pin, release, cutoff);

  if (typeof digests === 'string') {
    return digests.replace(/^::warning::/u, '');
  }

  const currentTag = `v${pin.version}` as const;

  // The same version with another digest is an upload replaced since it was
  // pinned, which is worth reporting, not re-pinning
  // (`tools/scripts/lib/release-binaries.mts`).
  const replaced =
    currentTag === tag
      ? Object.entries(digests).find(
          ([platform, sha256]) => pin.assets[platform]?.sha256 !== sha256,
        )
      : undefined;

  if (replaced !== undefined) {
    return `${name}: the ${replaced[0]} asset of ${tag} is ${replaced[1]}, not the pinned digest; not re-pinned. Either the version was edited by hand without its digests (put back the version last pinned, then use --to), or the file was uploaded again, which is worth reporting.`;
  }

  // The same version with the same digests: a replaced one was refused above.
  const changed = currentTag !== tag;

  const keepChanged =
    keep?.reason !== to.keep ||
    (to.keep !== undefined && keep?.version !== to.version);

  console.log(
    `${name} (${pin.repository}): ${currentTag} ${changed ? `-> ${tag}` : 'unchanged'} (--to)${
      to.keep === undefined
        ? keep === undefined
          ? ''
          : ', no longer kept'
        : `, kept (${to.keep})`
    }`,
  );

  if (changed || keepChanged) {
    const moved = Object.fromEntries(
      Object.entries(changed ? movePin(raw, tag, digests) : raw).filter(
        ([key]) => key !== 'keep',
      ),
    );

    writePins(
      configPath,
      Object.fromEntries(
        tools.map((entry) => [
          entry.name,
          entry.name === name
            ? to.keep === undefined
              ? moved
              : { ...moved, keep: { version: to.version, reason: to.keep } }
            : entry.raw,
        ]),
      ),
    );
  }

  console.log(`Moved ${changed ? 1 : 0} release-binary pin(s).`);

  return undefined;
};

/**
 * The `--to` of `release-binaries`, `undefined` for none, or `'invalid'` for
 * anything else after the command.
 */
const parseToOption = (
  argsAsGiven: readonly string[],
): ReleaseBinaryTarget | 'invalid' | undefined => {
  // `pnpm run update-release-binaries -- --to …` forwards the `--` as well.
  const args = argsAsGiven[0] === '--' ? argsAsGiven.slice(1) : argsAsGiven;

  if (args.length === 0) {
    return undefined;
  }

  const [toFlag, toValue, keepFlag, keepValue, ...rest] = args;

  const keep =
    keepFlag === undefined
      ? undefined
      : keepFlag === '--keep' &&
          keepValue !== undefined &&
          keepValue.trim() !== '' &&
          rest.length === 0
        ? keepValue
        : 'invalid';

  const target =
    toFlag === '--to' && toValue !== undefined && keep !== 'invalid'
      ? /^(?<name>[^@\s]+)@(?<version>\S+)$/u.exec(toValue)?.groups
      : undefined;

  const name = target?.['name'];

  const version = target?.['version'];

  return name === undefined ||
    version === undefined ||
    parseStableVersion(version) === undefined
    ? 'invalid'
    : { name, version, ...(keep === undefined ? {} : { keep }) };
};

const parseReleaseBinaryPin = (raw: unknown): ReleaseBinaryPin | undefined => {
  if (!isRecord(raw)) {
    return undefined;
  }

  const { repository, version, binary, assets } = raw;

  if (
    typeof repository !== 'string' ||
    typeof version !== 'string' ||
    typeof binary !== 'string' ||
    !isRecord(assets) ||
    // Spliced into URLs; `parseStableVersion` is what a move is made with.
    parseStableVersion(version) === undefined
  ) {
    return undefined;
  }

  const entries = Object.entries(assets).map(([platform, asset]) =>
    isRecord(asset) &&
    typeof asset['name'] === 'string' &&
    typeof asset['sha256'] === 'string'
      ? ([platform, { name: asset['name'], sha256: asset['sha256'] }] as const)
      : undefined,
  );

  return entries.every((entry) => entry !== undefined)
    ? { repository, version, binary, assets: Object.fromEntries(entries) }
    : undefined;
};

/**
 * Each tool's pin, read for what this needs, and its JSON as written, which a
 * move rewrites. Not `parseReleaseBinaryPins` from
 * `../lib/release-binaries.mts`, which `check:root:actionlint` reads the file
 * with: that module imports packages that are not installed when this runs (see
 * the header). Its stricter check of the digests is what fails a malformed
 * file.
 */
const parseReleaseBinaryPins = (
  json: unknown,
): readonly Readonly<{
  name: string;
  pin: ReleaseBinaryPin;
  raw: ReadonlyRecord<string, unknown>;
  /** Present when the version was chosen by hand to be kept (`--keep`). */
  keep: Readonly<{ version: string; reason: string }> | undefined;
}>[] => {
  if (!isRecord(json)) {
    throw new Error('tools/configs/release-binaries.json is not an object.');
  }

  return Object.entries(json).map(([name, raw]) => {
    const pin = parseReleaseBinaryPin(raw);

    if (pin === undefined || !isRecord(raw)) {
      throw new Error(
        `tools/configs/release-binaries.json: "${name}" is not { repository, version, binary, assets: { <platform>: { name, sha256 } }, keep?: { version, reason } }.`,
      );
    }

    const keep = raw['keep'];

    if (keep === undefined) {
      return { name, pin, raw, keep: undefined };
    }

    if (
      !isRecord(keep) ||
      typeof keep['version'] !== 'string' ||
      typeof keep['reason'] !== 'string' ||
      keep['reason'].trim() === ''
    ) {
      throw new Error(
        `tools/configs/release-binaries.json: "${name}".keep is not { version, reason } with a reason.`,
      );
    }

    return {
      name,
      pin,
      raw,
      keep: { version: keep['version'], reason: keep['reason'] },
    };
  });
};

const compareDigits = (a: string, b: string): number =>
  a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0;

/**
 * `isDirectlyExecuted` from `ts-repo-utils`, inlined: that package is not
 * installed when this runs (see the header).
 */
const isDirectlyExecuted = (fileUrl: string): boolean =>
  process.argv[1] !== undefined &&
  // eslint-disable-next-line security/detect-non-literal-fs-filename
  fs.realpathSync(fileURLToPath(fileUrl)) === fs.realpathSync(process.argv[1]);

if (isDirectlyExecuted(import.meta.url)) {
  await main(process.argv);
}
