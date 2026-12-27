# See What Longer Context Costs

Companion for [planned video #68](https://github.com/tenthirtyone/rtfm_ai/issues/68). Real local inference is verified; video production remains pending.

Increase input length while keeping the classification task, model, output contract and context-window setting fixed. Measure latency and loaded allocation rather than assuming both must grow together.

## Replay the measured experiment

Requires Node.js 24 or newer. No npm dependencies or model service are needed for replay.

```sh
cd playlists/local-ai/episodes/08-measure-context-costs
npm run demo
npm test
```

`recordings/context-costs.json` contains actual local-model requests, responses, timing counters and before/after runtime snapshots. Replay reconstructs each request and recomputes the summary. Missing trials, changed settings and stale fixtures cannot silently produce a completed comparison.

## Study design

The same note, “Fix the broken login button before Friday,” is classified with the same local category guide and JSON schema. Add 0, 32 or 96 explicitly unrelated archive lines to the supplied context. The first trial runs short to long; the second reverses that order. A separate warm-up is excluded.

Both trials use `qwen3:8b`, disabled thinking, temperature 0, a 4096-token context setting and output limit 192. Seeds are 7 and 8 for the two trials, fixed across input sizes within each trial. The expected action label is used only for scoring, not sent as the answer.

This varies actual input length, not the configured context-window capacity. Changing both at once would make memory and latency changes harder to interpret.

## Actual observations

| Added archive lines | Input bytes | Reported prompt tokens | Trial 1 total | Trial 2 total |
| --- | --- | --- | --- | --- |
| 0 | 1,050 | 227 | 544 ms | 556 ms |
| 32 | 3,453 | 773 | 621 ms | 624 ms |
| 96 | 8,125 | 1,861 | 688 ms | 584 ms |

All six classifications matched action. Ollama reported **5,586,592,726 bytes of loaded VRAM in every observation**, with a 4096-token context setting. The experiment therefore does not show that loaded allocation grows with these input sizes.

Reported prompt-evaluation time rose from about 13 ms to 124 ms in the first trial, but the reversed trial reported roughly 12–20 ms. Cache reuse, order and shared-host activity may affect these measurements. The capture does not isolate their individual causes. Total request time also includes generation and request overhead; longer output can affect it independently of input length.

A fixed allocation can accommodate multiple input lengths without an observable allocation change. This API snapshot is not instantaneous usage, peak memory, energy consumption or a general model-memory formula. It does not predict what happens when increasing the configured context capacity.

## Run new measurements

With local Ollama already running and the selected model installed:

```sh
cp .env.example .env
npm run capture
npm run demo
```

Capture replaces `recordings/context-costs.json` with new real measurements. It saves progress after each request and marks the study complete only after all six planned requests finish. Model errors remain failed observations. The existing service is not stopped or restarted, and no model is pulled or removed.

The verified run used the existing local runtime and installed `qwen3:8b`; exact runtime version, model digest, hardware snapshots and response frames are retained. Results can change with the model, runtime, machine activity and caches.

## Interpreting token and memory evidence

`promptTokens` comes from the runtime’s response counter, not a word-count estimate. `promptFitsBudget` checks whether that observed count plus the configured output allowance fits the requested context capacity. It is a budget check on reported counters, not an independent tokenizer or proof of every server truncation behavior.

Missing counters and absent loaded-model observations remain null. No zero-memory or zero-latency claim is inferred from missing data. The small inputs used here stayed below the observed budget; the example does not intentionally overflow the context window.

The archive lines are irrelevant padding. This tests one form of context growth, not the value of adding relevant evidence or a general quality-versus-context relationship. Six observations do not establish a scaling law or reliable benchmark ranking.

## Files and tests

- `context.ts`: controlled request construction, reversed trial order and summaries.
- `capture.ts`: warm-up and actual measured runs.
- `demo.ts`: strict offline replay.
- `classify.ts`, `client.ts`, `inspect.ts`: self-contained classification and local-runtime helpers.
- `fixtures/`: the same note set and guide used in prior lessons; this experiment selects one fixed task explicitly.
- `context.test.ts`: fixed settings, growing input size, matched trials, captured-summary reconstruction, invalid comparisons, unknown measurements and failed-output accounting.

References: [Ollama generation](https://docs.ollama.com/api/generate) and [loaded-model inspection](https://docs.ollama.com/api/ps). The following companion handles an unavailable local service without disguising the failure as an empty answer.
