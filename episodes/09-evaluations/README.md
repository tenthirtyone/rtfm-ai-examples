# Episode 09 — Test your AI changes

[All episodes](../../README.md)

Use Node 24+, npm and an OpenAI API key with access to `gpt-6.3-astra`, the model used in the recording. API calls can incur charges. These TypeScript files match the recorded demo; Node runs them directly without dependencies.

```sh
cd episodes/09-evaluations
cp .env.example .env
```

Add your key to the local `.env` in your editor, then run:

```sh
npm run --silent eval:agent -- --max-calls 1
npm run --silent eval:agent -- --max-calls 3
```

The three cases check the active deployment, local port, and missing rollback command. The grader checks completion, answer status, an expected literal, and tool order. The agent also validates answer structure and source quotations.

The saved live runs in `captured-evaluations/` scored 2/3 with one tool call and 3/3 with three calls. Generated results may differ. A failed case makes the evaluation command exit with code 2; this is expected for the recorded baseline. New reports are written to ignored `data/eval-1.json` or `data/eval-3.json` and overwrite earlier reports for that same budget. Three cases demonstrate a comparison, not general reliability.

Lantern and its settings are fictional fixtures. Exact generated wording may differ from the video. Source quotation checks do not prove every claim correct.

Run the included local tests without an API key or network calls:

```sh
npm test
```
