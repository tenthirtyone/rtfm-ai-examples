# Give the Model Local Context

Companion for [planned video #66](https://github.com/tenthirtyone/rtfm_ai/issues/66). Video production remains pending.

Supply the local category guide and compare the same ambiguous notes before and after adding that context.

## Replay the real runs

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/local-ai/episodes/06-use-a-category-guide
npm run demo
npm test
```

The demo reads **actual captured local-model responses**, reconstructs the exact requests from the current fixtures, revalidates the output and recomputes the scores. It makes no model call. A changed note, guide, model or generation setting fails exact-request matching instead of silently reusing an unrelated recording.

## Add the local rules

`fixtures/category-guide.md` defines this utility’s categories. A commitment with a named owner or deadline is an action. Documentation reading without a person or date is reference material. An uncommitted investigation is an idea. A fragment with insufficient intent is unsure.

The structured baseline does not receive this guide. The context run includes its exact text while preserving the model, generation settings, note set and output schema. Expected labels remain outside both requests.

Adding the guide changed “Read the API docs.” from action to reference, and “Blue notebook.” from reference to unsure. Accuracy on the seven authored cases moved from 4/7 to 6/7. “Tomorrow: look into retries.” remained incorrectly classified as idea despite the guide’s deadline rule. This real failure is retained, not replaced with a successful invented response.

## Run new local classifications

With Ollama running and `qwen3:8b` installed:

```sh
cp .env.example .env
npm run demo -- context --live
npm run demo -- context --live --note "Tomorrow: look into retries."
```

The first command evaluates the supplied notes; the second classifies a string literal from your CLI. Results are saved under ignored `data/context.json`. The helper validates the result before accepting it; invalid or truncated output fails the run. The JSON result includes a concise model-generated rationale, which is an explanation to review rather than independent evidence of correctness.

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
