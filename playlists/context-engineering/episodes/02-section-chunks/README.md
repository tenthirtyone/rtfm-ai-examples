# Turn Documents into Useful Pieces

We just compared a focused source with an entire handbook. Now we need to decide what a source actually is. A common approach is to cut documents into smaller pieces. That is useful for retrieval, but a piece can be too small to stand on its own. Our rollback instructions give us a simple way to see the problem: the command is in one sentence, and a required detail is in the next.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/02-section-chunks
```

Run these in order:

### split

```sh
node --env-file-if-exists=.env demo.ts 02 split
```

This run uses a deliberately truncated fragment. The question asks which identifier is needed, while the fragment contains only the command description. Watch the evidence status as well as the prose. The helper is instructed to acknowledge missing information instead of filling the gap from general knowledge. This gives us an inspectable failure: the missing detail never reached the request. We don't have to guess whether the model forgot it.

### section

```sh
node --env-file-if-exists=.env demo.ts 02 section
```

Now the question is unchanged, but the full rollback section is available. The output can identify the previous release identifier and where to obtain it, because those facts are present in the source. We haven't improved the model. We've repaired the evidence. This is why it is worth looking at the actual retrieved text before spending time rewriting instructions or changing models.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `docs/deployment.md`: A command and its prerequisite.
- `pipeline.ts`: Split at the document structure.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
