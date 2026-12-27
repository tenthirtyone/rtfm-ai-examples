# Read the Diff Before You Run It

A coding agent can produce more than the task asked for. Some additions may be useful eventually, but they still make the current change harder to review and verify. This episode uses an explicitly authored scope-review exercise: a proposal with the CLI change plus a server and web-interface placeholder. We aren't attributing those extra files to an unseen interactive run. We're practicing how to identify and narrow excess scope.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/05-scope-the-diff
```

Run these in order:

### wide

```sh
node demo.ts 05 wide
```

The diff summary shows three changed files. The tracker belongs to the request; the server and web placeholder don't. We can reach that conclusion before running the proposed code because the brief already defines a local terminal feature. A summary is a useful first pass for unexpected paths, but it isn't a substitute for reviewing the contents of the files that remain.

### narrow

```sh
node demo.ts 05 narrow
```

The narrowed diff contains only the tracker. That improves reviewability, but it doesn't mean the remaining code is correct. This snapshot still contains the persistence defect from the previous episode. Scope and correctness are separate checks. Removing unrelated files gets the patch aligned with the request; the acceptance test will tell us whether the requested behavior actually works.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `briefs/scope-review.md`: Check the review note.
- `snapshots/01-add-bug.ts`: Look inside the remaining change.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
