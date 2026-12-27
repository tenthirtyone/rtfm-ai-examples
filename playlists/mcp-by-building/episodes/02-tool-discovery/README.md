# How Does the Client Find Your Tools?

Our first client called a tool whose name we already knew. A more useful client can ask the server which tools are available. In this episode we'll inspect that discovery response, then start a server with a second tool registered and compare the list. This is still a protocol demonstration without a model, so we can focus on the capabilities being advertised.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/02-tool-discovery
npm ci
```

Run these in order:

### before

```sh
node --env-file-if-exists=.env demo.ts 02 before
```

The initial server exposes only the project-setting lookup. We print its name and description from the actual discovery result. The full definition also carries its argument schema. Discovery tells the client how a call should be shaped; it does not run the operation. That distinction will matter when some tools read data and others change it.

### after

```sh
node --env-file-if-exists=.env demo.ts 02 after
```

With the second tool registered, the discovery response now includes both names and descriptions. We did not hard-code that second description into the client display. It came from the server. The demo uses separate server stages to preserve the before and after states, so the comparison is repeatable without editing the source between recordings.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Register a second capability.
- `host.ts`: The host reads the discovered definitions.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
