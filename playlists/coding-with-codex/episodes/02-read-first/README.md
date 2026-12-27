# Make It Read Before It Writes

Before asking for another change, we need a shared understanding of the repository. The project now contains the final working CLI alongside the staged teaching snapshots. We'll inspect that layout and check a short walkthrough against the source. This isn't an assessment of how well an unseen agent guessed the architecture. It's a visible exercise in grounding an explanation in files we can actually open.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/02-read-first
```

Run these in order:

### files

```sh
node demo.ts 02 files
```

The inventory identifies the entry point, tracker implementation, and integration test file. The package uses Node's built-in test runner and has no third-party dependencies. Those are facts we can verify from the files, not conventions inferred from the repository name. Knowing this helps keep the next change small: we don't need to introduce a framework to add a local command.

### walkthrough

```sh
node demo.ts 02 walkthrough
```

The walkthrough explains responsibilities and names the files that support each claim. It also distinguishes the final CLI from the intentionally faulty teaching snapshots. That distinction prevents us from mistaking a preserved regression fixture for the current implementation. A useful repository explanation should make navigation easier and expose uncertainty, rather than silently filling gaps with what a typical project might do.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `cli/main.ts`: Follow the cli entry point.
- `cli/tracker.ts`: Follow the storage boundary.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
