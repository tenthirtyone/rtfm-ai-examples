# Inspect Account State Before Promising a Fix

Companion implementation for [planned video #103](https://github.com/tenthirtyone/rtfm_ai/issues/103). Video production remains pending.

Compare the customer’s billing suspicion with the actual scoped account lookup: the entitlement is active, but membership is missing. The original workspace-page journey reproduces the failure. No mutation runs in this scenario. A second ticket lacks identity and receives a focused question.

## Run the comparison

Requires Node.js 24 or newer. No package installation is necessary. From the examples repository root:

```sh
cd playlists/support-resolution-agent/episodes/03-inspect-account-state
npm run demo -- inspect
npm test
```

Open `data/inspect/<ticket-id>/draft.md`, `report.json`, and `state.json`. The Markdown draft is customer-facing wording plus a labeled internal diagnosis. The JSON report includes tool arguments/results, account observations, action receipts, and access checks. The state file compares accounts before and after the run.

Every case starts a fresh local service with the fictional fixture data; one case does not carry mutations into another. Repeating a scenario overwrites its own local artifacts. The service listens on a temporary loopback port and closes when the case finishes. No customer account or external support system is accessed.

## What is real, and what is scripted

Offline tool decisions are **authored demonstrations**, not recorded model output. The local HTTP requests, state changes, validation, saved drafts, and tests execute for real. The documentation and accounts in `fixtures/support.json` are fictional; `.example` evidence URLs are attribution labels and are not fetched.

The six companion folders include the complete series helper to remain self-contained. The command above selects this lesson’s comparison.

## Let a model choose the tools

```sh
cp .env.example .env
# Edit .env with your own key and accessible tool-capable model.
npm run demo -- inspect --live
```

The optional live mode calls the OpenAI Responses API and can incur charges. It is implemented but has not been verified with a paid API run. The model still operates only on the fictional local service. All replies remain local drafts; there is no send-message tool. Investigation modes reject mutation attempts.

## Inspect the implementation

- `service.ts`: real local HTTP endpoints for scoped account state, service state, membership repair, and the original workspace-page check.
- `agent.ts`: tool loop, exact retrieved evidence, mutation prerequisites, fresh-check requirement, and case records.
- `scenarios.ts`: authored offline investigative paths and expected outcomes.
- `model.ts`: optional live Responses client and explicit scripted substitute.
- `fixtures/support.json`: tickets, accounts, documentation, known issue, and possible duplicate.
- `demo.ts`: local service lifecycle and saved draft/report/state.
- `agent.test.ts`: distinct paths, account isolation, mutation without resolution, persistent failure, evidence rejection, budget, and service constraints.

## Reading the evidence

The customer report is kept separate from account observations. A successful membership action produces a receipt, not a resolved status. Resolution requires a successful check of the original workspace-page journey at the action’s current revision. If SSO remains blocked, that observation supports identity-team escalation. Missing entitlement or identity does not cause the agent to invent an account or grant a subscription.

Retrieved documents and possible duplicates are linked in the case record. Duplicate matches remain possible duplicates; an error-code match does not prove identical root cause. The application generates status wording from observations and uses exact retrieved text for documented answers. Model-written diagnosis remains explicitly labeled as interpretation; the example does not prove arbitrary natural-language conclusions are correct.

## Limits

Trusted ticket fixtures supply account identity. This local service is not a production authentication or authorization implementation. It demonstrates one narrowly permitted membership correction, not general account administration, billing changes, or SSO repair. Receipts and revision checks are scoped to one local service instance; distributed persistence and concurrency are outside this lesson.

The loop allows at most 16 tool calls. Local HTTP calls time out after five seconds, and live model requests after 45 seconds. If the agent does not save a case, the CLI reports the stop reason and exits nonzero. Tests exercise the mechanics with authored decisions, not model reliability.
