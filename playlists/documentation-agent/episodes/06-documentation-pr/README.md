# Submit a Documentation PR with Executable Evidence

Companion implementation for [planned video #112](https://github.com/tenthirtyone/rtfm_ai/issues/112). Video production remains pending.

Combine the focused corrections, rerun all affected examples, verify local references and unchanged application code, and export a documentation-only patch plus PR body. Publishing requires an explicit viewer command and an already pushed branch.

## Run the lesson

Requires Node.js 24 or newer and Git. No npm dependencies are needed. From the examples repository root:

```sh
cd playlists/documentation-agent/episodes/06-documentation-pr
npm run demo -- handoff
npm test
```

Inspect `data/handoff/report.json`, `documentation.patch`, and `candidate/`. The report retains every command, setup mode, exit code, stdout/stderr, expected-output comparison, tool result, and conclusion. Generated outputs are ignored by Git. Repeating a scenario replaces its local artifacts.

Expected failing examples are part of the demonstration. The driver completing with exit zero does not mean every example passed. Inspect individual exits and `matchesExpected`. `verified` means all local examples, repository references, and unchanged-code checks passed; it never establishes external URL availability. Partial lessons deliberately leave that aggregate flag false.

## What executes

Offline decisions are **authored demonstrations**, not recorded model sessions. The TypeScript CLI commands, filesystem setup, output comparisons, local reference checks, and patches execute for real. The change metadata is an authored drift fixture, not a commit from a real project.

The application code is current. Documentation inside `fixtures/project/docs/` intentionally starts with an obsolete option, incorrect explanatory prose, missing setup, and broken references. Each run copies the fixture to a temporary workspace. Each example then gets its own fresh workspace, so an existing local workspace.json cannot silently make a test pass.

The runner supports this fixture’s exact `node tools/list.ts --OPTION STATUS` command form. For documented setup it interprets the fenced `cp workspace.example.json workspace.json` step as a filesystem copy. It does not execute arbitrary shell snippets or implement a general Markdown execution engine. Local function references are checked against an exported symbol and line anchor; the example is not a general TypeScript or Markdown parser.

## Try model-selected tool calls

```sh
cp .env.example .env
# Set your own API key and accessible tool-capable model.
npm run demo -- handoff --live
```

This invokes the OpenAI Responses API and can incur charges. It is implemented but has not been verified with a paid API request. The model can select tools and propose bounded documentation replacements. It cannot modify application files, remove examples, or alter their expected JSON. Read-only modes reject edits. A later edit invalidates any previous verification result.

## Read the implementation

- `fixtures/project/`: current CLI and deliberately stale documentation.
- `fixtures/change.json`: explicit authored change metadata and simulated external timeout.
- `harness.ts`: extraction, fresh-workspace commands, output comparisons, references, and exportable diff.
- `agent.ts`: tool loop, edit scope, protected expected results, and verification.
- `scenarios.ts`: authored offline comparisons.
- `model.ts`: optional live Responses client and scripted substitute.
- `demo.ts`: saved evidence and handoff artifacts.
- `publish.ts`: opt-in PR creation, never called by the demos.
- `agent.test.ts`: real before/after reproduction, missing setup, references, scope, patch application, stale verification, and mocked PR arguments.

## Limits

The scanner knows this fixture’s option rename and file layout. It does not discover arbitrary semantic documentation drift. Exact output checks establish these examples; they do not prove every prose statement or a model-written conclusion. Expected results are protected from editing, and a valid neighboring example remains in the checks.

The external status-page timeout is explicitly simulated. No external page is fetched, and an unavailable service is not labeled a broken repository reference. Real PR creation, live model behavior, and video production remain unverified. The loop has a 24-call limit; child commands time out after 10 seconds and live model requests after 45 seconds. Temporary workspaces are removed after runs.

## Optional real PR

Use a dedicated demo repository containing the fixture project at its root. Generate and review the patch and PR body first. Apply the patch to your own branch in that repository, run its examples from a clean environment, review the diff, and explicitly commit/push when ready.

```sh
# In the designated demo checkout; substitute the actual companion path:
git apply --check /path/to/this/lesson/data/handoff/documentation.patch
git apply /path/to/this/lesson/data/handoff/documentation.patch
cp workspace.example.json workspace.json
node tools/list.ts --status open
node tools/list.ts --status closed
```

The following helper creates a real PR only when you run it. Replace every placeholder and supply an already pushed branch. It uses GitHub CLI authentication; it does not commit or push.

```sh
# Back in the lesson directory:
node publish.ts OWNER/DEMO_REPO PUSHED_DOCS_BRANCH BASE_BRANCH data/handoff/pr-body.md
```

For a real project, replace the authored change reference in the PR body with the actual source-change commit and include the relevant captured command evidence. The local helper was tested with a fake gh executable; no PR was created during companion verification.
