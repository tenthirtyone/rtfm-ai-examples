# Let the Model Choose a Tool

So far, our commands chose every tool explicitly. Now we'll add the model to the loop. The host discovers tools through MCP, selects which ones to offer, sends their definitions with a question, and routes the model's requested calls back through the client. This is the connection between our original tool-calling series and the server we've built here.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/07-model-tool-choice
npm ci
```

Run these in order:

### port

```sh
node --env-file-if-exists=.env demo.ts 07 port
```

For the development-port question, the captured model requests the setting lookup. The host sends that call through MCP, receives the value, and returns the tool result to the model. The final answer follows. Every line here comes from an actual run, with the model responses retained for replay. We can inspect both the requested arguments and the server result instead of only trusting the final sentence.

### environment

```sh
node --env-file-if-exists=.env demo.ts 07 environment
```

The active-environment question needs two lookups. First the model asks which environment is active. After receiving staging, it asks for staging's command. That sequence shows the result influencing the next request. The final answer reports the environment and command, and explicitly says that no deployment occurred. Returning instructions remains a read-only operation in this server.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `host.ts`: Map discovered tools into the request.
- `host.ts`: Route the call and preserve its id.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
