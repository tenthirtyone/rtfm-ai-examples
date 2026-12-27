# Local or hosted? Use the evidence

Companion to [video issue #70](https://github.com/tenthirtyone/rtfm_ai/issues/70). Both adapters and shared evaluation are implemented and tested. A real paired hosted run and video production remain pending.

## Start without credentials

Use Node 24 or newer. There are no package dependencies.

```sh
npm run demo
npm test
```

The included replay reuses the actual `qwen3:8b` measurements from episode 07: 12 correct classifications in 14 attempts. All hosted rows are explicitly **unmeasured**. This is a local baseline, not evidence that one provider beats another. Synthetic HTTP responses in the tests verify code paths, not model quality.

## Run the same application evaluation on both

Start Ollama with an installed `qwen3:8b` model, then configure your own OpenAI credentials and a model supporting Responses JSON-schema output:

```sh
cp .env.example .env
# Edit .env: OPENAI_API_KEY and OPENAI_MODEL are required.
npm run capture -- --live
```

This command sends the seven included fictional notes and category guide to OpenAI twice each: **14 paid hosted requests plus 14 local requests**. There are no automatic retries. `.env` and generated `data/` captures are ignored by Git. The script prints the resulting filename. Replay it without sending more requests:

```sh
node demo.ts data/comparison-REPLACE-WITH-TIMESTAMP.json
```

Use the model ID available to your account; no model is selected automatically. Credentials are sent only to the fixed OpenAI API endpoint and are not included in captures. Captures contain prompts and responses, so review them before sharing if you replace these fictional notes with your own data.

The runner checkpoints after each request. An interrupted run remains incomplete. HTTP failures, refusals, malformed JSON, truncation and application validation failures stay visible. Missing rows produce no accuracy percentage for that provider. Once all attempts exist, failures count as incorrect in the full denominator. `comparisonComplete` means all planned attempts were recorded, not that they succeeded or that a winner was established.

## What is held constant

Both adapters receive the exact same classification prompt, note, category guide and JSON schema. Expected labels and grading explanations are excluded from model inputs. Both outputs pass through the same business-rule validator and exact-category scoring. Two trials alternate provider order across cases and trials.

These are application-level comparisons. Runtime settings are deliberately visible rather than presented as equivalent:

| Setting | Local | Hosted |
| --- | --- | --- |
| Model | `OLLAMA_MODEL`, default `qwen3:8b` | Required `OPENAI_MODEL` |
| Context | 4096-token configured window | Provider/model context handling |
| Output limit | 192 generated tokens | 2048 output tokens, allowing room for model reasoning if used |
| Decoding | Temperature 0, seeds 7 and 8, thinking disabled | Model defaults; no unsupported sampling settings assumed |
| Structured output | Ollama `format` JSON schema | Responses `text.format` strict JSON schema |
| Timeout | 120 seconds | 120 seconds |
| Measurement | Client wall time; local runtime snapshot | Client wall time and returned usage |

Do not equate the token limits or token counts across different tokenizers and reasoning behavior. There are no explicit warm-ups in a fresh paired capture; local loading, remote/network delay, caches and shared host load can affect results. The included older baseline was warm and is not a matched timing comparison. Raw requests and responses preserve the actual settings and available usage information.

## Read the result

First compare valid outputs, correct classifications and failure rows. Then inspect timing, individual runs and usage. `medianAttemptLatencyMs` includes failed attempts; a fast error is not a fast correct answer. Local runtime snapshots show loaded allocation after a request, not per-request peak memory or energy. The hosted provider's server hardware is not measured.

No monetary total is fabricated. Local cost requires electricity, hardware and operations assumptions. Hosted cost requires current pricing for the exact model and the returned usage breakdown, including caching where relevant. Neither cost is treated as zero. For privacy, the configured local endpoint is loopback; the hosted adapter sends its prompt to OpenAI. Consider service availability and offline needs alongside quality and cost.

This tiny authored set demonstrates a decision process. Expand it with representative held-out notes, repeat on your actual hardware and network, and examine errors before choosing a provider. No general winner is claimed.

Implementation references, checked December 24, 2026: [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [Ollama generation](https://docs.ollama.com/api/generate).
