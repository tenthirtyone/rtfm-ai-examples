# Keep Track of Where Answers Come From

An answer can look convincing simply because it has a citation attached. We want that citation to be something our application can actually check. In this episode, we'll keep a file name, a section identifier, and a revision with each chunk. Then we'll compare a valid source quotation with one that was never in the source. The point is to make the evidence traceable, not just decorate the answer.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/03-source-provenance
```

Run these in order:

### source

```sh
node --env-file-if-exists=.env demo.ts 03 source
```

Here we ask about a specific error code. The terminal shows the source identity and its revision, followed by the model's answer and supporting quotation. We can read the quote and compare it with the error reference. The application also performs that comparison. This gives us a concrete link between the answer and the evidence that was included in this particular request.

### tampered

```sh
node --env-file-if-exists=.env demo.ts 03 tampered
```

This second command is a local validation demonstration. We construct a deliberately bad answer that says to clear the lock manually and attach a quotation that the source never contained. No model call is needed to test this. The validator rejects it. That is a useful boundary: a plausible-looking source label cannot make invented quotation text pass the local check.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `pipeline.ts`: Keep identity with the text.
- `pipeline.ts`: Check the quote against supplied sources.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
