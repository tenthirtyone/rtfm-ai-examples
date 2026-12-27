# Work on Two Changes in Isolation

When two tasks share one working directory, their uncommitted changes can become difficult to separate. Git worktrees provide different working copies backed by the same repository history. We'll demonstrate that mechanism with two small README edits. The examples use temporary detached worktrees from a temporary local clone, so no task branch, commit, or published change is created in the production repository.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/08-isolated-worktrees
```

Run these in order:

### compare

```sh
node demo.ts 08 compare
```

The first worktree contains the help-wording task line. Its diff shows only that local addition. We can review it without seeing the setup edit from the other task. The fact that both working copies started from the same history doesn't mean their uncommitted filesystem contents are shared. That separation is the useful property this small example makes visible.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `demo.ts`: Create the isolated working copies.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
