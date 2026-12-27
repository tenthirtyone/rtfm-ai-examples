# From a Local Function to an MCP Tool

In our first series, the application called a local function to look up project settings. This series puts a standard interface around that capability. We'll build a small MCP server, connect a client, and inspect what crosses the boundary. The first episode doesn't need a model at all. We can understand the connection by calling the same lookup directly and through the server.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/01-local-to-mcp
npm ci
```

Run these in order:

### direct

```sh
node --env-file-if-exists=.env demo.ts 01 direct
```

The direct call returns the development port. There is no server process and no model deciding what to ask. Our command explicitly selects the lookup. This gives us a baseline: when we move the call behind MCP, the same setting should still come back. We are changing how the client reaches the function, not changing the data to manufacture a different answer.

### mcp

```sh
node --env-file-if-exists=.env demo.ts 01 mcp
```

Now the client launches a server process and calls the registered tool over standard input and output. The result still contains the same port, but it arrives inside the tool-result structure. These are real client and server processes, not a printed simulation of a protocol exchange. The model is still absent; the client deliberately requests the tool by name.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Start with the local lookup.
- `server.ts`: Register the tool.
- `client.ts`: Connect, then use the client.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
