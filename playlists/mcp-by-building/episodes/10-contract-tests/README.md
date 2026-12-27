# Test the Server Without the Model

We started with a local lookup and built a server that exposes tools, a resource, and a prompt template. We also connected a model host and exercised failure cases. To keep improving this project, we need repeatable checks for the integration itself. This final episode tests the server through a real stdio connection without making any model requests.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/10-contract-tests
npm ci
```

Run these in order:

### tests

```sh
node --test --test-reporter=spec server.test.ts
```

The suite checks tool discovery and a structured lookup, rejects invalid input, distinguishes missing data from an injected tool error, reads the resource, gets the prompt template, and verifies the note-writing boundaries. The test timings are incidental. What matters is that each check asserts an observable behavior we described in the earlier episodes, including the cases where the correct result is a rejection.

### lookup

```sh
node demo.ts 04 found
```

We also run the small client command again and inspect the normal result. That connects the test suite back to the behavior a viewer has seen throughout the series. The model-driven host remains another layer: its tool choices and final answers need their own task evaluations. Passing server tests does not prove that every future model request will complete the user's goal.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.test.ts`: Open a real client and server session.
- `server.test.ts`: Test content, not just a success flag.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
