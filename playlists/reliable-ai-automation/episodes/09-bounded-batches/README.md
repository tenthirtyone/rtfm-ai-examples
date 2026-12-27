# Process a Batch Without Losing Control

Processing one ticket at a time is straightforward, but a queue usually contains several. Starting every request at once can overwhelm a service or make failures difficult to track. We'll use a small worker pool and compare limits of one and two. The fixture includes four tickets, a deliberate per-ticket failure, and an ambiguous request that pauses for review. The comparison is about control and outcomes, not a performance benchmark.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/09-bounded-batches
```

Run these in order:

### serial

```sh
node --env-file-if-exists=.env demo.ts 09 serial
```

With a limit of one, the observed peak is one. Two tickets complete, the injected failure remains visible, and the ambiguous ticket waits for review. There are two outbox entries. Notice that awaiting review is distinct from failure and completion. A worker can finish its current invocation successfully while leaving a ticket in a state that still needs a later decision.

### parallel

```sh
node --env-file-if-exists=.env demo.ts 09 parallel
```

With a limit of two, the observed peak rises to two, while the per-ticket outcomes remain the same. The failed ticket doesn't prevent the others from running. Both comparisons use a local delay to make overlapping work observable, and the API classifications can come from saved captures. Their wall-clock times therefore aren't evidence of production throughput or model latency. The measured concurrency and final states are the evidence we care about.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.ts`: Limit the active workers.
- `workflow.test.ts`: Verify failure isolation.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
