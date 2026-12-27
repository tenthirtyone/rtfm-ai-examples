# Know When There Isn’t Enough Evidence

Our semantic retriever ranks passages by similarity. Unless we add a filter, it will return a nearest passage even when none of the documents answer the question. That makes an explicit insufficient-evidence result useful. In this episode we'll compare a question supported by the handbook with a refund question whose answer is absent. We want to inspect both the selected source and the final response.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/09-insufficient-evidence
```

Run these in order:

### supported

```sh
node --env-file-if-exists=.env demo.ts 09 supported
```

The first question asks about exporting activity records. The handbook contains a section about who can export them and where to do it. We print the nearest source before the answer, then retain a supporting quotation. This gives us a positive case for the same retrieval and answer path that we'll use for the missing information. We aren't switching to a different system for the failure case.

### missing

```sh
node --env-file-if-exists=.env demo.ts 09 missing
```

Now we ask how many days a user has to request a refund. The collection does not contain a refund policy, but semantic search still has a closest result. The important question is what happens next. A high-ranked source is not permission to invent a refund window. The answer step should identify that the supplied evidence is insufficient and say what information is missing.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `pipeline.ts`: Make the missing-evidence path explicit.
- `fixtures/cases.json`: Keep a negative test case.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
