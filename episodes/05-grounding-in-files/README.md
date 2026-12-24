# Episode 05 — Grounding in files

[All episodes](../../README.md)

Use Node 24+, npm and an OpenAI API key with access to `gpt-6.3-astra`. API calls can incur charges. These TypeScript files match the recorded demo; Node runs them directly without dependencies.

```sh
cd episodes/05-grounding-in-files
cp .env.example .env
```

Add your key to the local `.env` in your editor, then run:

```sh
npm run --silent chat:files -- --reset --no-source "What port does Lantern use locally?"
cat docs/lantern.md
npm run --silent chat:files -- --reset "What port does Lantern use locally?"
npm run --silent chat:files -- --reset "What is the Lantern rollback command?"
```

Lantern and its files are fictional fixtures. Generated wording may differ from the recording. Answers have a status and source quotations; the local check verifies quotations occur in supplied material, not that every claim is correct.

History stays in ignored `data/history.json`. Start comparisons with `--reset`; running `chat:files -- --reset` through npm without a prompt clears history without an API call. `CHAT_HISTORY_FILE` can select an alternate path. Run one request at a time per history file. Missing keys, refusals, incomplete responses and validation failures are reported before saving a successful turn.

`--no-source` omits the file to demonstrate missing context. Node reads `docs/lantern.md` and supplies it in the request; the model does not browse your disk.
