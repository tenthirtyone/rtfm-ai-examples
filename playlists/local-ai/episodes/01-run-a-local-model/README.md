# Run Your First Local Model

Companion for [planned video #61](https://github.com/tenthirtyone/rtfm_ai/issues/61). Video production remains pending.

Send a real terminal request and inspect the installed model, loaded model allocation and Ollama process.

## Replay the verified example

Requires Node.js 24 or newer. No npm dependencies are needed. From the examples repository root:

```sh
cd playlists/local-ai/episodes/01-run-a-local-model
npm run demo
npm test
```

The demo reads **actual captured local-model responses**, not authored model output. It does not require Ollama and does not call a hosted provider. Saved timing is the original measurement, never the time taken to replay the file.

## Make the terminal request

With Ollama already serving locally and the selected model installed:

```sh
ollama list
curl --fail-with-body --silent --show-error --max-time 120 \
  http://127.0.0.1:11434/api/generate \
  -H 'Content-Type: application/json' \
  --data-binary @recordings/curl-request.json
ollama ps
npm run inspect
```

The request specifies the installed `qwen3:8b` model, a two-sentence prompt, disabled thinking, no streaming, and explicit generation settings. The saved curl request was executed against local Ollama. `curl-response.json` contains its actual response; `curl-transfer.json` contains measured transfer timing. HTTP time to first byte is not necessarily time to first generated token.

`inspect` reads runtime version, installed model identity and loaded-model allocation. On this Linux host it also records the Ollama process table, CPU/memory and optional NVIDIA GPU data. Missing platform tools produce null observations, not invented resource values.

## Runtime and model used

Verification used existing Ollama 0.40.17 with `qwen3:8b`, Q4_K_M, on an Intel i9-12900K host with an NVIDIA RTX 4090 and approximately 128 GiB RAM. Exact model digest, size, loaded allocation and timestamped host snapshots are in the recordings. Before the first request no model was loaded; later requests reused it. No model was downloaded and the existing service was not restarted or stopped.

Use `ollama list` and hardware inspection to select a model that fits your own machine. If Ollama is absent, follow its [official setup documentation](https://docs.ollama.com/quickstart). These commands assume you have started it and installed your chosen model. Change `OLLAMA_MODEL` in `.env` for live CLI requests; recorded replay still requires the original model and settings. The curl request file contains its own explicit model field.

The request uses temperature 0, seed 7, a 4096-token context setting and a 128-token output limit. It sets `think: false` for this supported model. Matching settings improves repeatability but does not guarantee identical output across model/runtime/hardware versions.

## Evidence and limitations

`recordings/plain.json` and `stream.json` contain the warm requests, complete response frames, server counters, measured client times and before/after runtime snapshots. `initial-load.json` preserves the earlier load-inclusive request. `curl-*` files preserve the terminal request, response and runtime inspection. `capture.ts` can replace the two warm recordings with newly measured runs; do not label those as the original captures.

Generated model text is not verified advice. In particular, the sample’s claim that local inference is faster is not universally true. Runtime allocation and host memory snapshots are not peak per-request memory measurements. A local API endpoint does not establish every privacy property of a deployment; this helper targets a loopback Ollama server and the selected locally installed model.

## Files and tests

- `client.ts`: explicit request settings, loopback endpoint validation, generation and NDJSON parsing.
- `prompt.ts`: CLI, strict recorded replay and saved live results.
- `inspect.ts`: actual runtime/model/hardware observations.
- `capture.ts`: reproducible live response capture.
- `demo.ts`: episode-focused replay.
- `client.test.ts`: stream boundaries, UTF-8, callback timing, errors, incomplete output and captured-data consistency.

The tests use synthetic transport fragments only to exercise parsing and failures; they are not model-quality or performance measurements. Live inference was separately executed and captured. No hosted API key is needed.

References checked during implementation: [Ollama generation](https://docs.ollama.com/api/generate), [streaming format](https://docs.ollama.com/api/streaming), and [running-model inspection](https://docs.ollama.com/api/ps).
