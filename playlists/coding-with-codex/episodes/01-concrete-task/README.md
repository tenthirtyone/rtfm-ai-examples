# Give the Coding Agent a Concrete Job

Let's build a small terminal issue tracker with Codex and the command line. The interesting part isn't how quickly we can generate a file. It's how we turn a request into a change we can inspect and verify. These examples use code and review notes authored in this Codex session, followed by real terminal commands. The typing animation is presentation; it isn't a recording of an interactive agent conversation.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/01-concrete-task
```

Run these in order:

### brief

```sh
node demo.ts 01 brief
```

The broad idea becomes two commands: add a title and list saved issues. The first task says to preserve earlier issues and lets us choose a data file for isolated runs. It also names things that aren't needed yet, such as a server or a web interface. That scope gives both the coding agent and the reviewer a concrete boundary for the first implementation.

### baseline

```sh
node demo.ts 01 baseline
```

The starting implementation rejects the command because the feature doesn't exist yet. That expected failure gives us an honest baseline. We haven't printed a finished answer and called it progress. The task is complete only when the behavior changes and the acceptance check passes. We'll retain staged snapshots so the later comparisons can reproduce both faulty and corrected behavior without modifying the final working CLI.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `briefs/task.md`: Make acceptance observable.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
