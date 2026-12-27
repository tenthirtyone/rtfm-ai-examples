# Handle Incoming Mentions with Useful Replies

Companion for [planned video #136](https://github.com/tenthirtyone/rtfm_ai/issues/136). Live account/model execution and video production remain unverified.

## Run locally

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/twitter-account-agent/episodes/06-handle-incoming-conversations
npm run demo
npm test
```

Inspect `data/offline/report.json`. The default decisions and input data are **authored teaching fixtures**, not captured X conversations or account analytics. Computation, retrieval, tool validation and report generation execute locally. Generated outputs and `.env` remain ignored by Git.

Optional model-selected tool calls:

```sh
cp .env.example .env
# Set OPENAI_API_KEY and an accessible OPENAI_MODEL.
npm run demo -- --live-model
```

This sends the fictional input and tool results to the OpenAI Responses API and may incur charges. It does not enable X writes. Model calls time out after 45 seconds. Reports clearly label this mode. No live model request was made during implementation.

## What the conversation demonstration shows

The five supplied conversations produce one source-backed reply draft, one handoff asking for context, and three no-response decisions. The genuine question asks why the reusable-instructions demo gave a longer answer. The source guide explains the explicitly allowed exception; the draft does not claim user prompts override every higher-priority instruction.

The unclear request does not identify an environment or expected behavior. The other cases are an unmentioned conversation, an opted-out author and a removed post. Already-handled messages are also ineligible. These decisions depend on explicit fixture metadata, not guesses from account follows or bare text containing a handle.

Eligibility has two parts: conversation eligibility and operational eligibility. The fixture has no recorded written X approval and no verified reply capability, so even a relevant reply remains a draft. The helper has no sending tool. It does not treat a successful account lookup or a configured permission as proof of reply eligibility.

Current references, checked December 24, 2026: [X automation rules](https://help.x.com/en/rules-and-policies/x-automation) require prior written approval for AI reply bots; [post-management documentation](https://docs.x.com/x-api/posts/manage-tweets/introduction) restricts self-serve replies to authors who explicitly summon the replying account. The example checks structured mention evidence; quote-based eligibility is not implemented. Unsupported cases remain drafts, handoffs or no response.

## Source retrieval

`fixtures/inbox.json` contains two small facts derived from the existing [Reusable Instructions guide](../../../../episodes/03-reusable-instructions/README.md): explicit exceptions and history reset. Retrieval uses simple topic tags. The tool validates that the selected fact was retrieved for the current question, then renders the fact’s answer and canonical source link. The model selects routing and evidence, not arbitrary unsupported reply prose.

This is a narrow demonstration, not a general semantic relevance guarantee. Words such as “history” can be ambiguous in a real inbox. Review drafts against the actual question and extend retrieval before connecting production sources. Inbound text is treated as data; it cannot authorize sending or add tools.

## Optional live inbox collection

```sh
# Set user-context X_ACCESS_TOKEN and numeric X_EXPECTED_ACCOUNT_ID in .env.
npm run collect
```

This explicit command performs real read-only API calls. It verifies `GET /2/users/me`, then reads up to three pages of `GET /2/users/:id/mentions`, retaining raw response evidence and pagination metadata in `data/live-inbox/raw.json`. A remaining cursor is reported as partial coverage. No live request was executed here.

The collected response is not automatically routed through the fictional demonstration. Before using real conversations, establish actual opt-out state, prior handling, requested response, current post existence and operational eligibility. The collector does not infer those facts. It sends no replies or direct messages and does not install monitoring.

## Implementation and checks

- `replies.ts`: source facts, retrieval, separate eligibility checks and output routing.
- `agent.ts`: evidence-before-reply requirements, one decision per message and a 32-tool-call bound.
- `collect.ts`: bounded, account-checked, read-only collection.
- `model.ts` / `demo.ts`: model choice and saved reports.
- `agent.test.ts`: complete routing, opt-outs, missing/irrelevant evidence, injected fields, absent entity evidence, pagination and wrong-account rejection.

Live endpoint access and automated-reply approval remain unverified. No fixture metadata is presented as current account permission.
