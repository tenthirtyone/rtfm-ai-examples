# Episode 06 — Retrieval

[All episodes](../../README.md)

Use Node 24+, npm and an OpenAI API key with access to `gpt-6.3-astra`. API calls can incur charges. These TypeScript files match the recorded demo; Node runs them directly without dependencies.

```sh
cd episodes/06-retrieval
cp .env.example .env
```

Add your key to the local `.env` in your editor, then run:

```sh
npm run --silent chat:retrieve -- --reset --source local.md "How do I deploy Lantern to staging?"
npm run --silent chat:retrieve -- --search-only "How do I deploy Lantern to staging?"
npm run --silent chat:retrieve -- --reset "How do I deploy Lantern to staging?"
npm run --silent chat:retrieve -- --reset "Where are Lantern logs written?"
npm run --silent chat:retrieve -- --reset "Who owns incident response?"
```

Lantern and its files are fictional fixtures. Generated wording may differ from the recording. Answers have a status and source quotations; the local check verifies quotations occur in supplied material, not that every claim is correct.

History stays in ignored `data/history.json`. Start comparisons with `--reset`; running `chat:retrieve -- --reset` through npm without a prompt clears history without an API call. `CHAT_HISTORY_FILE` can select an alternate path. Run one request at a time per history file. Missing keys, refusals, incomplete responses and validation failures are reported before saving a successful turn.

`--source local.md` deliberately bypasses retrieval. `--search-only` shows local keyword selection without an API call. Retrieval selects one whole document; no keyword match stops before generation. This is a transparent baseline, not embedding search.
