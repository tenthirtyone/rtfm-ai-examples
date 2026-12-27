# Give Tools Clear Inputs

A tool definition is not just a name attached to a function. It also describes the input the operation accepts. In this episode, the setting lookup allows a small set of named keys. We'll call it correctly, then send a number where a named key belongs. That gives us a repeatable input-validation test independent of any model behavior.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/03-input-contracts
npm ci
```

Run these in order:

### valid

```sh
node --env-file-if-exists=.env demo.ts 03 valid
```

The valid call uses the development-port key. The result reports no tool error and includes the setting value. This is the same basic lookup we've already seen, now with the input and error status visible together. Showing a successful case first helps us distinguish a rejected request from a broken connection or an unavailable settings store.

### invalid

```sh
node --env-file-if-exists=.env demo.ts 03 invalid
```

Now the key is the number forty-two. The client receives a tool-error result explaining that the argument does not match the allowed options. The lookup has not successfully returned a setting. We can test this boundary directly, rather than waiting for a model to produce a bad argument during a larger task. That makes ordinary integration bugs much easier to isolate.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Declare the allowed keys.
- `server.test.ts`: Keep the invalid case in a test.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
