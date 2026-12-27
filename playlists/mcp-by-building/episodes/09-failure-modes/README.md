# What Happens When the Server Fails?

Successful demonstrations are useful, but an integration also needs understandable failure behavior. In this episode we will deliberately inject a tool failure and then close the transport before another call. These are controlled local scenarios. Comparing them helps us identify which layer failed and what the client actually knows about the outcome.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/09-failure-modes
npm ci
```

Run these in order:

### tool-error

```sh
node --env-file-if-exists=.env demo.ts 09 tool-error
```

The output shows that the client is connected and that the tool returned an error. That gives the application a specific outcome to handle. Depending on the operation and the error, it might report the problem, retry under a bounded policy, or ask for another action. This demo does not automatically retry, so the failure remains visible rather than being hidden by another request.

### disconnect

```sh
node --env-file-if-exists=.env demo.ts 09 disconnect
```

The second command closes the transport, then attempts a lookup. The request fails because the connection is gone. We don't receive a normal tool result stating whether the setting exists. That distinction matters: a failed request cannot be interpreted as authoritative missing data. For operations that change state, connection loss can also require checking whether the action completed before deciding to retry.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Inject a tool failure.
- `demo.ts`: Handle the rejected request.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
