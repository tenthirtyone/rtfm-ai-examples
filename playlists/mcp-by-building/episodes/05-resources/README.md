# Resources Are Different from Tools

Our server can answer settings lookups, but it also has a small deployment guide that would be useful context. We could invent a tool for every document, but MCP also has resources. In this episode we'll expose the guide with a URI, discover it, and read its contents. The example is deliberately direct: no model is deciding when to request the resource.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/05-resources
npm ci
```

Run these in order:

### list

```sh
node --env-file-if-exists=.env demo.ts 05 list
```

The resource listing tells us that the deployment guide exists and how it is identified. Listing is not the same as reading its contents. This gives a host enough information to present or select a resource without immediately loading everything the server could expose. In a larger application, that selection can be part of how context is managed.

### read

```sh
node --env-file-if-exists=.env demo.ts 05 read
```

Now we request the guide by URI. The result contains the URI and the Markdown text. The guide tells a maintainer to read the active environment before selecting a deployment command, and it distinguishes instructions from execution. We can inspect this content before deciding whether to put it into a model request. Simply reading a resource does not automatically send it to a model.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Register the guide.
- `demo.ts`: The client makes the read explicit.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
