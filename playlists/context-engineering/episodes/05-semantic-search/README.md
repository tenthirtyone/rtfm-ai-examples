# Search by Meaning with Embeddings

Our keyword baseline missed a question about reverting an unsuccessful launch because the handbook talks about restoring a previous release. This time we'll use embeddings to rank the passages. An embedding represents text as a vector. Comparing those vectors gives us another way to find related text, even when the exact words don't overlap. We still need to inspect what it retrieves.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/05-semantic-search
```

Run these in order:

### keyword

```sh
node --env-file-if-exists=.env demo.ts 05 keyword
```

Here is the same failed keyword query from the previous episode. Keeping this result visible matters because we want to compare methods, not just show a successful semantic search in isolation. The question hasn't become easier, and we haven't added a synonym to the source. Our change will be in the representation used by the retriever.

### semantic

```sh
node --env-file-if-exists=.env demo.ts 05 semantic
```

In the captured semantic run, the rollback section ranks first. That is the source our keyword method missed. The next results are visible too, so we can see that this is an ordering over several candidates rather than a magic yes-or-no lookup. This one example supports a specific conclusion: semantic retrieval recovered the relevant passage for this paraphrase in our small collection.

### answer

```sh
node --env-file-if-exists=.env demo.ts 05 answer
```

Now we send the selected section to the answer model. Retrieval chooses evidence; generation uses that evidence to respond. The answer identifies the restore command and the need to obtain the previous release identifier. The source citation lets us trace it back. Keeping those stages separate will let us test whether a bad result came from selecting the wrong passage or using the right passage badly.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `demo.ts`: Embed sources and the query.
- `pipeline.ts`: Compare vector directions.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
