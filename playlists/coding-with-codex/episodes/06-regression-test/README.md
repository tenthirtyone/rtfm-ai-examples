# Turn a Bug into a Failing Test

We observed that adding a second issue replaces the first. Now we'll turn that scenario into an integration test before accepting a fix. The test will invoke the CLI in separate Node processes using an isolated data file. That exercises the same boundary as the user-facing command, including persistence between invocations, instead of testing only an array helper in memory.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/06-regression-test
```

Run these in order:

### red

```sh
node demo.ts 06 red
```

Against the faulty snapshot, the test fails because the stored list contains one issue instead of two. This excerpt shows the assertion that connects the red result to our reported defect. An expected failing test is useful evidence here. If it had passed on the broken implementation, we'd need to investigate the test before claiming that a later green run proves anything about the correction.

### diff

```sh
node demo.ts 06 diff
```

The diff changes the saved array from just the new issue to the existing issues followed by the new one. That directly addresses the observed overwrite. We aren't changing the interface, storage format, or command output at the same time. A focused patch makes it easier to connect the behavioral difference to the code change and to review whether anything else moved unexpectedly.

### green

```sh
node demo.ts 06 green
```

The same test now passes against the persistence-fixed snapshot. The result is stronger than either a code review or a happy-path run alone: we have a failing reproduction, a targeted change, and a passing regression check. This still doesn't prove every possible storage behavior. It establishes the specific append-and-preserve behavior that the first task required and the first implementation broke.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `cli/tracker.test.ts`: Assert the behavior we need.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
