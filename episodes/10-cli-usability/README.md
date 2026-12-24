# Episode 10 — Streaming, errors and usage

[All episodes](../../README.md)

Use Node 24+, npm and an OpenAI API key with access to `gpt-6.3-astra`, the model used in the recording. API calls can incur charges. These TypeScript files match the recorded demo; Node runs them directly without dependencies.

```sh
cd episodes/10-cli-usability
cp .env.example .env
```

Add your key to the local `.env` in your editor, then run:

```sh
npm run --silent chat:stream -- "Which environment is active, and how do I deploy to it?"
npm run --silent chat:stream -- --demo-interruption
OPENAI_API_KEY= npm run --silent chat:stream -- "What is the local port?"
```

The same bounded agent loop now consumes a streaming response. It displays an unvalidated answer preview, then validates the completed JSON and source quotations before showing the final result. Stream events are assembled across network chunks; receiving text alone does not establish success.

`--demo-interruption` is a local truncated-stream fixture with no API call. It deliberately exits 1. The empty-key command also deliberately exits 1 before making a request. Incomplete, failed, refused, and unterminated streams report an error. There are no automatic retries or persisted conversations.

Usage totals sum reported input and output tokens across requests, with a warning if usage reports are missing. Timing reports the first answer text and total elapsed time. Token usage is not a dollar price; consult current pricing and your billing records.

Lantern and its settings are fictional fixtures. Exact generated wording may differ from the video. Source quotation checks do not prove every claim correct.

Run the included local tests without an API key or network calls:

```sh
npm test
```
