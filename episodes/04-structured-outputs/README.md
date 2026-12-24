# Episode 04 — Structured outputs

[All episodes](../../README.md) · [Episode 3: reusable instructions](../03-reusable-instructions/README.md)

Request a defined JSON shape, validate it, and let the application display the fields. The TypeScript files are identical to those shown in the video. Node 24 runs them directly; no dependency installation is needed.

## Setup

Use Node.js 24+, npm, Git, and an OpenAI API key with access to `gpt-6.3-astra`. API calls can incur charges.

```sh
git clone https://github.com/tenthirtyone/rtfm-ai-examples.git
cd rtfm-ai-examples/episodes/04-structured-outputs
cp .env.example .env
```

For an existing checkout, pull the latest code and enter this episode directory. Add your key to `.env` in your editor; keep it local.

## Run the demo

```sh
mkdir -p data
npm run --silent chat:structured -- --reset "Explain git status." | tee data/git-status.json
npm run --silent answer:show -- data/git-status.json
npm run --silent chat:structured -- "Explain git diff." | tee data/git-diff.json
npm run --silent answer:show -- data/git-diff.json
```

`tee` displays the JSON and saves it. Each `answer:show` invocation reads that saved file without another API call. It prints the example command; it does not execute it. Your generated wording may differ from the video.

To compare the prose response, use the previous episode's `chat:instructions` command with `--reset "Explain git status."` from its own episode directory, after setting up its `.env`.

## What changed

- `chat.ts` changes the instruction to concise CLI explanations and sends `text.format` with `type: "json_schema"`, `strict: true`, and the schema.
- `answer.ts` defines three required string fields: `command`, `summary`, and `example`. Extra properties are disallowed. Local validation additionally rejects empty strings.
- `display.ts` validates the file and reads its named fields to produce the terminal layout.

The helper handles API errors, incomplete responses, refusals, and invalid answers before saving a successful history turn. It retains all returned context items. Schema compliance constrains structure; it does not establish factual correctness or guarantee that a generated command is appropriate to run.

## History and reset

History is local to this episode in ignored `data/history.json`. Clear it without an API call:

```sh
npm run --silent chat:structured -- --reset
```

`--reset` must precede the prompt. `CHAT_HISTORY_FILE` selects another history file. Run one request at a time per history file. This demo does not trim growing context or coordinate concurrent writers.

If a request fails, check its error before displaying the output file: the shell may have created an empty file. Missing-key errors require `.env`; model-access, rate, and quota errors require checking your API account. Use Node 24+ for direct TypeScript execution.

Next: ground answers in files we provide.

[Official Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs)
