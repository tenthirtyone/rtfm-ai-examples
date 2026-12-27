# Test Retrieval Separately from Answers

We now have a small context pipeline rather than a single prompt. It chunks documents, tracks provenance, retrieves candidates, applies a budget, and checks answers against supplied sources. To improve it, we need to know which stage is failing. This final episode uses a small evaluation set to separate retrieval success from answer behavior. The purpose is diagnosis, not a claim that four examples establish production reliability.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/10-evaluate-context
```

Run these in order:

### keyword

```sh
node --env-file-if-exists=.env demo.ts 10 keyword
```

The first evaluation uses keyword retrieval. Each row shows a retrieval result and a separate answer result. When the relevant source is absent, the answer model may correctly acknowledge insufficient evidence, but that still doesn't satisfy a question we know the collection can answer. The two columns tell us more than a single pass or fail: they show whether the evidence selection was already the problem.

### semantic

```sh
node --env-file-if-exists=.env demo.ts 10 semantic
```

Now we run the same cases with semantic retrieval. The questions and grading rules stay fixed. Compare the rows, especially the paraphrased rollback question, rather than only looking at the overall total. The saved report includes the selected source IDs and the complete structured answers, so a changed score can be traced to a concrete difference in evidence or response.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `fixtures/cases.json`: Write down the expected behavior.
- `demo.ts`: Keep the checks separate.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
