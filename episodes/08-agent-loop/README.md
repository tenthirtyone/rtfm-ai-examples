# Episode 08 — Build a small agent loop

[All episodes](../../README.md)

Use Node 24+, npm and an OpenAI API key with access to `gpt-6.3-astra`, the model used in the recording. API calls can incur charges. These TypeScript files match the recorded demo; Node runs them directly without dependencies.

```sh
cd episodes/08-agent-loop
cp .env.example .env
```

Add your key to the local `.env` in your editor, then run:

```sh
cat docs/settings.json
npm run --silent chat:agent -- "Which environment is active, and how do I deploy to it?"
npm run --silent chat:agent -- --max-calls 1 "Which environment is active, and how do I deploy to it?"
npm run --silent chat:agent -- "What is the rollback command?"
```

The model first looks up the active environment, then requests that environment's deployment instructions. The application executes each validated, read-only lookup and returns its result with the call ID. Showing a deployment command does not execute it.

The default budget is three tool calls; `--max-calls` accepts 0–8. A shared 60-second deadline bounds API requests. Reaching the tool budget returns `limit_reached` and exit code 2. A missing setting can produce a completed `not_found` answer. There are no automatic retries or persisted conversations.

Lantern and its settings are fictional fixtures. Exact generated wording may differ from the video. Source quotation checks do not prove every claim correct.

Run the included local tests without an API key or network calls:

```sh
npm test
```
