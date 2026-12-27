# Record What Happened

A successful terminal run is easy to understand while it's in front of us. A workflow needs useful records after the process exits. We'll save two related things: the ticket's current state and an event journal for the invocation. They answer different questions. State tells us where processing stands now. The journal helps explain which steps brought us there.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/04-run-journal
```

Run these in order:

### state

```sh
node --env-file-if-exists=.env demo.ts 04 state
```

This run moves from received to classified, creates an outbox entry for engineering, and reaches complete. The displayed state summary includes the classification that was used. Complete means our local workflow finished its current job: preparing that outbox entry. It does not mean a support team received the ticket or that an external service acknowledged delivery. The artifact defines what completion means here.

### journal

```sh
node --env-file-if-exists=.env demo.ts 04 journal
```

The second run shows the journal written to disk. All four events share a run ID and ticket ID, so we can follow one invocation without guessing from adjacent terminal lines. The event names distinguish classification, outbox creation, and completion. This example keeps the journal minimal; it doesn't yet include operational timestamps or a full monitoring system. We're demonstrating a durable record of the local steps.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.ts`: State and run identity.
- `workflow.ts`: Record action and completion separately.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
