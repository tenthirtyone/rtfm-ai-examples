# Resume After a Crash

A process can stop between two lines of code. The most revealing point in this workflow is after the outbox entry has been written but before the ticket is marked complete. We'll deliberately stop there, exit the process, then launch another command to resume. This is controlled interruption testing. It gives us a repeatable failure window without pretending we've simulated every possible machine or storage failure.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/08-resume-work
```

Run these in order:

### crash

```sh
node --env-file-if-exists=.env demo.ts 08 crash
```

The command creates the engineering outbox entry and stops before completion. Its exit status is deliberately seventy, which the capture marks as expected for this experiment. The dedicated resume-demo directory remains on disk between the two commands. We aren't relying on an object still held in memory. The next command starts a new Node process and reads the artifacts left by this one.

This step deliberately exits with status 70. Continue with the next command.

### resume

```sh
node --env-file-if-exists=.env demo.ts 08 resume
```

The new process loads the classified stage and reuses the saved classification. It attempts the same outbox operation, finds the matching existing entry, and does not duplicate it. Only then does it save complete. The final count is one. Those lines are the recovery story: preserved decision, reconciled local effect, and a completed checkpoint after the interrupted operation is safely accounted for.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.ts`: Inject the interruption at the gap.
- `workflow.test.ts`: Assert the state on both sides.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
