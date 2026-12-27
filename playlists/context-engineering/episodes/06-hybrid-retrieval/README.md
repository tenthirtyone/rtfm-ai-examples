# Combine Exact Matches and Meaning

We now have two retrieval methods. One counts matching terms, and the other compares embeddings. They expose different signals. In this episode we'll use both on an exact error code and on our rollback paraphrase, then combine their rankings. The goal is not to claim that a hybrid always wins. It is to make the combination explicit and inspect what it does on these cases.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/06-hybrid-retrieval
```

Run these in order:

### exact

```sh
node --env-file-if-exists=.env demo.ts 06 exact
```

An error code is a useful case for literal matching. Look at the keyword ranking, the semantic ranking, and then the combined result. If both methods already identify the same source, the hybrid may preserve that answer rather than produce a dramatic improvement. That is still useful evidence. We want a method that handles the cases we care about, not a demonstration that forces every baseline to fail.

### paraphrase

```sh
node --env-file-if-exists=.env demo.ts 06 paraphrase
```

Now we repeat the question about reverting an unsuccessful launch. The keyword method still has no match, but the semantic list contributes candidates to the combined ranking. This shows a useful property of the approach: one empty list does not erase the other retriever's results. The source IDs also prevent the same passage from becoming two separate pieces of evidence simply because two methods found it.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `pipeline.ts`: Combine ranks, not raw scores.
- `demo.ts`: Pass both rankings to the combiner.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
