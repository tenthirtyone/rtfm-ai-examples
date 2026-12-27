# Turn a Ticket into Structured Data

Our first playlist ended with a useful command-line assistant. This one asks what happens when that assistant becomes part of a repeatable workflow. We'll use fictional support tickets, beginning with a small job: turn a free-form request into fields our application can inspect. Later we'll add validation, saved progress, retries, review, and recovery. Today we're establishing the decision that those steps will depend on.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/01-structured-tickets
```

Run these in order:

### bug

```sh
node --env-file-if-exists=.env demo.ts 01 bug
```

Here is the first captured API result. The request says staging deployments are blocked by a lock error. The model labels it as a bug and keeps the useful error identifier in the summary. Normal urgency is the result of our instructions and this input, not proof that the incident has no business impact. A classification is still a judgment based on the information supplied.

### billing

```sh
node --env-file-if-exists=.env demo.ts 01 billing
```

The invoice request produces the same fields but a different category and summary. That consistent shape is what makes the output usable by ordinary code. We can compare a named field instead of searching an essay for words that might imply billing. These are saved real API responses. Replaying the demonstration uses those captures so that an unrelated wording change doesn't obscure the workflow lesson.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `classifier.ts`: Define the result.
- `classifier.ts`: Check completion before reading text.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
