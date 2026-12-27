# Compare Two Models Fairly

Companion for [planned video #67](https://github.com/tenthirtyone/rtfm_ai/issues/67). Actual local inference is verified; video production remains pending.

Run the same notes-classification workload against two installed local models and compare label accuracy, request latency and loaded-model allocation.

## Replay the measured comparison

Requires Node.js 24 or newer. No npm dependencies or running model service are needed for replay.

```sh
cd playlists/local-ai/episodes/07-compare-two-models
npm run demo
npm test
```

`recordings/comparison.json` contains **actual local-model requests and responses**, runtime snapshots, separate warm-ups and two scored trials. Replay reconstructs expected requests, revalidates output, recomputes scores and rejects incomplete or mismatched captures. It does not present replay speed as model latency.

## Comparison design

- Seven authored notes, one category guide and one JSON schema for both models.
- Same temperature 0, disabled thinking, 4096-token context setting and 192-token output limit.
- Seed 7 for trial one and seed 8 for trial two, matched across models.
- One separate warm-up request per model, excluded from scored results.
- Alternate which model goes first for each case; reverse that order in the second trial.
- Execute requests sequentially, recording their actual completion times and post-request runtime observations.

Expected labels and scoring explanations remain outside the model prompt. The two models have different tokenizers and architectures, so equal configuration is an application-level comparison, not identical internal work. Prompt caches and shared-machine activity can still affect timing. Two trials are a demonstration, not a statistical performance study.

## Observed results

| Model | Valid outputs | Category matches | Median request latency | Loaded VRAM reported by Ollama |
| --- | --- | --- | --- | --- |
| `qwen3:8b` | 14/14 | 12/14 | about 565 ms | 5,586,592,726 bytes |
| `qwen3.5:9b-q4_K_M` | 14/14 | 12/14 | about 815 ms | 5,606,337,412 bytes |

Both models classified “Tomorrow: look into retries.” as idea in both trials, contrary to the supplied deadline rule. The error remains in the recordings. Switching models did not fix that case in these runs.

The resource column is the API’s loaded-model allocation after each request, not peak per-request memory, host RAM use, energy consumption or an independent GPU measurement. Model file sizes and loaded allocations are different measurements. Missing allocation data remains null, never zero. The full report retains every allocation observation, model digest, runtime version and host snapshot.

Latency is client wall time for completed responses, including any request-specific overhead. Server loading durations and output token counts remain available in the raw captures. Warm-ups are separate, and observed per-request loading durations were small; neither that nor the low run count proves a universally warm or isolated benchmark.

## Run a new comparison

With local Ollama already running and both models installed:

```sh
cp .env.example .env
npm run capture
# Or choose two installed local model names explicitly:
npm run capture -- MODEL_A MODEL_B
npm run demo
```

Capture overwrites `recordings/comparison.json` with newly measured data. It saves progress after every request and marks the file complete only after all planned trials finish. A model or format failure stays in the denominator as a failed case. Incomplete captures cannot be replayed as completed comparisons.

No model is pulled, removed or unloaded by this code. The verified run used the existing Ollama service without stopping or restarting it. Each model must fit the available hardware; the example does not manage concurrent unrelated workloads. Model calls have a 120-second timeout.

## Reading the evidence

Use per-case rows to decide what to investigate next. Here the accuracy tie and shared failure suggest reviewing the prompt/policy example before assuming a larger or different model will solve it. The latency observations describe this machine and workload only; they do not establish a general model ranking or hosted-versus-local conclusion.

The notes are a small authored teaching set already used to develop the utility. They are not held-out production data. The following lessons examine context cost, unavailable service handling and application-level local-versus-hosted evaluation.

## Files and verification

- `evaluate.ts`: paired requests, counterbalanced order, strict completeness checks and summary calculations.
- `capture.ts`: live warm-ups, sequential trials and actual resource observations.
- `demo.ts`: strict recorded replay.
- `classify.ts`, `client.ts`, `inspect.ts`: self-contained copies of the classification and local-runtime components.
- `fixtures/`: notes and category guide.
- `evaluate.test.ts`: matched settings, order balance, invalid study shapes, summaries, changed/missing/duplicate results, failed-output accounting and unknown resource values.

References: [Ollama generation settings](https://docs.ollama.com/api/generate) and [loaded-model inspection](https://docs.ollama.com/api/ps). Live captures and the replay tests provide separate evidence: tests check the harness, while captures record actual model behavior.
