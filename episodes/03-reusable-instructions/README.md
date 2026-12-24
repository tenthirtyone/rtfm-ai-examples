# Episode 03 — Reusable instructions

[All episodes](../../README.md) · [Episode 2: history](../02-conversation-history-context/README.md)

Give the helper an explicit default: **Respond in one sentence unless the user explicitly requests a different length or format.** The helper source is identical to the code shown in the video; this standalone launcher uses Node 24 directly.

## Setup

Use Node.js 24+, npm, Git and an OpenAI API key with access to the demo model, `gpt-6.3-astra`. API requests can incur charges. No package installation is needed.

```sh
git clone https://github.com/tenthirtyone/rtfm-ai-examples.git
cd rtfm-ai-examples/episodes/03-reusable-instructions
cp .env.example .env
```

If already cloned, run `git pull` from your existing checkout and enter this episode directory. Add your API key to `.env` in your editor. Keep `.env` and local conversation data out of Git.

## Replay the first half

Use episode 2’s `chat` command to demonstrate a preference carried in conversation history:

```sh
cd ../02-conversation-history-context
npm run --silent chat -- --reset "What is the transcendantal argument for God? respond in one sentence."
npm run --silent chat -- "What is Nietzsche's 'herd vs high man'? respond in one sentence."
npm run --silent chat -- "What is the Riemann Hypothesis?"
npm run --silent chat -- "Why did you respond with one sentence?"
```

Set up episode 2’s `.env` first if you have not used it. In the recorded run, the third answer stayed short without repeating the length instruction. The model’s explanation of its behavior is generated commentary, not independent evidence of its internal reasoning. The `prompt` command from episode 1 is stateless and is not used for this comparison.

## Make the default explicit

Return to episode 3 and start with fresh history:

```sh
cd ../03-reusable-instructions
npm run --silent chat:instructions -- --reset "What is the Riemann Hypothesis?"
npm run --silent chat:instructions -- "What does git status do?"
npm run --silent chat:instructions -- "Explain git status in three short paragraphs."
npm run --silent chat:instructions -- "What does git diff do?"
```

The recorded results were one sentence, one sentence, three paragraphs, then one sentence. Your wording may differ; these runs demonstrate behavior rather than guaranteeing perfect compliance.

`chat.ts` adds the reusable string and includes it as `instructions` in every Responses API call, alongside `input`. History handling remains the same as episode 2: append the current question, save all returned context items after a successful completed answer, and print only answer text.

The three-paragraph request follows the exception explicitly allowed by the instruction. It is not evidence that a user request overrides every higher-priority instruction. Instructions are part of context; they do not replace conversation history or provide a security boundary by themselves.

## History and reset

This episode stores history in its own ignored `data/history.json`. To clear it without an API call:

```sh
npm run --silent chat:instructions -- --reset
```

`--reset` must come before a prompt. It clears conversation history, not the reusable instruction in the code. `CHAT_HISTORY_FILE` selects another local file. Use one call at a time per history file; this demo does not trim growing context or coordinate simultaneous writers.

## Troubleshooting

- Missing key: fill in `.env` and run from the episode directory.
- Unsupported TypeScript or Node options: use Node 24 or newer.
- Model access, rate or quota error: read the API error and check your account access/billing.
- Invalid history: preserve a copy if needed, then reset the conversation.

Next: structured outputs—request data in a format your application can use.

[Official prompting guide](https://developers.openai.com/api/docs/guides/prompt-engineering)
