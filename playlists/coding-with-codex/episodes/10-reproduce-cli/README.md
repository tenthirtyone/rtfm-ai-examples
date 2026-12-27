# Ship a Reproducible CLI

A project isn't ready to hand off just because it works in the directory where it was built. We'll verify the final CLI from a fresh local checkout with the proposed patch applied. No commit or publication is part of this demonstration. The goal is a reproducible candidate: source files, setup instructions, and checks that don't depend on a forgotten local installation or a preexisting data file.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/10-reproduce-cli
```

Run these in order:

### clean

```sh
node demo.ts 10 clean
```

The demonstration creates a local clone from the production repository's current revision and checks that its working tree is clean. It then checks and applies the proposed CLI patch. This distinction matters: the uncommitted new CLI is supplied by the saved patch, not magically present in the base revision. The patch is the artifact being evaluated, and the fresh checkout supplies the clean starting point.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `cli/README.md`: Document the actual setup.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
