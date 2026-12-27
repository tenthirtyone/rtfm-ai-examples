# Return Results the Client Can Use

A successful tool call does not always find the requested fact. And a failed operation is not the same as a successful lookup that found nothing. This episode makes those states visible. We'll return structured fields from the setting tool and compare a configured port, an absent rollback setting, and an injected failure in the settings store.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/04-structured-results
npm ci
```

Run these in order:

### found

```sh
node --env-file-if-exists=.env demo.ts 04 found
```

The first call completes with found set to true and the development-port value present. The client can read those fields without scraping the text output. The text is still useful for inspection, but application logic should not have to search a sentence for the word success. A stable result shape keeps the next step simpler.

### missing

```sh
node --env-file-if-exists=.env demo.ts 04 missing
```

The rollback setting is a valid key for this tool, but it is not configured in our fixture. The operation succeeds and reports found as false with a null value. That means the lookup worked and the data was absent. The caller can now ask for configuration, report the gap, or choose another source without treating this as a transport problem.

### error

```sh
node --env-file-if-exists=.env demo.ts 04 error
```

For the third run, we deliberately make the settings store unavailable. The tool-error flag is true, and there is no normal structured value to use. This is a local fault injection, not a claim that a real external service failed. The controlled failure lets us check that a client doesn't confuse an unavailable store with a definitive statement that the setting does not exist.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Define the result shape.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
