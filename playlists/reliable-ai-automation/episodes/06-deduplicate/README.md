# Don’t Process the Same Ticket Twice

Imagine a scheduler starts the same ticket again, or someone reruns a command because they didn't see the result. Both invocations might succeed while accidentally creating two actions. We'll test a more useful outcome: processing the same ticket again should leave one intended local outbox entry. The ticket ID gives us a stable identity across invocations, and saved state tells us what has already finished.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/06-deduplicate
```

Run these in order:

### once

```sh
node --env-file-if-exists=.env demo.ts 06 once
```

The baseline follows the expected path: classify, create an engineering outbox entry, and save completion. The count is one. This is a local file representing the proposed handoff, not an email that has been sent. Having a concrete artifact lets us measure the effect of the next invocation instead of relying on a success message or an impression that the output looks similar.

### repeat

```sh
node --env-file-if-exists=.env demo.ts 06 repeat
```

This demonstration starts in its own fresh directory, processes the ticket, then submits that same ticket again. The second invocation reports already complete. The outbox count remains one. The first baseline command and this comparison use separate temporary directories; the repetition that matters happens inside this second command, where both invocations share the same saved state and action directory.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.ts`: Check identity before continuing.
- `workflow.ts`: Create the outbox entry exclusively.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
