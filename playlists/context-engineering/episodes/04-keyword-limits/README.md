# When Keyword Search Misses the Point

We have useful chunks and source identities. Now we need to choose which chunk to send. A simple keyword retriever is a good baseline because we can see exactly what it does. It compares words in the question with words in the document. That can work very well for exact names and codes, but it has no understanding of two phrases meaning roughly the same thing.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/04-keyword-limits
```

Run these in order:

### exact

```sh
node --env-file-if-exists=.env demo.ts 04 exact
```

First we ask using the words restore, previous, and release. Those terms appear in the rollback section, so the retriever can identify it. The displayed score is a count of shared terms. It isn't a probability that the answer is correct. It simply tells us how this ranking function arrived at its ordering for this collection.

### paraphrase

```sh
node --env-file-if-exists=.env demo.ts 04 paraphrase
```

Now we ask how to revert an unsuccessful launch. A person can connect that question with restoring a previous release, but this little function cannot. The relevant words differ, and the result is no match. We have not asked the answer model to solve the problem yet. The failure happens earlier, while selecting evidence. Rewriting the final answer instructions would not repair this retrieval miss.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `pipeline.ts`: Count shared terms.
- `docs/deployment.md`: The source still contains the answer.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
