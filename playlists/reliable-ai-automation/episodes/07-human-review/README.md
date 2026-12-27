# Pause for Human Review

Some requests don't contain enough information for confident routing. Our ambiguous fixture simply says that something doesn't work. The model still returns a category, but it also marks the result for review. We'll make that flag change the workflow's behavior: save the classification, stop before creating an outbox entry, and resume only after an explicit approval selection in the demonstration.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/07-human-review
```

Run these in order:

### pause

```sh
node --env-file-if-exists=.env demo.ts 07 pause
```

The ambiguous ticket is classified as a bug in this captured response, with review required. The processor pauses, and the outbox count is zero. The category alone is not enough to authorize the next step. The example demonstrates a review path; it doesn't establish that the model can always recognize its own uncertainty. That behavior still needs evaluation on the kinds of requests the workflow will receive.

### approve

```sh
node --env-file-if-exists=.env demo.ts 07 approve
```

This comparison first reaches the same pause, then invokes the processor with approval selected. It reuses the saved classification, records approval, and creates one outbox entry. The visible difference is a transition from zero actions to one after the explicit caller choice. We aren't showing a real reviewer resolving the ticket's ambiguity here. We're exercising the approval mechanism with a controlled fixture.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.ts`: A review flag changes control flow.
- `workflow.test.ts`: Verify that resuming does not reclassify.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
