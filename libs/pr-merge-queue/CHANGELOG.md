# pr-merge-queue

## 0.18.0

### Minor Changes

- 3ea2fbc: `pr-description` and `open-pr --body-file` refuse a description whose translated review section (`### レビュー`) does not state the original's total of rounds on its first line, so that the halves do not drift apart when an amend adds rounds, and one whose `**Deferred**` line carries a finding itself instead of listing it as an item under the line, where `review-findings-digest` reads its reason.
- cc769bb: Add `closingKeywordBefore`, `CLOSING_ISSUE_NUMBER` and `asciiLowerCase`: GitHub's closing keywords as one grammar. `pr-report` and `pr-description` now read closing keywords in the text a Markdown parser says a description shows, so neither reads one in Markdown code, a code span or an HTML comment (an HTML `<code>` element is read, on the side of reading), nor one across two table cells or two HTML block elements, nor one before an escaped `\#`; a number ends where an element begins (`#12**3**` names #12). A body holding more than the parser reads in time is read without it, paragraph by paragraph, by an approximation of what it shows. `pr-report` also reads a keyword before `owner/repo#N` naming this repository or an `http://` issue URL, and none before `#0`; `pr-description` no longer takes U+017F LATIN SMALL LETTER LONG S or U+212A KELVIN SIGN for a letter of a keyword, and refuses `Fixes#2` and `**Fixes:** #2` as `pr-report` reads them.

### Patch Changes

- a5a9d16: `rework-pr start`, refused making the pull request a draft, now says the draft is still to be made and how: the GitHub MCP tool `update_pull_request` with `draft: true`, or the pull request's page. `rework-pr done`, refused marking it ready, names the same ways with `draft: false` and says that running it again finishes it.
- Updated dependencies [cc769bb]
- Updated dependencies [7fccf39]
    - pr-report-core@0.11.0
    - ts-type-forge@9.2.8

## 0.17.0

### Minor Changes

- 88db9bb: Exports `descriptionProblems`, which says why a description may not be posted
  (what `pr-description check` refuses), with its `DescriptionKind`, and
  `readConfig`, which reads `.github/unblock-prs.json`, so that a repository's own
  checks can hold a pull request template to the shape `pr-description` accepts.
- 7375a4e: The published declarations no longer import `node:util`, so a consumer without `@types/node` can compile against them with `skipLibCheck` off, given the `DOM` lib (TypeScript's default) for the `AbortSignal` that `pause` names. `parseCommandArgs` types its options and values with the package's own `CommandOption`, `CommandOptions` and `CommandValues`, which follow `util.parseArgs`, with three differences: the values are read-only, a flag's `default` must have the flag's type, with none for a `multiple` flag, and only a `multiple` flag may be typed as either `'string'` or `'boolean'`.

### Patch Changes

- 5de4465: `pr-report` no longer tells a run that has a token to set one when the REST rate limit is spent, and its help and documentation count at least four requests per open pull request, so an anonymous report fits fewer than fifteen.
- Updated dependencies [b35e7e2]
- Updated dependencies [eb9be0c]
    - ts-repo-utils@11.0.2
    - ts-data-forge@15.1.1

## 0.16.0

### Minor Changes

- cd96461: `pr-report` says when the issues linked to an open pull request by hand could not be read, or were cut short at a hundred, instead of reporting the closing keywords alone as the whole list: the report names those pull requests at the bottom with what GraphQL answered, `--format json` carries them as `handLinks`, `startable-issues` adds the same notes after its list, and `run-issue-resolver` logs them on each look for an issue. A GraphQL refusal for its own rate limit no longer stops the report with advice to set a token. `Client.facts` now resolves to `{ pulls, handLinks }`.

### Patch Changes

- aa9100a: Add `isRepoNamed`, `isRepoApiUrl`, `isSameRepo` and `readIssueNumber`: whether a name or API URL GitHub gave back is a repository, compared without case as GitHub compares it, and the issue number a reference spells. `pr-report` no longer reports every pull request as from a fork when the repository is named in another case than GitHub's.
- Updated dependencies [aa9100a]
    - pr-report-core@0.10.0

## 0.15.0

### Minor Changes

- 31d1d1b: Add the `author-only` issue label (`AUTHOR_ONLY_LABEL`), for an issue only the repository's author can do. `run-issue-resolver` and `startable-issues` hold an issue carrying it back whatever its `priority:<tier>`, so that it keeps the tier it would have and no session is handed it.
- fd07677: Add `reviewOpeningAdditions`, the rounds a `## Review` opening adds after its total in the same sentence: `` `/code-review high`, 11 rounds, and 4 more on the restack. `` adds 4, and `; then 2 rounds on the amend` adds 2. A colon after the total divides it, so nothing after one adds, and a later sentence adds nothing. `reviewOpeningRounds` still reads the total alone.

### Patch Changes

- Updated dependencies [31d1d1b]
    - pr-report-core@0.9.0

## 0.14.0

### Minor Changes

- bc48f86: `unblock-prs` with `speculate` repairs the candidates behind the first layer while it waits for that layer's checks, rather than once each is first. A candidate whose commits stopped the stack by conflicting is rebased onto the default branch when it conflicts with it — resolved by `regenerate` when only generated files conflict, otherwise set aside `rebase-failed` for the skill at once — and waits as before when it conflicts only with the layers below or still carries a merged layer's commits. A red layer above the first whose failures are all fixers' diffs has those fixers run on its pull request's head and the result pushed, once per head and never on a head a fix pushed; `autoFix` takes the commit whose check runs it reads as a new last argument, and `restackBehind` an `only` set.

### Patch Changes

- Updated dependencies [eb39008]
- Updated dependencies [39c95f1]
- Updated dependencies [1cc22f9]
    - ts-type-forge@9.2.7
    - ts-fortress@13.0.1
    - ts-repo-utils@11.0.1

## 0.13.0

### Minor Changes

- ff9ee47: `unblock-prs` now checks a queued pull request stacked on another one ahead of its turn, right above that one's queue layer, instead of only candidates on `main`: with `main <- A <- B` both `merge-queued`, B's layer is built from A's head on top of A's, checked, and released only once A has merged, when its verdict is already there. A layer whose pull request's head moved to a commit with the layer's tree, as releasing A does to B, is kept. `pr-report-core` exports `withStackedAbove` and `stackedLayerParent`, which the Pull Requests Manager's queue reads the same way.

### Patch Changes

- 25cd897: `pr-description` (and so `open-pr --body-file` and `pr-description create`) refuses a `Merge-After:` or `Start-After:` line that names no `#N`, such as `Start-After: 3877` or one naming only a URL or `owner/repo#N`, and a line meant as a declaration that the readers do not take as one: its key behind a list marker or emphasis (`**Start-After:** #5`, `- Start-After: #5`), or emphasis between the key and its colon. Each was a description that meant an order and declared none. The trailers after the `---` rule are checked too, and so is a description in a repository with no `translation.heading`, where `pr-description check` now checks this rule alone instead of stopping. A quote, inline code, a heading, link text, strikethrough, a full-width colon and a flag such as `--merge-after` are left alone.
- fff06e0: Export the types `configOf` and `planAutoFix` name: `UnblockPrsConfig` and `UnblockPrsConfigFile` (unblock-prs's configuration, and the shape of its `.github/unblock-prs.json`), `AutoFixPlan`, `GeneratedBranch`, `RegenerateConfig` and `SpeculateConfig`.
- 7cf44aa: Read every page of open pull requests in `pr-report`'s queue read, so that the commands built on it (`pr-report`, `report-unowned-prs`, `claim-pr`, `push-fixed-pr`, `rework-pr`, `run-unblock-prs-skill`, `run-issue-resolver` and `startable-issues`) no longer refuse to run once 100 or more pull requests are open. Without a token, a report that reads checks still has 60 requests an hour, roughly three per pull request.

    `unblock-prs` now reads every open pull request in its survey, where it read the newest 100 and left the rest out silently: past 100 open, the oldest queued pull requests were never picked, and the queue read each one left out as merged, so a pull request naming it in `Merge-After` could merge first and its `blocks-release` no longer held the release. `start-issue` and `open-pr` read every page of the open pull requests when they look for the ones that close an issue, and `claim-pr`, `pr-report` and `open-pr` read every page of a pull request's comments and of an issue's `blocked_by` dependencies.

- 240b963: `startable-issues`, `run-issue-resolver`'s survey of the issues, `claim-pr`, `push-fixed-pr`, `report-unowned-prs` and `run-unblock-prs-skill` no longer read every open pull request's comparison, check runs, workflow runs and commit statuses, about four requests each, or the contexts the default branch requires, which none of them used: with fifty open pull requests that was over two minutes before any of them said anything. `readQueueState` now leaves them out unless called with `checks: true`. Without it, its queue requires no context and its entries' check verdicts and comparisons mean nothing, while the owners it returns are the same either way. `pr-report` reads them as before.
- 37ad35d: `pr-report` no longer loses the issues a stacked pull request closes when it runs with a token. GitHub's `closingIssuesReferences` lists a closing keyword only for a pull request into the default branch, and the report took its empty list as the answer; it now joins that list with the keywords GitHub marked in the rendered body, for every open pull request. `startable-issues` and `run-issue-resolver`, which decide from the report, therefore stop offering an issue that only a stacked pull request closes. Where the report reads a body's text (the merged list, and an answer without the rendering), a closing keyword followed by this repository's issue URL now counts whatever the case of the owner and repository names in it.
- 9b52ae3: Requires the `ts-fortress` release in which the package's own declarations type-check. They declare codecs with inferred types, which `ts-fortress` rejected with TS2344 for a consumer compiling with `skipLibCheck: false`; nothing in the package's `dist/` changes.
- 53b3638: The `unblock-prs` skill describes checking ahead on queue layers: a pull request set aside because its layer failed is fixed from the set-aside comment, which links the layer's run, since its own checks are the skipped ones of `skip-ci` and the report's `checks.failed` is empty.
- Updated dependencies [2f758a4]
- Updated dependencies [ae57625]
- Updated dependencies [e9340d0]
- Updated dependencies [a6d03ea]
- Updated dependencies [a6d03ea]
- Updated dependencies [e7b459f]
- Updated dependencies [ff9ee47]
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
    - pr-report-core@0.8.0

## 0.12.0

### Minor Changes

- b4d6614: `pr-description` and `open-pr --body-file` can ask a pull request's description to open with a given `##` section, set by `pullRequestDescription.openingHeading` in `.github/unblock-prs.json`. The `pr-description` README now says what a description should contain and in what order. A translation now repeats the original's code blocks, unchanged and in order, rather than referring to them, so that it reads on its own.
- 44dc243: `unblock-prs` now judges the runs on its queue layers and decides what to do with its stack through `pr-report-core`'s `layerRunsVerdict`, `layerRunsRequest` and `decideSpeculation`, which the Pull Requests Manager reads too, so it needs the `pr-report-core` release that adds them. What the worker does is unchanged.

### Patch Changes

- Updated dependencies [44dc243]
- Updated dependencies [b4d6614]
    - pr-report-core@0.7.0

## 0.11.0

### Minor Changes

- ee61504: `pr-report-core` exports `pushersMatter` and `pushersOfActivityPage`, which `unblock-prs` decides by, so that the Pull Requests Manager reads who pushed to a branch where that can change where a pull request stands with the code owners. `pr-merge-queue` keeps exporting `pushersOfPage` as before, and its `pushersMatter` now comes from `pr-report-core`.
- c2ef470: `pr-report-core` exports what decides which queue layers stay ahead of the queue's own order (`stackedAhead`, `isStackable`, the `Queue-Layer:` trailer and the `queue/pr-` prefix), so that the Pull Requests Manager draws the queue in the order `unblock-prs` releases it. `pr-merge-queue` now decides its release order by them, and keeps exporting its own names for them (`LAYER_BRANCH_PREFIX`, `numberOfLayerBranch`, `layerTrailer`, `layerOfMessage`, `isStackable`) as before.

### Patch Changes

- d246a03: A check cancelled by a newer run of its workflow no longer fails a pull request while that run waits on its concurrency group with no jobs: `unblock-prs` reads the head's runs of a red's workflow and counts one not finished as running, and `statesFromCheckRuns`, `reportedContexts` and `anyRunInProgress` take the commit's workflow runs, which `pr-report` passes, so that a newer round with no check run yet holds the red back as pending.
- Updated dependencies [d246a03]
- Updated dependencies [ee61504]
- Updated dependencies [c2ef470]
    - pr-report-core@0.6.0

## 0.10.2

### Patch Changes

- c6119d4: Under a required check that enforces `CODEOWNERS`, `unblock-prs` sets an owner's pull request that someone else pushed to, whose only owner is its author, aside `awaiting-bypass` once its other required checks are green, asking for the bypass merge as it does under the ruleset's code-owner review, instead of `checks-failed`. It holds it while those checks still run.
- Updated dependencies [7174d10]
    - ts-fortress@12.4.7
    - ts-type-forge@9.2.5

## 0.10.1

### Patch Changes

- 0b58be0: `unblock-prs` reads the order it releases in wherever it reads an order: the survey log's "next" and its list, which marks a pull request kept ahead by its stacked layer, `--dry-run`'s "Would …", and the settling of a double release just after one (`firstInReleaseOrder` takes that order first). The layer branches are read once a survey.
- 79c628d: Checking ahead reads a red layer's failed jobs as `autoFix` reads them before releasing its pull request for its own run to fix: a job whose run carries the `autoFix.notFixableAnnotation` annotation is not a fixer's, so that pull request is set aside at once instead of being released, run again and declined.

## 0.10.0

### Minor Changes

- 9e92857: Support a `CODEOWNERS` file enforced by a required check instead of the ruleset's `require_code_owner_review`. `codeOwnersEnforcedBy` reads the `# enforced-by: <context>` line, `codeOwnerGate` says which of the two enforces the file, and `codeOwnerReview`'s `authorApproves` and `ReviewRules.codeOwnerGate` count the author as approving the paths they own there. `unblock-prs` holds someone else's pull request until an owner approves it, re-runs the failed check after the approval, and its auto-fix no longer pushes a fix that changes a path `CODEOWNERS` owns.
- a972aed: `unblock-prs` declines an auto-fix at planning, naming the job, when the failed job's check run carries the annotation `autoFix.notFixableAnnotation` names: a job says so when its command failed rather than only leaving a diff. Without the setting, every failed context matching a fixer is tried as before.
- 33653c5: `pr-description` and `open-pr --body-file` refuse a `## Review` section whose items under a `**Deferred**` line do not each open with why the finding is out of scope: `(predates)`, `(another change)` or `(too large)`. `deferralReasonOf` and `DEFERRAL_REASONS` read and list those tags. `pr-description` problems are now headed "the description cannot be posted as it is", since not all of them are about the layout.
- 4b31e56: `pr-merge-queue` exports `ConfigFileSchema`, `configOf`, `failedContexts`, `firstFixerOf` and `planAutoFix`, so that a repository's guard can ask `unblock-prs` what a pattern in its configuration takes rather than restate the rules.
- beff847: `unblock-prs` keeps a `rebase-failed` set-aside across a move of the default branch while the branch still conflicts, updating only the base its comment records, so that the owner stays `skill` and `claim-pr` succeeds. It clears the set-aside only once the conflict is gone. `pr-report-core` gains `moveSetAsideBase`.
- 8c7e3ea: `rework-pr` refuses a pull request someone has claimed or that `unblock-prs` set aside for a skill to fix. `done` carries along the pull requests stacked on the branch and refuses untracked files that are not ignored. `start` now fails on a draft error other than a refusal. A refused push hints at a fetch only when the lease refused it.
- 1adc954: `rework-pr done` takes one of `--requeue` or `--review`, and refuses neither. `--requeue`, for work that changes nothing the description says, puts `merge-queued` back on last, but only where `rework-pr start` took it off and nobody has put it on or taken it off since: `start` now writes down GitHub's event of taking the label off under the clone's common git directory, and `done` requeues only while that event is still the label's last. `--review`, for work that does, leaves it off for the author as `done` did before. `applyRework` takes the parsed `ReworkArgs` and resolves to the pull request's number and the steps that ran; `doneSteps` takes what `done` hands back and the `QueueRecord` `start` left; `ReworkIo` gains `queueRecord`; `isUntouchedSince`, `readOwnDequeueEvent`, `QueueEvent` and `QueueRecord` are new, and `takeLabelOff` is `removeLabel` saying whether this call took the label off or it was off already.
- ec419fa: `run-issue-resolver` keeps its sessions out of each other's themes, and out of a `/resolve-issues` run's: an issue below `priority:S` whose primary themes (its title's scope, with the package that scope lives in) are those of a started issue, whoever claimed it, or of an issue started beside it, waits until they are free, and the log says which. The theme reading moved from `startable-issues` to `run-issue-resolver`, which both read it from.
- 246626c: `unblock-prs` resolves the rebase of a `merge-queued` pull request that conflicts only in generated files instead of setting it aside (it runs the branch's install and generators, so a pull request labelled only `auto-rebase` is set aside as before). `.github/unblock-prs.json` declares them under `regenerate`: `before` (an install) and `generators`, each a `path` pattern and the `run` that writes it (`$1` to `$9` being the path's capture groups). The worker takes the base's side of each conflicted file, finishes the rebase, runs the generators, amends what they wrote onto the pull request's one commit and pushes; a generator that gives the base's version back, or a conflict that also takes in a hand-written file, is set aside as before, the comment naming which files could have been generated again; a failed install ends the cycle, as any failure the network may cause does. `--no-auto-fix` turns it off too. The rebase's worktree moves from the OS temp directory to the auto-fix's, where an install works.
- fe3c368: A set-aside comment `unblock-prs` rewrites as resolved keeps what it said (the conflicted files, the failed checks with their runs, the output) under a fold, rather than shrinking to one line. A `rebase-failed` one names the merged pull requests that changed the conflicted files on the base since the branch's own base: the other side of the conflict.
- 2153d8e: `unblock-prs` can check queued pull requests ahead of their turn. With `speculate` in `.github/unblock-prs.json`, it stacks up to `depth` of the leading candidates on the default branch, one commit each on a `queue/pr-<number>` branch, dispatches the listed workflows on each, judged against the default branch as a pull request is, and releases the first candidate once its layer is green, so that the gate reuses that verdict. A red first layer sets its pull request aside, unless only jobs a configured fixer settles failed, when it is released for the fixer to run; a red layer above the first waits until it is first, and the layers above a red one are dropped.

### Patch Changes

- 60ab844: `unblock-prs` reads which check runs carry the "command failed" annotation from the run GitHub answers for each name, through `pr-report-core`'s new `winningRuns`. `z:ci-job` prints that annotation as a notice, so that problem matchers spending a step's ten error annotations cannot drop it, and names the step that exited non-zero, a failed build included.
- 03f79b4: `pr-description` words a closing keyword found in a half so that it names both readings: as a pull request's description, where GitHub acts on it wherever it is, and as an issue's, where it is prose and stays. An issue draft checked without `--issue` is no longer sent toward rewording its prose, and a pull request draft is not sent toward `--issue`.
- 15bbead: `codeOwnersEnforcedBy` now reads only the file's head, the comments before its first rule, as the file and the check describe it: an `# enforced-by:` line after a rule no longer counts. `codeOwnerReviewOf` gives the code-owner half of `reviewHold` on its own, and `reviewHold` takes it precomputed. `namesEveryChangedPath` says whether GraphQL's changed files name every path (a rename or copy hides its old one), and `unblock-prs` and the Pull Requests Manager count a pull request with one as not fully read; `codeOwnerReview` still settles such a read where every rule's owners have approved. `unblock-prs` holds a red check that enforces `CODEOWNERS` when the review read cannot judge it instead of re-running it, reads failing pull requests' reviews only where `CODEOWNERS` names a required check, and names the `CODEOWNERS` a regeneration is judged by — the default branch's — apart from the branch it rebases onto.
- 85e4ba4: `codeOwnerReview` takes `pushers`, who pushed to the pull request's branch: under a check that enforces `CODEOWNERS`, the author stands for a path they own only where everyone who pushed owns it too. `pushersOf` reads them from the repository's activity on the branch, or answers `'unknown'` where the chain of pushes does not reach the head. `unblock-prs` reads who pushed to a pull request failing only that check, and sets aside one only a bypass can merge (`checks-failed`) rather than re-running the check.
- 05aa7ba: Hold back the red of an earlier attempt while "Re-run failed jobs" runs its workflow run again, read from REST's `run_started_at` and shared by `unblock-prs` and `pr-report` (`isOfEarlierAttempt`, `readWorkflowRound`, `readWorkflowRounds`), for at most 40 minutes after the attempt began.
- 34522df: `unblock-prs` ends a watch by what the review read at its end says: a hold a review clears is left to triage with no record or demotion, one only a bypass clears ends `awaiting-bypass`, and a read of another head ends `head-moved`, rather than all of them setting the pull request aside `not-merging`.
- 556b2d6: `unblock-prs` reads a head whose checks take more than one page until two reads list the same checks, and fails the read if they never do, so that a pending check skipped between two pages no longer makes a round look over.
- eeaeeda: `pr-report-core` exports `REVIEW_SECTION_HEADING`, `CLAUDE_SESSION_LINE` and `isDeclarationLine`, so that `pr-description` guards a body with the patterns its parsers read it by rather than copies of them.
- b7f93b0: `startable-issues --theme` no longer tells the caller to ask before taking a theme another session is on: its first line names the issues that session started, which are left to it, and the rest of the theme is listed to take without asking. The `resolve-issues` skill takes them so, instead of stopping on a question.
- a89659e: `unblock-prs`'s checking ahead keeps the layers it has stacked first, in the order they were stacked, and puts a pull request that becomes a candidate or gains `priority:high` after them, rather than drop and rebuild every layer above it; nothing the queue's order puts after the version pull request stays ahead of it. It releases the first of that order.
- a02c19b: `unblock-prs`'s checking ahead dispatches its layers without `diff-parent`, so that each run diffs against `main` as a pull request's does and leaves a whole verdict about its tree, true whatever becomes of the layers below. Cleaning up a layer no longer valid is then only about runners and branches: one whose pull request was set aside for its failure keeps its runs going and loses its branch once they finish; any other has its runs cancelled and loses its branch; no run is deleted. A first layer falls back once a run has waited 90 minutes for a runner, or a job has run 40 minutes from its own start, each measured on its own clock, so that waiting for runners is not taken for being stuck.
- Updated dependencies [60ab844]
- Updated dependencies [15bbead]
- Updated dependencies [9e92857]
- Updated dependencies [85e4ba4]
- Updated dependencies [beff847]
- Updated dependencies [931ba22]
- Updated dependencies [05aa7ba]
- Updated dependencies [eeaeeda]
    - pr-report-core@0.5.0
    - ts-data-forge@14.13.0
    - ts-fortress@12.4.6

## 0.9.0

### Minor Changes

- 3331fce: `startable-issues` orders the startable issues by theme — the scope a title starts with and the packages its body names by path, shown in braces on each line. With no theme named, every `priority:S` comes first, then the highest-tier issue left with the rest of its theme whatever their tier, then the next; an issue below `priority:S` whose theme another session has started on is left out and named at the end (`--by <claimant>` keeps the caller's own started issues from counting). `--theme <name>` lists that theme alone (`synstate` takes `synstate-dom` too), its own `priority:S` first. The `resolve-issues` skill takes a theme as its second argument (`/resolve-issues 20 synstate`) and passes its claimant to `startable-issues` and `start-issue`.

## 0.8.0

### Minor Changes

- 847daae: `pr-description check --issue` checks a file as an issue's description. In one, where GitHub acts on no closing keyword, `create`, `push` to an issue and `check --issue` read a closing keyword (`resolves #10`) in either half as prose; `push` asks GitHub whether the number is an issue or a pull request.

### Patch Changes

- Updated dependencies [6d6c016]
- Updated dependencies [7b52a2d]
- Updated dependencies [1394a6b]
    - ts-type-forge@9.2.4
    - ts-data-forge@14.12.1

## 0.7.0

### Minor Changes

- 63bc3ec: The `resolve-issues` skill stacks every pull request of a run serially, in the order it takes the issues, even where their paths are disjoint and nothing orders them, and no longer defers to the repository's own instructions on how several pull requests relate, so the whole stack can be queued as it stands and its layers merge without conflicting with each other.

### Patch Changes

- 12754c6: `unblock-prs` says what holds a pull request that went green and did not merge from its review as read at the watched head — the code owner it waits for, or the unresolved conversations — instead of GitHub's `reviewDecision`, which is `null` under a ruleset, so the set-aside status stops guessing when the review names the hold.

    `queueOwner` no longer says the worker cannot read what holds a `not-merging` pull request, since the set-aside now names it when the review does.

- Updated dependencies [39ac703]
- Updated dependencies [12754c6]
    - ts-data-forge@14.12.0
    - pr-report-core@0.4.1
    - ts-fortress@12.4.5

## 0.6.0

### Minor Changes

- 2101cd3: Add `rework-pr`, which takes the current branch's pull request out of the queue while more work goes into it (`start`: `skip-ci` on, `merge-queued` off, auto-merge disarmed, a draft) and gives it back for review once that work is pushed (`done`: push with `--force-with-lease`, mark it ready).

### Patch Changes

- f0f8dc0: `open-pr --merge-before N` refuses a cycle against the `Merge-After:` of the pull request's body as the run leaves it, not only against what the run declares: the body of a pull request open already, and the order carried from the `Start-After:` of the issues it closes, are now checked before `N`'s body is written. Such a run stops with nothing written into `N`, after `skip-ci` and `auto-rebase` are on.
- 54652b6: `pr-report` fails, naming each pull request and what failed, when the check runs or the commit statuses of a pull request cannot be read, as it does when the rate limit is spent. It used to read such a failure as nothing reported, so every required context of that pull request came out `missing` and its verdict `pending`, as if CI had not started.
- eee1ea8: `unblock-prs` now waits 60 seconds by default, instead of 30, between polls of the pull request it watches (`--poll-interval`) and between surveys while the list is changing (`--active-interval`), and slows to `--idle-interval` after 5 unchanged surveys instead of 10, so that still happens after about five minutes. This halves what the queue spends of the account's GraphQL budget, at the cost of noticing a merge about 15 seconds later on average. A watched pull request that is green and not merging is given up on after 2 polls (5 while GitHub reads `BLOCKED`) instead of 3 (8), which keeps those waits at least as long as they were. A released pull request whose reads keep failing now holds the queue for about five minutes, instead of two and a half, before it is set aside as `read-failed`.
- c9d5ffa: `unblock-prs` ends its cycle after a release failure GitHub may have caused — a refused push, a failed fetch, auto-merge that could not be armed, a label that could not be removed — instead of trying the next candidate. In an outage every candidate failed the same way, so the whole queue was set aside within one cycle, and nothing cleared the reasons once GitHub recovered. A failure that is the pull request's own (a real conflict, a stacked branch whose commits cannot be told, nothing left to merge) still moves on to the next candidate.
- 670c1d3: `unblock-prs` ranks the runs of one job in one workflow and event by check suite, then by check run id, as `pr-report` does, rather than by when they started, and waits on a red required check while its own workflow run, with a job in it re-run after the red, has not finished. A queued re-run of a failed job, or the new round's queued aggregate, is waited on instead of losing to the red it replaces, and a pending commit status no longer counts as the start of a round. `pr-report-core` exports `outranks`, the ranking `statesFromCheckRuns` uses, and its `CheckRunRank` type.
- 41c97fd: `unblock-prs` re-fires the check workflows once before it sets a released pull request aside as `checks-not-started`: after five minutes with a required context unreported and nothing running on the head, it puts `skip-ci` back on and takes it off, which every check workflow triggers on, and waits five minutes more. The set-aside clears only when `main` moves, so when that pull request was the only one the worker could release, the queue used to stay stalled until a person moved it.
- Updated dependencies [22cef42]
- Updated dependencies [36ffebb]
- Updated dependencies [23bfcbe]
- Updated dependencies [670c1d3]
    - ts-repo-utils@10.7.4
    - ts-data-forge@14.11.1
    - ts-type-forge@9.2.3
    - pr-report-core@0.4.0

## 0.5.0

### Minor Changes

- dd6abb2: `pr-report-core` adds `readBranchRequirements`, which reads what GitHub requires of a branch — every ruleset that applies to it and the contexts a classic branch protection rule requires — through a transport the reader hands over. `unblock-prs`, and `pr-report` wherever it reads GitHub's rules rather than the checkout's `repo-settings/rulesets/main.json`, now read the required contexts through it, so a context required only by a classic branch protection rule is waited for rather than missed, and they ask for a hundred rules rather than GitHub's default page of thirty.
- f020219: `pr-report` says of an issue labelled `pending` that `pending` is for pull requests and an issue is held with `priority:hold`.
- 5185cec: Place every issue in one priority tier. `pr-report-core` reads the `priority:S`, `priority:A`, `priority:B`, `priority:C`, `priority:D`, `priority:hold` and `priority:close` issue labels (`issuePriorityOfLabels`, `issueStartRank`). `pr-description create` needs `--priority <tier>` and refuses while an open issue has a close title, unless each is named with `--not-duplicate`; the new `pr-description similar` lists the open issues a new one may repeat. `run-issue-resolver` takes issues by tier and leaves `priority:hold` and `priority:close`, `pr-report` names an issue with no tier or several, and `report-unowned-prs` files its issues under `priority:A`.
- e73d0ad: `pr-description` and `open-pr --body-file` also refuse a description with a trailer (a `Start-After:` or `Claude-Session:` line, or a closing keyword) inside either half instead of after the `---` rule, with more than one `## Review` section in the original, or with one in the translation. `pr-description push` does not count moving a trailer out of a half as an edit to that half.
- c90e8c5: `pr-description` and `open-pr --body-file` refuse a `## Review` section whose
  first line does not state the level and the total of rounds in digits, in one of
  these forms:

    ```md
    `/code-review high`, 3 rounds.
    Review at `high`, 2 rounds.
    Self-review at `high`, 1 round.
    ```

    `reviewOpeningOf` picks a section's opening line and `reviewOpeningRounds` reads
    the total from it.

- 10932ac: `start-issue` now says who started an issue. It takes `--by <claimant>` (a session URL, or any word unique to the claimant), which is required, and writes it into a claim comment beside the `in-progress` label. An issue someone else claimed is refused with their name and the time they claimed it. `--plan` labels an issue `planned` under a claim that lapses after 24 hours. `--release` takes either label off, and `--force` now goes with it to release someone else's claim. Two sessions starting one issue at the same moment no longer both get it: the claim is read back, and only the oldest one holds. `run-issue-resolver` claims under a name of its own for each run.

    `pr-report-core` adds `issue-claim.mts` (`writeIssueClaimComment`, `parseIssueClaimComment`, `readIssueClaim`, `issueClaimApplies`, `PLANNED_CLAIM_LIFETIME_HOURS`) and exports `CLOCK_SKEW_MINUTES`.

- bb577f6: Add `startable-issues`, which lists the open issues nobody has started in the order `run-issue-resolver` would hand them on — the same survey, by priority tier (`priority:S` first, `priority:D` last, `priority:hold` and `priority:close` held), the lowest number first within each — and says which startable ones it passed over and why. It writes nothing; `--limit` lists the first few and `--author` names whose issues it lists.

    Add the `resolve-issues` skill to the Claude Code plugin: `/pr-merge-queue:resolve-issues N` goes down the issues `startable-issues` lists, passing over any that one pull request cannot finish, and takes the others one at a time until N pull requests are open: `start-issue` as it takes one, then its own pull request opened with `open-pr`.

### Patch Changes

- cd4efe4: `open-pr` refuses, before pushing, a run whose `--base` differs from the base of the pull request already open for the branch, instead of reporting it stacked while it still targets the old base, and one that names that pull request in its own `--merge-after` or `--merge-before`. Without `--base`, the open pull request's base is used, so a stacked one stays stacked. On a pull request opened earlier it writes the `Merge-After:` the run declares that the body does not name yet, says that `--title` and `--body-file` are not applied, and `--dry-run` and the final message say what is done for it.
- ab618eb: `unblock-prs` decides whether a pull request needs a ruleset bypass merge for the head its rebase reached, not the head triage read, so a stacked pull request that loses an owned path on the rebase is armed rather than set aside `awaiting-bypass`, and one that gains one is not armed by it.
- ba78a89: `unblock-prs` sets a released pull request aside as `checks-not-started` once its head has gone five minutes with required contexts unreported and nothing running on it — GitHub started no check workflow — and tries the next candidate, instead of holding the queue until `--watch-timeout`. `pr-report-core` adds `checks-not-started` to `SET_ASIDE_REASONS`, owned by a person and cleared when the base moves.
- 8fd6ccc: `unblock-prs` no longer stalls the whole queue behind a pull request whose last push GitHub dropped, leaving its head, `refs/pull/<n>/head` and merge state behind its branch. A branch found at another commit before the rebase was always read as someone else pushing, so the cycle surveyed again, picked the same pull request, and never reached the next. The same mismatch still there ten minutes later now sets it aside as the new `head-out-of-sync` reason, with both commits, and the next candidate is tried; while it stays aside, its `UNKNOWN` merge state no longer makes every survey re-list. `pr-report-core` adds `head-out-of-sync` to `SET_ASIDE_REASONS`, owned by a person and not cleared by the base moving.
- 4bca9a0: `unblock-prs` no longer re-lists the pull requests for a minute on every survey behind an armed pull request whose push GitHub dropped. When a survey finds an armed pull request `UNKNOWN`, it reads the branches' tips in one `git ls-remote --heads origin` and records one whose branch is not at the head GitHub shows. The next survey that finds the same mismatch does not wait on it; the first still does, since a push GitHub has yet to take in looks the same for a few seconds. A `merge-queued` one is set aside as `head-out-of-sync` once the mismatch has lasted `OUT_OF_SYNC_GRACE_MS`, before triage, wherever it stands in the queue. Before, only the candidate a cycle picked was checked, and only a set-aside this run held in memory stopped the wait.
- 327bfab: `unblock-prs` no longer sets a pull request aside as checks-failed because of a red check left over from the round before, when some job of the new round is still queued and another one has already started. A queued check has no start time. It used to get a placeholder that read as year 1, which made the round look as if it began before every red check. While every job is still queued the round has no start time to compare against, and a red is judged, as before, only by whether its workflow has a newer run.
- db4053a: `unblock-prs` reads a pull request's checks once per survey and once per watch poll, not twice. The required checks and the ones still running now come from the same answer, so a round that ends between two reads can no longer show as both unfinished and finished in a single verdict when the head's checks fit on one page of 100. The read also costs half the GraphQL requests it did.
- 04da26a: `unblock-prs` no longer holds the queue for good behind a released pull request whose checks (or, for the version pull request, whether it was rebuilt on the tip) cannot be read. Unread at the same head for five surveys in a row, it is set aside as the new `read-failed` reason, with what failed, and the queue moves on — unless the same kind of read fails for the tip of the base too, which is GitHub failing rather than the pull request, and holds the queue instead. The log says which read failed. `pr-report-core` adds `read-failed` to `SET_ASIDE_REASONS`, owned by a person.
- Updated dependencies [dd6abb2]
- Updated dependencies [bb49866]
- Updated dependencies [5185cec]
- Updated dependencies [10932ac]
- Updated dependencies [9c02332]
- Updated dependencies [a28d46b]
- Updated dependencies [ba78a89]
- Updated dependencies [8fd6ccc]
- Updated dependencies [04da26a]
    - pr-report-core@0.3.0
    - ts-repo-utils@10.7.3
    - ts-fortress@12.4.4

## 0.4.0

### Minor Changes

- 4967c5a: Add `pr-description`, which reads and writes a pull request or issue description written in two languages: `read` leaves the translation out, and `push` (after `pull`), `create` and `check` refuse halves that do not mirror each other — headings, `#N` references, what may appear once — or an edit to one half alone. The heading the translation follows is `translation.heading` in `.github/unblock-prs.json`; with it set, `open-pr --body-file` checks the body the same way before pushing.
- 00bc22a: Add `run-issue-resolver`, which starts the open issues nobody has started without a Claude Code session, on the Claude API: one `claude -p` session per issue, which decides whether the issue can be finished unattended and opens its pull request with `open-pr`. Up to `--concurrency` sessions (3 by default) run at once, each on an issue of its own and in a worktree the command makes for it from the latest `origin/main`. The command labels the issue with `start-issue` before the session and takes the label off again when the session ends with no pull request that closes it; such an issue is not handed to another session until someone changes it, across runs. It picks the issue with no model, from how `pr-report` says each open issue stands for being started, and only among the ones the token's account (or `--author`) wrote. It refuses any credential but `ANTHROPIC_API_KEY` and exits after `--max-sessions` sessions (10 by default). A required `--max-total-usd` is what the run may spend in all, and what each session may spend follows from it: until a session resolves its issue, sessions run one at a time, each capped at a quarter of the total; after, each is capped at three times what a resolved issue has cost on average, and a session starts only while what is left holds its cap besides those of the sessions running.

    `pr-report --issues-limit` now reads past the first page of open issues when the limit asks for more.

### Patch Changes

- 8c19164: `report-unowned-prs` now reads every page of the open issues and pull requests the token's account wrote before deciding whether a pull request nobody owns has been reported. It read only the newest 100, so once the account had more open, a report older than that was not seen and the same issue was filed again on every run. The new `restAllPages` helper reads a list endpoint page by page until a short page.
- 838f598: `run-issue-resolver`: a session that finds every part of its issue already on `main`, done by a pull request that never named the issue, now closes it as completed after a comment saying which pull request or commit did each part. It used to leave only the comment, and the issue stayed open with nothing left to hand on.
- Updated dependencies [e9420e9]
- Updated dependencies [2731308]
- Updated dependencies [aa74c78]
- Updated dependencies [a48864f]
- Updated dependencies [c4ce547]
- Updated dependencies [8859dc2]
- Updated dependencies [1f78470]
- Updated dependencies [d567a6a]
- Updated dependencies [27bc91d]
    - ts-data-forge@14.11.0
    - ts-repo-utils@10.7.2
    - pr-report-core@0.2.1
    - ts-fortress@12.4.3

## 0.3.0

### Minor Changes

- 2cd2d59: `unblock-prs` now ranks a queued pull request that only a ruleset bypass can merge with `priority:low` unless it is labelled `priority:high` (alone), both when picking and when two pull requests are released at once. Picked early, it went green only to be set aside `awaiting-bypass`, and the candidates behind it waited for nothing. `pr-report-core` adds `pickPriorityRank`, and `orderCandidates` takes a required `bypass` predicate; the Pull Requests Manager draws the queue in the same order.

### Patch Changes

- Updated dependencies [2cd2d59]
    - pr-report-core@0.2.0

## 0.2.0

### Minor Changes

- 9781418: Add `run-unblock-prs-skill`, which runs the `unblock-prs` skill beside the worker without a Claude Code session, on the Claude API. It reads the queue with no model, and starts `claude -p` on the skill only when a pull request is the skill's and unclaimed, one pull request per session. It refuses any credential but `ANTHROPIC_API_KEY`, and caps each session with a required `--max-budget-usd`.

## 0.1.0

### Minor Changes

- 6365077: Mark issues as started or planned. `pr-report-core` adds the `in-progress` and `planned` labels (`IN_PROGRESS_LABEL`, `PLANNED_LABEL`) and `progressOf`: a startable issue labelled `in-progress` now reads as `in-progress`, as one an open pull request closes does, and one labelled `planned` as the new `planned` start state. `withProgress` takes that `IssueProgress` instead of a boolean. `pr-merge-queue` adds `start-issue`, which labels an issue `in-progress` before work on it begins and refuses one already labelled so or closed by an open pull request, unless given `--force`.

### Patch Changes

- Updated dependencies [6365077]
    - pr-report-core@0.1.0

## 0.0.4

### Patch Changes

- d4c53a2: Read the branches a repository generates, such as a dependency update, from `generatedBranches` in `.github/unblock-prs.json` instead of a fixed `chore/pnpm-update`: `push-fixed-pr` refuses a hand-resolved conflict on one and names its `rebuild`. `pr-report-core` no longer exports `PNPM_UPDATE_BRANCH`. `pr-report` reads the checkout's `repo-settings/rulesets/main.json` only when it reports on the checkout's own repository.
- Updated dependencies [d4c53a2]
    - pr-report-core@0.0.6

## 0.0.3

### Patch Changes

- 80f016b: Identify requests to GitHub as `pr-merge-queue` rather than by the repository it was written in, and describe the commands' conventions as the queue's own rather than as one repository's.

## 0.0.2

### Patch Changes

- a273c0b: fix(unblock-prs): close the selection the checks query left open, which GitHub now rejects, and release nothing else while a released pull request's checks cannot be read

## 0.0.1

### Patch Changes

- 1a26cfe: Publish through npm trusted publishing for the first time. Nothing in the package changes.
- Updated dependencies [c5f2503]
    - ts-fortress@12.4.1
