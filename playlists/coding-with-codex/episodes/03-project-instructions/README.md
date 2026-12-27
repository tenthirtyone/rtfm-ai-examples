# Add Project Instructions

Some expectations repeat across almost every task: use this project's stack, preserve saved data, and report the checks actually run. We can put those in project instructions instead of rediscovering them each time. For this video, the instruction file is a saved teaching artifact under briefs. We're showing its content and checking an authored implementation against it, not claiming a separate agent automatically loaded that nested file.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/03-project-instructions
```

Run these in order:

### instructions

```sh
node demo.ts 03 instructions
```

The instructions are deliberately short. They name Node and TypeScript, built-in modules, local storage, scoped changes, and verification in an isolated directory. They also ask for a diff and forbid committing or publishing without a request. These are practical expectations for the workflow we've chosen. They don't attempt to describe every possible coding preference or substitute for the acceptance criteria of an individual task.

### check

```sh
node demo.ts 03 check
```

The captured command uses the persistence-fixed snapshot, adds an issue in a temporary directory, and reports success. The implementation uses TypeScript and built-in modules. This demonstrates alignment with the brief for this small change; it isn't a controlled experiment proving that an instruction file caused the behavior. The provenance note stays visible so the presentation doesn't imply an interactive Codex session that wasn't recorded.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `briefs/AGENTS.md`: Connect instructions to a change.
- `snapshots/02-persistence-fixed.ts`: Inspect the persistence operation.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
