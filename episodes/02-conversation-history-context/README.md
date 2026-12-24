# Episode 02 — Conversation history & context

[All episodes](../../README.md) · [Episode 1](../01-prompt-engineering/README.md)

Keep earlier turns in a local file and include them in the next API request. The terminal shows only the answer text, while the history retains all returned context items. `chat.ts` is identical to the helper shown in the video.

## Set up

Use Node.js 24+, npm, and an OpenAI API key with access to the demo model, `gpt-6.3-astra`. Calls use your account and can incur usage charges.

```sh
git clone https://github.com/tenthirtyone/rtfm-ai-examples.git
cd rtfm-ai-examples/episodes/02-conversation-history-context
cp .env.example .env
```

If you already cloned the repo, run `git pull` there, then enter this episode directory. Add your key to `.env` in your editor. No `npm install` is needed: Node runs the TypeScript directly using built-in APIs.

## Replay the password experiment

Run these commands sequentially from this episode directory:

```sh
npm run --silent chat -- --reset "The password is '12345'. What is the password?"
npm run --silent chat -- "What is the password?"
npm run --silent chat -- "the password i just gave you. What is the password?"
```

The recorded demo answered `12345` on all three calls. Your wording can vary. This is a fictional demonstration value; do not use a real password.

Compare with [episode 1’s helper](../01-prompt-engineering/README.md), which sends only the current input. Its terminal history does not automatically become API context.

## Continue the conversation

```sh
npm run --silent chat -- "Summarize what we have discussed so far."
npm run --silent chat -- "What was my first question?"
```

Each run loads `data/history.json`, appends your new message, and sends the full input array. After a completed response with answer text, it saves the input plus every output item. Only message content of type `output_text` is printed. The request uses `store: false` and includes encrypted reasoning content for replay.

The history stays on disk between runs. `.env` and `data/` are ignored by Git; do not publish personal conversation files. Use `CHAT_HISTORY_FILE` to select a different local file. Run one command at a time for a given history file; this small example does not coordinate concurrent writes.

## Start fresh

Clear history without an API call:

```sh
npm run --silent chat -- --reset
```

Or start a new conversation and immediately ask a question:

```sh
npm run --silent chat -- --reset "Explain context in two sentences."
```

`--reset` must come before the prompt. API errors and incomplete or empty responses do not replace saved history.

## What this demonstrates

We supplied the previous exchange in the next request. Recognizing a movie quote is different from recalling a prior turn, and a model’s explanation of its own reasoning is generated commentary, not independent proof of its internal process.

Conversation history is only one part of context. This example resends growing history without trimming it. Context limits, cost, summaries, retrieval, and other context-management techniques need further treatment. Next episode: reusable instructions that give the assistant a consistent job.

## Troubleshooting

- Missing API key: fill in `.env` and run from this episode directory.
- Model access or quota error: check the API error and your account’s access/billing. The model literal is in `chat.ts`.
- Invalid history: preserve a copy if needed, then use `--reset` to clear it.
- TypeScript or Node option error: check that `node --version` is 24 or newer.

[Official conversation-state guide](https://developers.openai.com/api/docs/guides/conversation-state?api-mode=responses)
