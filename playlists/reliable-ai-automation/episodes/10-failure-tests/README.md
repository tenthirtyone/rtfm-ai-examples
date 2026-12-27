# Test the Failure Paths

We've built a small ticket workflow around a model classification. The useful parts are easiest to appreciate when something goes wrong: a temporary failure, repeated input, missing approval, or an interruption after an action. This final episode turns those demonstrations into a local regression suite. We want to change the code later without quietly losing the behavior that made the workflow dependable in the first place.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/10-failure-tests
```

Run these in order:

### tests

```sh
node --test --test-reporter=spec workflow.test.ts
```

All six tests pass in this captured run. Together they cover retry recovery and exhaustion, duplicate prevention, review and resume, the interruption window, invalid classifications, and bounded batches. They use injected classifications and controlled failures rather than requiring a live API outage. That makes them fast and repeatable, and keeps a change in model wording from obscuring a regression in ordinary application logic.

### repeat

```sh
node --env-file-if-exists=.env demo.ts 06 repeat
```

Here's the repeated-ticket demonstration again. The second invocation recognizes completion, and the action count stays at one. This is the user-visible behavior behind one of the assertions. Keeping that connection helps when reading a test suite: each test should protect a behavior we can explain, not just increase a number that looks reassuring in a report.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.test.ts`: Test the effect, not just the return value.
- `workflow.test.ts`: Preserve the interruption regression.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
