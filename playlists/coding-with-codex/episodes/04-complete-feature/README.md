# Build One Complete Feature

A code snippet can look reasonable without delivering a complete command. We'll exercise the first implementation through its actual CLI: accept a title, save an issue, and list it from another process. Then we'll repeat the operation with a second title. This episode intentionally uses the faulty first snapshot so the comparison can show a real limitation, rather than pretending the initial happy path proves the task is finished.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/04-complete-feature
```

Run these in order:

### first

```sh
node demo.ts 04 first
```

The add command reports the title, and a separate list command shows the saved open issue. That proves the basic route through arguments, disk storage, and display works. It doesn't prove that existing records survive later additions. This distinction is easy to lose when generated code comes with a convincing explanation and the first command prints exactly what we expected.

### second

```sh
node demo.ts 04 second
```

Now the second title is added, and the list contains only that second issue. The first one disappeared. The command didn't crash, and its success message was accurate in a narrow sense: it did save the new record. But the behavior violates the task's preserve-data requirement. We have a concrete defect and a repeatable scenario, not just a preference about how the function should be written.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `snapshots/01-add-bug.ts`: Connect input to a saved issue.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
