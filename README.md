# RTFM AI — follow along

Commands, code, and instructions for the [RTFM AI YouTube channel](https://www.youtube.com/@RTFMAI).

Each episode is self-contained so you can use the version shown in that video as the series develops.

| Episode | Guide | What you build |
| --- | --- | --- |
| 01 — Prompt engineering with the OpenAI API | [Start here](episodes/01-prompt-engineering/README.md) | Send a curl request, extract answer text with TypeScript, and compare prompts and repeated runs. |
| 02 — Conversation history and context | [Start here](episodes/02-conversation-history-context/README.md) | Save earlier turns, send them with follow-up questions, and reset the conversation. |
| 03 — Reusable instructions | [Start here](episodes/03-reusable-instructions/README.md) | Set a one-sentence default, allow explicit exceptions, and keep instructions separate from user input. |
| 04 — Structured outputs | [Start here](episodes/04-structured-outputs/README.md) | Request a JSON schema, validate the answer, and display named fields. |
| 05 — Grounding in files | [Start here](episodes/05-grounding-in-files/README.md) | Supply project files and inspect source-grounded answers. |
| 06 — Retrieval | [Start here](episodes/06-retrieval/README.md) | Select relevant context and handle no-match cases. |
| 07 — Tool use | [Start here](episodes/07-tool-use/README.md) | Connect a model tool request to a validated local lookup. |
| 08 — Build a small agent loop | [Start here](episodes/08-agent-loop/README.md) | Run dependent tool calls with explicit stopping conditions. |
| 09 — Test your AI changes | [Start here](episodes/09-evaluations/README.md) | Compare tool budgets against a small, repeatable evaluation set. |
| 10 — Streaming, errors and usage | [Start here](episodes/10-cli-usability/README.md) | Stream an answer preview, report failures, and count task usage. |

Episode 1's video and the series playlist are awaiting publication. Their direct links will be added here when available; for now, visit the channel above.

## Quick start

You need Node.js 24 or newer, npm, Git, curl, and an OpenAI API key with access to the model used in the demo. API requests can incur usage charges.

```sh
git clone https://github.com/tenthirtyone/rtfm-ai-examples.git
cd rtfm-ai-examples/episodes/01-prompt-engineering
cp .env.example .env
```

Add your key to `.env` in your editor, then run:

```sh
npm run --silent prompt -- "Explain prompt engineering in two sentences."
```

The helper has no package dependencies; Node 24 runs its TypeScript directly. The episode guide covers the initial curl request, the returned JSON, troubleshooting, and what to try next.

Keep `.env` local. Only the empty `.env.example` belongs in Git. This repo contains the viewer examples, not channel recordings or production assets.
