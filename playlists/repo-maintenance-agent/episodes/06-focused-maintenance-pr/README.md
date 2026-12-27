# Deliver a Focused Dependency Maintenance PR

Companion for [planned video #102](https://github.com/tenthirtyone/rtfm_ai/issues/102). Video production remains pending.

Complete the migration, reinstall the candidate from its lockfile in a fresh workspace, compare dependency graphs, and verify the original-version rollback separately. Prepare a focused patch and PR body with failures, successful checks, and rollback instructions.

## Run the lesson

Use Node.js 24, npm, and Git. The fixture targets Node 24 explicitly. From the examples repository root:

```sh
cd playlists/repo-maintenance-agent/episodes/06-focused-maintenance-pr
npm run demo -- handoff
npm test
```

The helper installs each temporary application with npm ci. Initial setup can download the pinned TypeScript 7.1.2 compiler and its platform packages from npm; model-offline mode does not mean the npm cache is populated. The formatter and its bundled transitive labels package are supplied as local tarballs. No fixture package is published to npm.

Inspect `data/handoff/report.json`, `upgrade.patch`, and `candidate/`. Reports preserve installed/final graphs, migration evidence, selection or deferral, each command and failure, and any clean-reinstall/rollback results. Generated artifacts are ignored by Git. Repeating a scenario overwrites its local output.

## The experiment

The fictional @rtfm-fixture/formatter 1.0.0 exports renderRows and represents null notes as empty fields. Version 2.0.0 exports createFormatter and defaults null notes to NULL. Its declarations cause a real TypeScript compile failure before the API migration; an unchanged runtime test detects the behavioral difference afterward. Version 3.0.0 declares Node >=26, outside this application’s supported runtime.

The installed graph includes @rtfm-fixture/labels 1.0.0 as a bundled transitive dependency. The application imports only the formatter directly. The catalog’s labels 1.1 proposal is intentionally unrelated to this maintenance objective; it is not installed. TypeScript is a pinned direct development dependency and is not upgraded.

Offline tool choices are **authored fixture decisions**, not recorded model output. Package installation, lockfile changes, TypeScript builds, test failures, clean verification, and patch application are real. Source for every fictional package and its migration guide is included.

## Try model-selected maintenance

```sh
cp .env.example .env
# Add your API key and accessible tool-capable model.
npm run demo -- handoff --live
```

The live path uses the OpenAI Responses API and can incur charges; it has not been verified against a paid request. The model chooses tools and bounded app.ts replacements. Tests and unrelated files are protected by scope and final comparison. Read-only scenarios reject changes. Temporary directories isolate file versions, not process permissions: model-written app code is compiled and tested locally in change-enabled modes. Use a disposable environment for untrusted model-written code.

## Inspect the files

- `fixtures/project/`: original application, tests, lockfile, and three local formatter tarballs.
- `fixtures/packages/`: actual fictional package source and declarations.
- `fixtures/guides/` and `fixtures/catalog.json`: authored migration rules, objective, and candidate metadata.
- `harness.ts`: real npm commands, fresh workspaces, graph snapshots, clean verification, rollback, and patch export.
- `agent.ts`: selection/deferral, migration tools, limits, and evidence-derived verification.
- `scenarios.ts`: authored model decisions for the comparisons.
- `model.ts`: optional Responses client and scripted substitute.
- `demo.ts`: saved evidence and PR preparation.
- `pack-fixtures.ts`: rebuild supplied local tarballs from their included source.
- `publish.ts`: explicit viewer-triggered PR creation; never invoked by a demo.

The `npm run pack:fixtures` command regenerates local archives if you deliberately edit their source. After such changes, regenerate the fixture lockfile with `npm install --ignore-scripts --no-audit --no-fund` inside `fixtures/project/`, then rerun all checks. Normal follow-along runs use the supplied archives and lockfile unchanged.

## Verification and limits

Expected failed child commands are part of the comparison. A successful demo process does not mean every intermediate check passed. The `verified` field becomes true only after clean candidate and original-version rollback checks pass, with the compiler, labels package, and protected tests unchanged. Partial lessons deliberately leave it false.

This is a bounded fictional maintenance scenario, not an updater for arbitrary registries or semver ranges. Runtime checks match the fixture’s explicit Node 24 support. A migration plan records source references and interpretation; tests establish the concrete behavior. Live model quality, real PR publication, and video production remain unverified. No commits, pushes, deployments, or PR creation occur in normal demos.

## Optional real PR handoff

Use a designated demo repository containing `fixtures/project/` at its root. Generate and review the patch and PR body, apply the patch to your branch, and reproduce from the lockfile:

```sh
# In the designated demo checkout, with the actual companion path:
git apply --check /path/to/this/lesson/data/handoff/upgrade.patch
git apply /path/to/this/lesson/data/handoff/upgrade.patch
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run smoke
npm run compatibility
```

Review, explicitly commit and push the branch when ready. Only then run the publishing helper with your repository and branch names. It creates a real PR using GitHub CLI authentication but does not commit or push.

```sh
# Back in this lesson directory:
node publish.ts OWNER/DEMO_REPO PUSHED_UPGRADE_BRANCH BASE_BRANCH data/handoff/pr-body.md
```

The generated body explains both failures and the complete migration. Rollback restores the original source, manifest and lockfile together before npm ci; the local experiment verified that combination in a separate fresh workspace. The helper is tested with a fake gh executable, so no real PR was created during verification.
