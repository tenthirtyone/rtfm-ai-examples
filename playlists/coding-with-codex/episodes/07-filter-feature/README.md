# Add a Feature Without Breaking the Old One

The next feature is filtering the issue list by status. It's a small extension, but it gives us a useful regression question: does adding a filter preserve the existing unfiltered behavior and the saved data? We'll show the code change, run both forms of the command, and keep the persistence test from the previous episode. New behavior should add evidence, not replace the checks we already rely on.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/07-filter-feature
```

Run these in order:

### diff

```sh
node demo.ts 07 diff
```

The diff reads an optional status argument, rejects unsupported values, and filters the loaded records before formatting them. The write path doesn't change. That supports the intended scope, but we'll still verify it behaviorally. The unfiltered case includes all issues, while the filtered case compares each record's status with the requested value. The command help changes to reflect the supported argument.

### verify

```sh
node demo.ts 07 verify
```

This fixture contains one open issue and one closed issue. We seed those records explicitly; the project does not yet implement a close command. The first call lists both, and the second lists only the closed record. The comparison makes the new behavior visible without implying a feature we haven't built. Both calls use the same data file.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `cli/tracker.test.ts`: Test new behavior and preserve the old.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
