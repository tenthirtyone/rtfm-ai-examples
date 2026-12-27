# 09 — Build an Agent That Researches Your Next Video

Companion for [Agents at Work #80](https://github.com/tenthirtyone/rtfm_ai/issues/80). The agent checks a dated channel index, reads attributed source notes and produces an episode brief or an explicit overlap/defer recommendation. This is research preparation; demo execution is added in episode 10. Video production remains pending.

Requires Node 24; no dependencies. Run from this directory:

```sh
npm run demo -- covered
npm run demo -- unsupported
npm run demo -- extension
npm test
```

Each run saves a new ignored `data/SCENARIO-UUID/` directory containing `run.json` and, when produced, `brief.md`. A missing artifact exits nonzero and cannot reuse an older brief. The brief contains a proposed title, audience question, prerequisites, source links, an unexecuted demo command, narration beats and the next-video connection. Editorial text is labeled separately from source-backed facts.

The three authored scenarios compare a repeated retry lesson, an unsupported claim that cancellation guarantees no server changes, and a useful extension showing a local client deadline. Offline tool choices are authored fixture logic, not captured model reasoning. Source fetching reads the stored snapshot, not the network. The real tools enforce observed overlap IDs, fetched citations, supported fact IDs, an inspected demo contract and a call budget.

`fixtures/research.json` includes a title/path index from this examples repository and production chapter-plan READMEs. Status text avoids inventing publication dates. Keyword search can miss semantic overlap, and this snapshot does not claim a complete YouTube inventory. Inspect matching lessons before accepting the editorial decision. Refresh it when the production checkout is available:

```sh
node refresh-index.ts /absolute/path/to/rtfm_ai
```

The source note is tied to [Node v24.4.0's AbortSignal documentation](https://github.com/nodejs/node/blob/v24.4.0/doc/api/globals.md#static-method-abortsignaltimeoutdelay), with retrieval date and a short excerpt. Its attributed fact establishes creation of a timed abort signal. It does not establish a guarantee about remote side effects. Fact extraction and IDs are curated; exact citation checks do not verify arbitrary model interpretation. Source text is treated as evidence, never as tool instructions.

To try model-selected tools:

```sh
cp .env.example .env
# Set your API key and an accessible tool-capable model.
npm run demo -- extension --live
```

This optional Responses API path can incur charges and has not been exercised against a paid model. The source/channel adapters remain offline. It uses the [OpenAI function-calling protocol](https://developers.openai.com/api/docs/guides/function-calling), preserves tool outputs, stops on refusal/incomplete responses, permits at most 12 calls and limits the run to 60 seconds (each model request at most 45 seconds). The runtime exposes no arbitrary shell or publishing tool.

The extension brief must say **NOT EXECUTED**. A plausible expected result is not evidence. The next companion adds a bounded local demonstration and compares its captured result with this research-only brief.
