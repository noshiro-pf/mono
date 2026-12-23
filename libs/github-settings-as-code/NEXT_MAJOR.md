# Next major

## Undecided

- Drop the `use_squash_pr_title_as_default` setting.

    GitHub marks the field as closing down in favor of
    `squash_merge_commit_title: 'PR_TITLE'`, but its API still accepts it, so
    the package still reads and sends it. Dropping it breaks a settings file
    that declares it, which has to declare `squash_merge_commit_title` instead.
    What decides it: GitHub's API refusing the field, or a major release made
    for another reason.
