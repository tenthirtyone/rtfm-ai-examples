# Build an Agent That Watches Your Topics

First implementation for [planned video #72](https://github.com/tenthirtyone/rtfm_ai/issues/72). This companion is ready to experiment with; its video and narration have not been produced.

A watchlist becomes a tool-driven investigation: discover candidates, fetch an original source, inspect prior findings, and save attributed observations. The source adapter uses fictional news and social exports in `fixtures/sources.json`. It makes no requests to news sites or social accounts.

## Follow along

Requires Node.js 24 or newer. No package installation is necessary.

```sh
cd playlists/personal-intelligence/episodes/01-watch-your-topics
npm run demo -- feed
npm run demo -- offline
cat data/findings.json
npm test
```

Compare the six raw feed entries with the two saved findings. Three outlets and a repost refer to one announcement. The original announcement corrects February 3 to February 10. The other topic has only a rumor and stays explicitly uncorroborated.

The offline mode uses **authored, scripted tool calls**, not recorded model decisions. It exercises the same tools and loop as the live mode so you can inspect the mechanics without credentials. Its successful result does not establish that a model will make those decisions.

Run `npm run demo -- offline` again to inspect prior findings: first-seen timestamps stay fixed and identical findings become `unchanged`. Delete only `data/findings.json` if you want a fresh demonstration. Files under `data/` are ignored by Git.

## Let a model choose the tools

```sh
cp .env.example .env
# Edit .env to set your API key and an accessible tool-capable model.
npm run demo -- --live
```

This makes paid OpenAI API requests. It still searches only the fictional fixture sources. The model chooses calls; the application validates arguments and saves the resulting report. The `.env.example` model matches the earlier series, and your account must have access to whichever model you select. Never commit `.env`.

The live client follows the [OpenAI function-calling flow](https://developers.openai.com/api/docs/guides/function-calling): return tool results linked to call IDs and retain prior output for the next request. Live requests were not run as part of this companion's verification; the HTTP boundary is covered with a fake transport.

## Inspect the implementation

- `agent.ts`: tools, runtime validation, call budget, attribution, findings, and coverage gaps.
- `model.ts`: optional Responses API client and clearly labeled scripted demonstration.
- `demo.ts`: CLI entry point and local saved report.
- `fixtures/sources.json`: watchlist, raw feed, source text, and original-source links.
- `agent.test.ts`: comparison, prior state, limits, rejected evidence, tool-result handoff, and client behavior.

The loop permits at most 16 tool executions and each live API request has a 45-second timeout. A stopped or incomplete run retains explicit coverage gaps. Read the tool trace to see what the model actually inspected.

This first lesson uses source IDs to identify stories; it does not solve semantic deduplication or prove that a summary follows from its citations. A primary-source label identifies provenance, not independent truth. The model must interpret corrections correctly. Findings are a single-run local snapshot; durable timelines, partial-run merging, source outages, and richer novelty judgments are later playlist work. Do not treat the offline comparison as verification of those future features.
