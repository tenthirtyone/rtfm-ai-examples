# Get Structured Results

Companion for [planned video #65](https://github.com/tenthirtyone/rtfm_ai/issues/65). Video production remains pending.

Request a JSON schema and validate every returned field. Compare format validity with category correctness.

## Replay the real runs

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/local-ai/episodes/05-structured-classification
npm run demo
npm test
```

The demo reads **actual captured local-model responses**, reconstructs the exact requests from the current fixtures, revalidates the output and recomputes the scores. It makes no model call. A changed note, guide, model or generation setting fails exact-request matching instead of silently reusing an unrelated recording.

## Replace a label with a validated result

The request sends a JSON schema through Ollama’s `format` field. Each result must contain exactly `note_id`, `category`, `needs_review` and a nonempty `rationale`. The validator checks the original note ID, category enum, Boolean type, unexpected fields and the local invariant that unsure results require review. Fenced JSON and parseable objects with the wrong shape still fail.

The captured structured run passed validation for all seven notes but matched only four expected categories. The plain run matched three. This small comparison changes the output prompt and schema together; it does not establish a general quality gain from JSON. The main improvement is a validated interface. A schema cannot establish whether the chosen category is true.

## Run new local classifications

With Ollama running and `qwen3:8b` installed:

```sh
cp .env.example .env
npm run demo -- structured --live
npm run demo -- structured --live --note "Tomorrow: look into retries."
```

The first command evaluates the supplied notes; the second classifies a string literal from your CLI. Results are saved under ignored `data/structured.json`. The helper validates the result before accepting it; invalid or truncated output fails the run. The JSON result includes a concise model-generated rationale, which is an explanation to review rather than independent evidence of correctness.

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
