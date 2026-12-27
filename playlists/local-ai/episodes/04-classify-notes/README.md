# Give It a Useful Job

Companion for [planned video #64](https://github.com/tenthirtyone/rtfm_ai/issues/64). Video production remains pending.

Classify seven repeatable notes into action, reference, idea or unsure. Score the actual model output against an authored local policy.

## Replay the real runs

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/local-ai/episodes/04-classify-notes
npm run demo
npm test
```

The demo reads **actual captured local-model responses**, reconstructs the exact requests from the current fixtures, revalidates the output and recomputes the scores. It makes no model call. A changed note, guide, model or generation setting fails exact-request matching instead of silently reusing an unrelated recording.

## Begin with a fixed set of labels

The plain prompt requests exactly one of four labels. The parser accepts an exact label after trimming whitespace and rejects prose, unknown values or different casing. It does not search an explanation for a convenient word and pretend parsing succeeded.

The captured plain run produced seven valid labels but matched only three expected categories. A valid label is useful for the CLI contract; it does not prove that the note was classified correctly. `fixtures/notes.json` records each expected label and its basis. Those labels and scoring explanations are never sent to the model.

## Run new local classifications

With Ollama running and `qwen3:8b` installed:

```sh
cp .env.example .env
npm run demo -- plain --live
npm run demo -- plain --live --note "Tomorrow: look into retries."
```

The first command evaluates the supplied notes; the second classifies a string literal from your CLI. Results are saved under ignored `data/plain.json`. The helper validates the result before accepting it; invalid or truncated output fails the run. The JSON result includes a concise model-generated rationale, which is an explanation to review rather than independent evidence of correctness.

`npm run capture` executes all three modes and replaces `recordings/plain.json`, `structured.json` and `context.json` with new measured runs. Preserve the original captures if you need to compare changes. No hosted service or API key is used.

## Recorded results

| Request mode | Format-valid | Expected-category matches |
| --- | --- | --- |
| Plain label | 7/7 | 3/7 |
| JSON schema | 7/7 | 4/7 |
| JSON schema plus category guide | 7/7 | 6/7 |

These are seven authored demonstration cases, not an independent general benchmark. Some labels express local policy that a model cannot know before receiving the guide. The score therefore measures agreement with that policy, not universal note-classification quality. All outputs, including mistakes, are retained.

The tests verify that scoring expectations are excluded from model input. They also distinguish format validity from label correctness and reject incomplete or duplicate evaluation results. Passing tests verifies the helper and captures, not perfect model behavior.

## Runtime and reproducibility

Actual captures used the existing local Ollama runtime and `qwen3:8b` with thinking disabled, temperature 0, seed 7, context setting 4096 and output limit 192. Each capture saves the model digest, runtime version, actual response frames, timing and loaded-model/hardware snapshots. No model was installed and the service was not restarted or stopped.

Model and runtime changes can change results even with the same seed. Timings here are recorded observations, not a fair model-speed benchmark. The separate model comparison lesson addresses repeated trials and resource observations.

The client targets a loopback HTTP endpoint. Select a suitable installed local model through `.env` for live runs; the supplied replay recordings remain tied to their original request. A missing service, HTTP error, invalid response or truncated result is reported explicitly.

## Files

- `fixtures/notes.json`: repeatable notes, expected labels and scoring basis.
- `fixtures/category-guide.md`: authored local policy.
- `classify.ts`: prompt/schema construction, independent runtime validation and scoring.
- `client.ts` / `inspect.ts`: local generation and actual runtime observations.
- `capture.ts`: real inference capture for all modes.
- `demo.ts`: strict replay and live string-literal CLI.
- `classify.test.ts`: parser boundaries, JSON contract, scoring, context isolation and recorded-request consistency.

Reference: [Ollama’s generation API and format field](https://docs.ollama.com/api/generate). A schema constrains output shape; application validation and evaluation remain necessary.
