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

## More video companions

The original ten lessons above retain their existing paths. These four series add 40 self-contained companions with source, fixtures, recorded API responses where used, and follow-along commands:

- [Context Engineering](playlists/context-engineering/README.md) — 10 lessons
- [MCP by Building](playlists/mcp-by-building/README.md) — 10 lessons
- [Reliable AI Automation](playlists/reliable-ai-automation/README.md) — 10 lessons
- [Coding with Codex](playlists/coding-with-codex/README.md) — 10 lessons

These guides match the produced review videos; publication links are not yet available. Exact recorded requests in these four series run without an API key. See each lesson for setup and limitations.

## Planned lessons in progress

- [Build Your Personal Intelligence Agent](playlists/personal-intelligence/README.md) — six companion lessons implemented with fictional sources, offline demonstrations, and an optional live-model mode; video production is pending.

- [Build an Agent That Fixes Failed Builds](playlists/ci-repair-agent/README.md) — six local companion lessons; live model, real PR/CI, and video production remain unverified.

- [Build a Support Agent That Resolves Requests](playlists/support-resolution-agent/README.md) — six local companion lessons with fictional accounts and real HTTP checks; live model and video production remain unverified.

- [Build an Agent That Keeps Documentation Accurate](playlists/documentation-agent/README.md) — six local companion lessons with executable documentation checks; live model, real PR, and video production remain unverified.

- [Build an Agent That Maintains Your Repo](playlists/repo-maintenance-agent/README.md) — six companions with real fixture-package migrations and compatibility checks; live model, real PR, and video production remain unverified.

- [Build an Agent That Investigates Incidents](playlists/incident-agent/README.md) — six local companions with controlled service failures and observed recovery; live model and video production remain unverified.

- [Build an Agent That Cleans Up Data](playlists/data-cleanup-agent/README.md) — six local companions with traceable CSV transformations and reconciliation; live model and video production remain unverified.

- [Build an Agent That Tests Your Website](playlists/website-testing-agent/README.md) — six companions with real Chromium journeys, saved evidence and replay verification; live model and video production remain unverified.

- [Create an Agent to Run Your Twitter/X Account](playlists/twitter-account-agent/README.md) — eight companions cover account setup, drafts, publishing, threads, conversations, results and source corrections. Live account/model runs and video production remain unverified.

- [Local AI: Run It, Measure It, Decide](playlists/local-ai/README.md) — ten companions cover local inference, classification, comparisons, context costs, service failures and a local/hosted evaluator. Real local captures are included; the paired hosted run and video production remain unverified.

- [Build an Agent That Runs Your Lab](playlists/lab-agent/README.md) — twelve companions cover bootstrap, Redis/PostgreSQL delivery, recovery, lifecycle operations, evaluations and service operation, with local integration evidence; systemd deployment and live lab verification remain.

- [Agents at Work](playlists/agents-at-work/README.md) — links the eight shared workflow lessons and adds source-backed video research and verified local demonstrations. Optional live model runs and video production remain unverified.
