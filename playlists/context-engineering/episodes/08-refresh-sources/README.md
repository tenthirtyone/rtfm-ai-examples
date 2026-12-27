# What Happens When the Docs Change?

So far, we've treated our documents as fixed. In practice, policies and procedures change. A system can faithfully answer from a saved source and still give an outdated result. We'll demonstrate that with a fictional retention policy. The original says thirty days, and an updated fixture says ninety. This is a controlled document update, not a change to a real service policy.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/08-refresh-sources
```

Run these in order:

### stale

```sh
node --env-file-if-exists=.env demo.ts 08 stale
```

The first run writes the old section into a small saved index, compares it with the updated fixture, and prints that the revisions differ. It then answers using the old snapshot. Look at the answer together with the stale flag. The model is doing what we asked: answering from the source we supplied. The application is responsible for deciding whether that source is current enough for the task.

### fresh

```sh
node --env-file-if-exists=.env demo.ts 08 fresh
```

After refresh, the indexed revision matches the updated document, and the answer uses the new retention period. We changed the supplied evidence, not the question or the instruction. Keeping both captures makes the effect easy to compare. It also gives us a reproducible check for a freshness bug that might otherwise be mistaken for the model remembering an old fact.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `fixtures/retention-updated.md`: The updated document.
- `demo.ts`: Replace and read back the indexed section.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
