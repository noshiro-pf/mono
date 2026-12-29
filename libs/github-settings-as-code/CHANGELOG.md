# [2.1.0](https://github.com/noshiro-pf/github-settings-as-code/compare/v2.0.1...v2.1.0) (2026-08-09)

## 4.0.11

### Patch Changes

- 4f942dd: Update dependencies
- Updated dependencies [709cf89]
    - ts-data-forge@15.1.2

## 4.0.10

### Patch Changes

- e8259fd: Read every page of the repository's Actions variables. The list was read in one request, which GitHub answers ten to a page, so with more than ten variables `backup variables` dropped the rest from the declaration and `apply variables` sent `POST` for an existing variable and stopped on `409 Already exists`.
- 5e5d725: `repo-settings` refuses a command line it does not understand — an unknown option such as `--dry-run`; `--owner` or `--repo` without a value or with an empty one; or a third argument — before anything is sent to GitHub, instead of ignoring it and applying anyway.
- Updated dependencies [eb39008]
- Updated dependencies [39c95f1]
- Updated dependencies [1cc22f9]
    - ts-type-forge@9.2.7
    - ts-fortress@13.0.1
    - ts-repo-utils@11.0.1

## 4.0.9

### Patch Changes

- a739052: `repo-settings apply` no longer fails in a repository without `repo-settings/rulesets/` or `repo-settings/environments/`: a target whose directory or file is absent is left untouched, as Pages and Dependabot alerts already were, and `apply all` goes on to the next target instead of stopping at a missing directory. The repository, Actions and variables targets skip a missing `settings.json` the same way.
- 204eca0: `repo-settings apply` writes the applied values back to the file each ruleset or environment was declared in, so renaming one no longer leaves a second file holding the same id, and an environment whose name differs from GitHub's only in case keeps its file. A created ruleset's id is written back as soon as it is created, so a later failure no longer makes the next `apply` create it again. The ruleset list is read across every page and leaves out the organization's and enterprise's rulesets, for both `apply` and `backup`.
- Updated dependencies [2f758a4]
- Updated dependencies [ae57625]
- Updated dependencies [e9340d0]
- Updated dependencies [a6d03ea]
- Updated dependencies [a6d03ea]
- Updated dependencies [e7b459f]
- Updated dependencies [d5640ce]
- Updated dependencies [9b52ae3]
- Updated dependencies [bf5b643]
- Updated dependencies [7d6f898]
- Updated dependencies [9b52ae3]
- Updated dependencies [3ce9fd4]
- Updated dependencies [a6d03ea]
- Updated dependencies [442792e]
- Updated dependencies [fff06e0]
- Updated dependencies [40645fa]
    - ts-type-forge@9.2.6
    - ts-data-forge@15.0.0
    - ts-fortress@13.0.0
    - ts-repo-utils@11.0.0
    - octokit-safe-types@1.2.29

## 4.0.8

### Patch Changes

- bdcd28c: The README now covers the `environments` and `vulnerability-alerts` targets: the target and managed-settings tables, and how `apply` and `backup` treat the Dependabot alerts file.
- Updated dependencies [6d6c016]
- Updated dependencies [7b52a2d]
- Updated dependencies [1394a6b]
    - ts-type-forge@9.2.4
    - ts-data-forge@14.12.1

## 4.0.7

### Patch Changes

- 4f54fa9: `apply` for rulesets and environments now writes back only the resources the declaration files name, instead of every live one. A ruleset or environment that exists only on GitHub is no longer adopted into the declarations, so the drift check keeps reporting it.
- Updated dependencies [bb49866]
- Updated dependencies [9c02332]
- Updated dependencies [a28d46b]
    - ts-repo-utils@10.7.3
    - ts-fortress@12.4.4

## 4.0.6

### Patch Changes

- f523ca5: `apply` for rulesets and environments now reads only the `*.json` files of `repo-settings/rulesets/` and `repo-settings/environments/`. It parsed every file there, so a README beside the declarations made it throw a `SyntaxError` before sending anything, although `backup` already left such a file alone. Both readers and `clearJsonFilesIn` now pick the declaration files through the new `listJsonFilesIn`, and `readRulesetFilesIn` / `readEnvironmentFilesIn` read a given directory.
- Updated dependencies [e9420e9]
- Updated dependencies [2731308]
- Updated dependencies [a48864f]
- Updated dependencies [8859dc2]
- Updated dependencies [1f78470]
- Updated dependencies [d567a6a]
- Updated dependencies [27bc91d]
    - ts-data-forge@14.11.0
    - ts-repo-utils@10.7.2
    - ts-fortress@12.4.3

## 4.0.5

### Patch Changes

- ca74a91: Update dependencies
- Updated dependencies [1ebff9f]
- Updated dependencies [4d0d586]
    - ts-fortress@12.4.0

## 4.0.4

### Patch Changes

- d299586: Update dependencies

## 4.0.3

### Patch Changes

- 2a22af0: Update dependencies

## 4.0.2

### Patch Changes

- 6e76d33: Update dependencies

## 4.0.1

### Patch Changes

- be1da31: Update dependencies

## 4.0.0

### Major Changes

- e926094: `backup` writes the settings files themselves. The `bk/` mirror directories are
  gone, and so is every read of them.

    There used to be two copies of each resource: the declaration
    (`repo-settings/<target>/…json`) and a mirror of GitHub under `bk/`. The mirror
    was meant as a pre-apply safety copy, but nothing ever checked the two against
    each other, and running `apply` after a while produced a diff in `bk/` that
    carried no information. What the mirror was for is now done continuously by the
    drift check, which compares GitHub against the files that are actually
    declared.

    Breaking changes for anyone calling this as a library:

    - `backupRulesets`, `backupEnvironments`, `backupActionsSettings`,
      `backupPagesSettings`, `backupRepositorySettings`,
      `backupVulnerabilityAlerts` and `backupVariables` write
      `repo-settings/<target>/…json` instead of `repo-settings/<target>/bk/…json`.
      **`backup` now overwrites the declaration**, which is the point of it — it is
      how you pull the current state in — but it is no longer a read-only-ish
      operation on a throwaway directory.
    - `readRulesetBackupFiles` and `readEnvironmentBackupFiles` are removed. There
      is nothing to read.
    - `apply` no longer takes a snapshot before it sends anything. It could not:
      that snapshot now writes the declaration, so taking it would overwrite the
      very file `apply` is about to read.

    Every backup deletes the `*.json` directly under its own directory before it
    writes, so what is there afterwards is exactly what GitHub returned. A
    resource that was not fetched shows up as a deletion in `git status` instead
    of hiding behind its stale file, and so does a declaration with nothing live
    behind it. Only `*.json` directly under the directory goes, so a `README.md`
    sitting beside the declarations survives and nothing in a subdirectory is
    touched. `backupRulesets` fetches every ruleset before it deletes anything, so
    a failure part way through cannot leave the declarations deleted with nothing
    written in their place.

    `applyRulesets` decides create-versus-update from the live rulesets rather than
    from the old mirror, which is also more correct: the mirror was a copy taken
    moments earlier, so a ruleset deleted in between would have been treated as
    updatable.

### Minor Changes

- cb5b072: `backup` and `apply` now reject an environment or ruleset name that cannot be
  used as a single file name, instead of joining it onto the output directory.
  A name carrying `/`, `\` or a `\0`, and the names `''`, `.` and `..`, are
  refused with an error naming the name and the directory; every other name is
  written exactly where it was before.

    Such a name used to fail partway through, with only the missing directory to
    go on, or — where the directory did exist — resolve outside the one it was
    given and be written there. `repo-settings/` holds the declarations the drift
    check compares GitHub against, so a name able to escape its own directory
    could overwrite another target's declaration. Names without a separator, which
    is every name these settings use, are unaffected.

- 3f0112c: Repository variables are declared in `repo-settings/variables/settings.json`
  instead of being written into the source of `applyVariables`, and `backup`
  covers them like every other target.

    The declaration is a record of name to value. `apply` validates it, refuses
    every name GitHub would refuse before it sends the first one — alphanumerics
    and `_`, no leading digit, no `GITHUB_` prefix — and then creates or updates
    each declared variable. `backup` writes what is actually there, sorted by name
    and without the timestamps, so the file changes only when a value does.

    Two properties are deliberate and match the other targets. A variable that is
    not declared is **not deleted**: what someone added in the web UI shows up in
    the declaration the next time `backup` runs, which is how it gets noticed,
    rather than disappearing on the next apply. And `apply` does not write the
    live values back into the declaration, because the live set can be larger
    than the declared one and writing it back would quietly adopt the
    difference.

    Nothing secret belongs in this file — a repository variable is readable
    through the API and in workflow logs. It is for values that are merely
    configuration, such as the client id of a GitHub App whose private key is a
    secret.

## 3.2.0

### Minor Changes

- bcd93f5: Manage Settings > Environments.

    A new `environments` target covers `repo-settings/environments/*.json`, one file per environment, alongside the existing `repository` / `rulesets` / `actions` / `pages` ones. `applyEnvironments` and `backupEnvironments` are exported, and `apply`/`backup` with no target now include them.

    Each file is the whole of one environment: the wait timer, the self-review setting, the required reviewers, the deployment branch policy selection, and — folded in from the separate endpoint GitHub keeps them on — the branch and tag patterns that selection refers to. Splitting those two apart would leave a file that reads as a restriction while restricting nothing, so `apply` rejects patterns written under a selection that does not use them, and rejects `protected_branches` and `custom_branch_policies` set together.

    Patterns are reconciled rather than replaced: one whose name and type already match is left alone, because deleting and re-creating it changes its id and leaves a window in which the ref it names cannot deploy.

    Reading an environment back means reading GitHub's `protection_rules`, whose elements are typed as a bare `string` discriminant upstream and so cannot be narrowed. They are parsed with `ts-fortress` instead of cast, which fails loudly if the shape moves.

- bcd93f5: Manage Dependabot alerts.

    A new `vulnerability-alerts` target covers `repo-settings/vulnerability-alerts/settings.json`, a single `enabled` flag read from and written to `GET|PUT|DELETE /repos/{owner}/{repo}/vulnerability-alerts`.

    It is a file of its own rather than a key in `repository-settings/settings.json` because it is a different API: no JSON body, and the current value arrives as a status code — 204 for enabled, 404 for disabled. `getVulnerabilityAlerts` turns the 404 into `enabled: false` and rethrows anything else, so "disabled" and "could not be read" stay distinct.

    `applyVulnerabilityAlerts` does nothing when the file is absent, as `applyPagesSettings` does, so a repository that has not declared the setting does not have it turned off by omission.

    Not to be confused with `dependabot_security_updates` in `repository-settings/settings.json`: that one decides whether Dependabot opens pull requests to fix vulnerable dependencies. This one decides only whether the vulnerabilities are reported.

## 3.1.0

### Minor Changes

- 91288ce: Manage Settings > Actions > General > Workflow permissions.

    `ActionsSettings` gains `default_workflow_permissions` (`read` | `write`) and `can_approve_pull_request_reviews`, read from and written to `GET|PUT /repos/{owner}/{repo}/actions/permissions/workflow`.

    That setting decides what a job's `GITHUB_TOKEN` can do when the job declares no `permissions` of its own, so leaving it outside the managed set left the most consequential Actions setting as the one nobody could see drift in: a repository can read as fully declared while every undeclared job holds a write-capable token.

### Patch Changes

- Updated dependencies [6e23aed]
    - ts-data-forge@14.7.1
    - ts-repo-utils@10.6.2
    - ts-fortress@12.1.3

## 3.0.2

### Patch Changes

- 30de8fa: Build with the native TypeScript compiler and drop Rollup. Each module in `dist/` is emitted by `tsc` as written, then the type tests, the in-source tests, the identity casts and the comments are removed from it. The declarations are unchanged, every module exports the same names as before, and the JavaScript is smaller: 1437 KB across these packages before, 1041 KB after.

    Two things change in the published JavaScript. `export` declarations appear inline rather than in a trailing `export { ... }` list, and the line structure is the source's rather than a bundler's, so a stack trace or a source map lands where the code was written.

    `github-settings-as-code` was already compiled by `tsc`; what it gains here is the removal pass, so its `dist/` no longer carries `expectType(...)` calls.

- Updated dependencies [30de8fa]
- Updated dependencies [8c955e1]
- Updated dependencies [30de8fa]
    - octokit-safe-types@1.2.28
    - ts-data-forge@14.6.3
    - ts-fortress@12.1.1
    - ts-repo-utils@10.6.0

## 3.0.1

### Patch Changes

- d004c25: Update dependencies
- Updated dependencies [d004c25]
    - octokit-safe-types@1.2.27

## 3.0.0

### Major Changes

- 69274da: BREAKING CHANGE: 設定ファイルの読み込み元を `github/` から `repo-settings/` に変更した。

    `github/` は `.github/` の別名に見えるため、workflow もそこにあるという誤解を招いていた。
    移行は `git mv github repo-settings` のみ。ファイルの中身は変わらない。

## 2.1.2

### Patch Changes

- 141ff02: `repo-settings --help` exits 0. It printed the help and then exited 1, because
  the exit code was chosen by whether a command was given rather than by whether
  help was asked for. Running it with no arguments at all still exits 1, which is
  the usage error it was meant to report.

## 2.1.1

### Patch Changes

- 3d6bca7: Declare `ts-repo-utils` as a dependency. Fourteen shipped modules import it,
  but it was only a devDependency, so `repo-settings` crashed as soon as it did
  any work:

    ```text
    Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'ts-repo-utils'
      imported from .../github-settings-as-code/dist/github/resolve-target-repo.mjs
    ```

    `--help` printed fine, which is why this went unnoticed.

- Updated dependencies [3d6bca7]
- Updated dependencies [3d6bca7]
- Updated dependencies [5e2a339]
    - ts-data-forge@14.2.1
    - ts-fortress@12.0.1
    - ts-type-forge@9.2.1
    - ts-repo-utils@10.2.0

### Bug Fixes

- make CI pass after the pnpm update ([#173](https://github.com/noshiro-pf/github-settings-as-code/issues/173)) ([ea4b287](https://github.com/noshiro-pf/github-settings-as-code/commit/ea4b28730598381e35531fa5c3485422ec8d3a99))

### Features

- stop managing the retired release-bot client-id variables ([#172](https://github.com/noshiro-pf/github-settings-as-code/issues/172)) ([400d7f2](https://github.com/noshiro-pf/github-settings-as-code/commit/400d7f2a0e9f79dc3e129a7f0507df4c4aeb162f))

## [2.0.1](https://github.com/noshiro-pf/github-settings-as-code/compare/v2.0.0...v2.0.1) (2026-08-03)

### Bug Fixes

- add REPO_AUTOMATION_BOT_CLIENT_ID to variables ([#169](https://github.com/noshiro-pf/github-settings-as-code/issues/169)) ([05ddd51](https://github.com/noshiro-pf/github-settings-as-code/commit/05ddd51d3fc220a9484365e5ba8707eb3cc65a69))

# [2.0.0](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.10...v2.0.0) (2026-08-03)

- feat!: rework the CLI and manage Actions / Pages settings as code ([#167](https://github.com/noshiro-pf/github-settings-as-code/issues/167)) ([e6aa0ed](https://github.com/noshiro-pf/github-settings-as-code/commit/e6aa0ed11b42f7b21692e108290236352c49dd12)), closes [#apply-all](https://github.com/noshiro-pf/github-settings-as-code/issues/apply-all) [#backup-all](https://github.com/noshiro-pf/github-settings-as-code/issues/backup-all)

### Bug Fixes

- remove DEPENDABOT_AUTO_MERGE_BOT_CLIENT_ID from variables ([#168](https://github.com/noshiro-pf/github-settings-as-code/issues/168)) ([9ec1bdc](https://github.com/noshiro-pf/github-settings-as-code/commit/9ec1bdc6b61968bd0aa9159a3633231df30acca0))

### BREAKING CHANGES

- bin を 11 個から `repo-settings` 1 個に統合した。

## [1.2.10](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.9...v1.2.10) (2026-07-27)

### Bug Fixes

- remove trailing space from CODEOWNERS filename ([#159](https://github.com/noshiro-pf/github-settings-as-code/issues/159)) ([ed4b163](https://github.com/noshiro-pf/github-settings-as-code/commit/ed4b163d96b010eaa6c11da68348656a1d727cdb))

## [1.2.9](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.8...v1.2.9) (2026-05-13)

### Bug Fixes

- fix dependencies ([#136](https://github.com/noshiro-pf/github-settings-as-code/issues/136)) ([4e39f6e](https://github.com/noshiro-pf/github-settings-as-code/commit/4e39f6e7bcbbc6c05429b86cd53fcd7621adc3d0))

## [1.2.8](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.7...v1.2.8) (2026-05-10)

### Bug Fixes

- update dependencies and import ts-type-forge explicitly ([#134](https://github.com/noshiro-pf/github-settings-as-code/issues/134)) ([c7c5c0b](https://github.com/noshiro-pf/github-settings-as-code/commit/c7c5c0b13de094cf99e196ec884b94d524fcbe00))

## [1.2.7](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.6...v1.2.7) (2026-04-30)

### Bug Fixes

- remove src/globals.d.mts and update dependencies ([#132](https://github.com/noshiro-pf/github-settings-as-code/issues/132)) ([ef2f6ef](https://github.com/noshiro-pf/github-settings-as-code/commit/ef2f6ef9d05d1535c5e335d094ccf60f96dac0eb))

## [1.2.6](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.5...v1.2.6) (2026-04-23)

### Bug Fixes

- update deps ([#122](https://github.com/noshiro-pf/github-settings-as-code/issues/122)) ([64e8966](https://github.com/noshiro-pf/github-settings-as-code/commit/64e8966c0a634cde558eff80872272045bb91c28))

## [1.2.5](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.4...v1.2.5) (2026-04-23)

### Bug Fixes

- bump dotenv from 17.3.1 to 17.4.2 ([#117](https://github.com/noshiro-pf/github-settings-as-code/issues/117)) ([0bfc563](https://github.com/noshiro-pf/github-settings-as-code/commit/0bfc5633bc4ce5965de351a3e4713677359d7f87))

## [1.2.4](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.3...v1.2.4) (2026-04-23)

### Bug Fixes

- bump octokit-safe-types from 1.2.13 to 1.2.14 ([#116](https://github.com/noshiro-pf/github-settings-as-code/issues/116)) ([0afba3f](https://github.com/noshiro-pf/github-settings-as-code/commit/0afba3fb2b69eab711558c18b0b3209dd3956ccc))

## [1.2.3](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.2...v1.2.3) (2026-04-13)

### Bug Fixes

- bump ts-data-forge from 6.8.0 to 6.9.0 ([#111](https://github.com/noshiro-pf/github-settings-as-code/issues/111)) ([d19c58c](https://github.com/noshiro-pf/github-settings-as-code/commit/d19c58c3d337a01aa7c99d38b6a5cd166609959d))

## [1.2.2](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.1...v1.2.2) (2026-03-27)

### Bug Fixes

- fix ts-fortress version ([#101](https://github.com/noshiro-pf/github-settings-as-code/issues/101)) ([b458a77](https://github.com/noshiro-pf/github-settings-as-code/commit/b458a77dcc526734004a55649d232de9339a6141))

## [1.2.1](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.2.0...v1.2.1) (2026-03-16)

### Bug Fixes

- bump ts-fortress from 6.4.0 to 6.4.1 ([#90](https://github.com/noshiro-pf/github-settings-as-code/issues/90)) ([dda28e1](https://github.com/noshiro-pf/github-settings-as-code/commit/dda28e1f5112d684a7bfd2e76bdbb980a7331041))

# [1.2.0](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.9...v1.2.0) (2026-03-02)

### Features

- support REPO_NAME env value ([#79](https://github.com/noshiro-pf/github-settings-as-code/issues/79)) ([fa22b34](https://github.com/noshiro-pf/github-settings-as-code/commit/fa22b34012e239e2b0a58eb8abfa15ba84cf3a1a))

## [1.1.9](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.8...v1.1.9) (2026-02-23)

### Bug Fixes

- bump dotenv from 17.2.3 to 17.3.1 ([#74](https://github.com/noshiro-pf/github-settings-as-code/issues/74)) ([a0961e8](https://github.com/noshiro-pf/github-settings-as-code/commit/a0961e809b58a20fda19b9d3b384f917ddc5f1c7))

## [1.1.8](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.7...v1.1.8) (2026-02-23)

### Bug Fixes

- bump octokit-safe-types from 1.2.8 to 1.2.10 ([#73](https://github.com/noshiro-pf/github-settings-as-code/issues/73)) ([01c0dcc](https://github.com/noshiro-pf/github-settings-as-code/commit/01c0dcc7ddff93e94daf09d39663b0b528d086d1))

## [1.1.7](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.6...v1.1.7) (2026-02-23)

### Bug Fixes

- bump ts-fortress from 6.2.5 to 6.4.0 ([#70](https://github.com/noshiro-pf/github-settings-as-code/issues/70)) ([708339c](https://github.com/noshiro-pf/github-settings-as-code/commit/708339c535539f4caf38e764da5031627fafa536))

## [1.1.6](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.5...v1.1.6) (2026-02-16)

### Bug Fixes

- bump ts-data-forge from 6.3.0 to 6.4.0 ([#68](https://github.com/noshiro-pf/github-settings-as-code/issues/68)) ([17c67d1](https://github.com/noshiro-pf/github-settings-as-code/commit/17c67d1c904e01fd4975c7fc9552937e5cbc3bd1))

## [1.1.5](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.4...v1.1.5) (2026-02-16)

### Bug Fixes

- bump ts-fortress from 6.2.4 to 6.2.5 ([#69](https://github.com/noshiro-pf/github-settings-as-code/issues/69)) ([897274f](https://github.com/noshiro-pf/github-settings-as-code/commit/897274ffd8bad85c60eff8b6c2f5ebfb4a7d944e))

## [1.1.4](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.3...v1.1.4) (2026-02-10)

### Bug Fixes

- bump octokit-safe-types from 1.2.7 to 1.2.8 ([#60](https://github.com/noshiro-pf/github-settings-as-code/issues/60)) ([8082b81](https://github.com/noshiro-pf/github-settings-as-code/commit/8082b81432756a9a07c4776e2331eb8150ea374b))

## [1.1.3](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.2...v1.1.3) (2026-02-10)

### Bug Fixes

- bump ts-fortress from 6.2.3 to 6.2.4 ([#58](https://github.com/noshiro-pf/github-settings-as-code/issues/58)) ([a9c11ca](https://github.com/noshiro-pf/github-settings-as-code/commit/a9c11ca3cecc1af6780c3f6e815dd1ff2a0b3d60))

## [1.1.2](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.1...v1.1.2) (2026-02-03)

### Bug Fixes

- bump ts-fortress from 6.2.2 to 6.2.3 ([#56](https://github.com/noshiro-pf/github-settings-as-code/issues/56)) ([d4bb318](https://github.com/noshiro-pf/github-settings-as-code/commit/d4bb318254195ff6704d00f957dbb0e8d02b2b24))

## [1.1.1](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.1.0...v1.1.1) (2026-02-03)

### Bug Fixes

- bump octokit-safe-types from 1.2.5 to 1.2.7 ([#54](https://github.com/noshiro-pf/github-settings-as-code/issues/54)) ([226bd84](https://github.com/noshiro-pf/github-settings-as-code/commit/226bd847c312435e8244656f19e5cd0f39463be1))

# [1.1.0](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.12...v1.1.0) (2026-01-24)

### Features

- add a variable ([99575b6](https://github.com/noshiro-pf/github-settings-as-code/commit/99575b6719fd4c11bf3430e786c41ba4fe999bca))

## [1.0.12](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.11...v1.0.12) (2026-01-23)

### Bug Fixes

- Change node version requirements ([#42](https://github.com/noshiro-pf/github-settings-as-code/issues/42)) ([6084383](https://github.com/noshiro-pf/github-settings-as-code/commit/608438359f1d2c50b485338ccd4af66c53bea8c1))

## [1.0.11](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.10...v1.0.11) (2026-01-13)

### Bug Fixes

- bump ts-data-forge from 6.1.1 to 6.2.1 ([#37](https://github.com/noshiro-pf/github-settings-as-code/issues/37)) ([94d5fc7](https://github.com/noshiro-pf/github-settings-as-code/commit/94d5fc7fc7034f8801aec54a34d8db7e0a894859))

## [1.0.10](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.9...v1.0.10) (2026-01-13)

### Bug Fixes

- bump ts-fortress from 6.2.0 to 6.2.1 ([#36](https://github.com/noshiro-pf/github-settings-as-code/issues/36)) ([5edbaa1](https://github.com/noshiro-pf/github-settings-as-code/commit/5edbaa1083b6d9454bc4db8daa630c18c0c78b0e))

## [1.0.9](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.8...v1.0.9) (2026-01-13)

### Bug Fixes

- bump octokit-safe-types from 1.2.2 to 1.2.3 ([#35](https://github.com/noshiro-pf/github-settings-as-code/issues/35)) ([942bc04](https://github.com/noshiro-pf/github-settings-as-code/commit/942bc04f28578a4bf946164d9634b2ab39ff3d41))

## [1.0.8](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.7...v1.0.8) (2026-01-13)

### Bug Fixes

- bump ts-repo-utils from 7.9.5 to 8.0.2 ([#33](https://github.com/noshiro-pf/github-settings-as-code/issues/33)) ([1a48960](https://github.com/noshiro-pf/github-settings-as-code/commit/1a48960f2bb18e2711a4fa1847cac6f684b90d1e))

## [1.0.7](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.6...v1.0.7) (2025-12-31)

### Bug Fixes

- update dependencies ([267cf9c](https://github.com/noshiro-pf/github-settings-as-code/commit/267cf9c8ecaddc398763f6b424ab7d80571311f2))

## [1.0.6](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.5...v1.0.6) (2025-11-16)

### Bug Fixes

- use env value for OWNER ([654325e](https://github.com/noshiro-pf/github-settings-as-code/commit/654325e14d8bd4cb7592af1d04e14d43e18836ad))
- use env value for OWNER ([1d684e4](https://github.com/noshiro-pf/github-settings-as-code/commit/1d684e433a90d4d31e4f0a570e14ddef36649dff))

## [1.0.5](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.4...v1.0.5) (2025-11-16)

### Bug Fixes

- fix scripts ([86bab71](https://github.com/noshiro-pf/github-settings-as-code/commit/86bab7141f1c0180f6831bcc7dc3b7880af256bc))

## [1.0.4](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.3...v1.0.4) (2025-11-16)

### Bug Fixes

- fix dependencies ([0d4fa0f](https://github.com/noshiro-pf/github-settings-as-code/commit/0d4fa0f69c5485f29b92104da8c4c72ca5ce0c15))

## [1.0.3](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.2...v1.0.3) (2025-11-16)

### Bug Fixes

- fix release config ([18ebe7e](https://github.com/noshiro-pf/github-settings-as-code/commit/18ebe7ee1d1326935e58d533b210269965690bc2))

## [1.0.2](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.1...v1.0.2) (2025-11-15)

### Bug Fixes

- fix commands ([59d9ec2](https://github.com/noshiro-pf/github-settings-as-code/commit/59d9ec2df1609035fc015fc001c0ee6a2bba158d))

## [1.0.1](https://github.com/noshiro-pf/github-settings-as-code/compare/v1.0.0...v1.0.1) (2025-11-15)

### Bug Fixes

- fix scripts ([#9](https://github.com/noshiro-pf/github-settings-as-code/issues/9)) ([91f32e5](https://github.com/noshiro-pf/github-settings-as-code/commit/91f32e549ab33095b2c73bd92b149c72762ce6a2))

# 1.0.0 (2025-11-11)

### Bug Fixes

- fix configs ([#8](https://github.com/noshiro-pf/github-settings-as-code/issues/8)) ([9ef553d](https://github.com/noshiro-pf/github-settings-as-code/commit/9ef553d2d503b78abad3a41232692000358537a8))

### Features

- initialize ([#7](https://github.com/noshiro-pf/github-settings-as-code/issues/7)) ([74c2258](https://github.com/noshiro-pf/github-settings-as-code/commit/74c225800f290dd6cc46f3dc95acc14f553f53a6))
