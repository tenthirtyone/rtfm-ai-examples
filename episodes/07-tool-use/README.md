# Episode 07 — Tool use

[All episodes](../../README.md)

Use Node 24+, npm and an OpenAI API key with access to `gpt-6.3-astra`. API calls can incur charges. These TypeScript files match the recorded demo; Node runs them directly without dependencies.

```sh
cd episodes/07-tool-use
cp .env.example .env
```

Add your key to the local `.env` in your editor, then run:

```sh
cat docs/settings.json
npm run --silent chat:tool -- --reset "What is Lantern's local development port?"
npm run --silent chat:tool -- --reset "What is Lantern's staging deployment command?"
npm run --silent chat:tool -- --reset "What is Lantern's rollback command?"
```

Lantern and its files are fictional fixtures. Generated wording may differ from the recording. Answers have a status and source quotations; the local check verifies quotations occur in supplied material, not that every claim is correct.

History stays in ignored `data/history.json`. Start comparisons with `--reset`; running `chat:tool -- --reset` through npm without a prompt clears history without an API call. `CHAT_HISTORY_FILE` can select an alternate path. Run one request at a time per history file. Missing keys, refusals, incomplete responses and validation failures are reported before saving a successful turn.

`get_project_setting` validates the requested key and reads one fixed file. The helper retains all response items and pairs the local result with its call ID. One lookup round is permitted per question. Returning a deployment command does not execute it.
