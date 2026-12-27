# Test Whether the Recent Deployment Caused the Failure

Companion implementation for [planned video #115](https://github.com/tenthirtyone/rtfm_ai/issues/115). Video production remains pending.

Compare two incidents. In the first, a separate worker using the previous configuration restores the original journey. In the second, the dependency is unavailable and both configurations fail. Preserve that contrary evidence rather than blaming the latest deployment from timing alone.

## Run the lesson

Requires Node.js 24 or newer. No npm dependencies are needed. From the examples repository root:

```sh
cd playlists/incident-agent/episodes/03-test-the-deployment-hypothesis
npm run demo -- correlation
npm test
```

Inspect `data/correlation/<case>/incident.md` and `report.json`. The Markdown includes the symptom, diagnosis, status, uncertainty, proposed follow-up, and timeline. The JSON preserves event IDs, arguments, real HTTP responses, actions, observation windows, and before/after configuration. Generated files remain local and ignored by Git.

Each case starts fresh. The helper owns its temporary checkout worker, loopback dependency server, and temporary configuration files. It closes its processes and removes those temporary files afterward. It does not attach to or restart existing services. Repeating a scenario overwrites only its own saved artifacts.

## What executes

Offline decisions are **authored demonstrations**, not captured model decisions. HTTP requests, worker processes, restarts, configuration changes, timestamps, liveness checks, memory observations, and checkout failures execute for real. The alert and deployment metadata are controlled fixture records.

The current checkout configuration calls /inventory-v2, which the available dependency does not serve. The previous configuration calls /inventory. In the dependency-outage case, either path fails because the upstream service returns 503. A previous-config probe starts a separate worker against the same dependency and leaves the active configuration unchanged.

The recovery scenario first restarts the owned worker without changing persistent configuration, demonstrating why restart does not repair the defect. The rollback runbook changes only the checkout configuration and starts a new owned worker. The unrelated catalog configuration remains unchanged. The fixture exposes no arbitrary service-name, shell, or host-management tool.

## Observation window

Recovery requires three successful original checkout requests at the current configuration revision, separated by 50 ms pauses. The short window keeps the example fast; it is not a production SLO or proof of lasting reliability. The recurrence fixture deliberately makes the dependency unavailable after the first observation sample. Subsequent failures keep the incident open and trigger further dependency investigation.

Process health is separate: /health can return 200 while /checkout returns 503. A successful action receipt alone cannot close the incident. The timeline records tool-completion timestamps and nested request start/finish timestamps, not an invented retrospective narrative.

## Try model-selected diagnostics

```sh
cp .env.example .env
# Set your own API key and an accessible tool-capable model.
npm run demo -- correlation --live
```

The optional live mode invokes the OpenAI Responses API and can incur charges. It has not been verified with a paid request. The model still operates only on this newly created local fixture. Investigation-only modes reject recovery actions. A rollback requires the controlled comparison to support the configuration diagnosis, and at most two recovery actions are allowed.

## Read the implementation

- `worker.ts`: the checkout service, real upstream HTTP request, liveness and request logs.
- `service.ts`: isolated lifecycle, dependency fault scenarios, prior-config probe, runbooks, and observation window.
- `fixtures/runbooks.json`: current/previous paths and narrowly scoped actions.
- `agent.ts`: tool contracts, cited evidence, diagnosis gates, action scope and computed incident status.
- `scenarios.ts`: explicit authored offline investigative sequences.
- `model.ts`: optional live client and scripted substitute.
- `demo.ts`: saved timeline and report.
- `agent.test.ts`: actual symptom, diagnostics, causal comparison, ineffective restart, supported rollback, recurrence, scope, citations and recovery requirements.

## Limits

The controlled comparison supports a cause within this small fixture; it is not a general causal-inference system for production incidents. The dependency-outage case records an observed unavailable dependency without claiming to know why it failed. Model-written interpretations and proposed prevention work stay separate from captured evidence. No follow-up is executed automatically.

The loop permits at most 24 tool calls. HTTP requests and worker startup have bounded timeouts; live model requests time out after 45 seconds. If no report is saved, the CLI exits nonzero and records the stop reason in JSON. Live model reliability, production integrations, and video production remain unverified.
