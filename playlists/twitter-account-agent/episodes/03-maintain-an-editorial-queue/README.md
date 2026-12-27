# Build an Editorial Queue the Agent Can Maintain

Companion implementation for [planned video #133](https://github.com/tenthirtyone/rtfm_ai/issues/133). Video production remains pending.

Exclude overlapping announcements and previously published claims. Rebuild the local queue when a release moves, preserving source versions and respecting configured UTC slots and daily limits.

## Run the lesson

Requires Node.js 24 or newer. No npm dependencies are needed. From the examples repository root:

```sh
cd playlists/twitter-account-agent/episodes/03-maintain-an-editorial-queue
npm run demo -- queue
npm test
```

Inspect `data/queue/offline/report.json`. It records the decision mode, identity evidence, accepted drafts, source excerpts, tool errors and applicable queue comparisons. Reports and `.env` are ignored by Git. Repeating a scenario replaces its own report.

## What executes

Default model decisions and the account API response are **authored fixtures**, not captured live responses. The identity request contract, account checks, claim validation, rendering, deduplication, queue scheduling and file writes execute locally. The client’s production identity route is `GET https://api.x.com/2/users/me`; fixture mode substitutes the HTTP transport without sending traffic to X.

The material comes from the existing [Reusable Instructions companion](../../../../episodes/03-reusable-instructions/README.md). The source guide supports the selected claims about per-request instructions, explicit exceptions and imperfect compliance. Candidate wording, publication history, release dates, account preferences and voice hooks are authored teaching data, not a claim about your actual account history or release schedule. The link points to the viewer example; no unverified video URL is invented.

## Account identity and capabilities

Both username and stable account ID must match. An identity lookup proves that request worked, not that posting, replies, media or every read endpoint is available. The report marks `tweet.read` and `tweet.write` as declared metadata and leaves both endpoint capabilities unverified. The configured permitted actions in these lessons are read, draft and local queue.

The optional read-only account check uses a user-context OAuth access token:

```sh
cp .env.example .env
# In your editor, set X_ACCESS_TOKEN, the intended X_EXPECTED_ACCOUNT_ID,
# X_EXPECTED_USERNAME and space-separated X_DECLARED_SCOPES.
npm run demo -- connect --live-account
```

Obtain the token through your configured X application; this example does not implement authorization or token refresh. Do not use an app-only token as a substitute for user authentication. Tokens stay in the client closure and HTTP authorization header; prompts, saved reports and displayed errors exclude them. Transport errors omit potentially credential-bearing diagnostics. The live check has not been run here. It makes a real API read and is subject to your account’s access and usage terms.

See X’s [authenticated-user endpoint](https://docs.x.com/x-api/users/get-my-user) and [OAuth 2.0 guidance](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code), checked during implementation on December 24, 2026.

## Drafting and evidence

The model selects a source version, editorial purpose, configured hook and supported claim IDs. The renderer combines that hook with exact source-backed claim text and the canonical link. This small example demonstrates constrained drafting; it is not an arbitrary-prose fact checker or a learned replica of your voice. Edit the fixture voice and material to experiment.

A candidate with no claims remains unsupported as an evidence-backed announcement. An invented claim ID is rejected. Stale source versions and unexpected candidate fields also fail. The accepted draft records each claim’s source reference and excerpt. The four accepted candidates include one deliberate overlap for the queue lesson.

## Queue behavior

The first queue contains `announce` and `tip`, at January 5, 2027, 14:00 and 20:00 UTC. `overlap` duplicates the announcement and `already-used` repeats the supplied publication history. After the fictional release moves to January 7 at 18:00 UTC, those two items move to January 7 at 20:00 and January 8 at 14:00.

Queue planning starts from the supplied drafts and publication history; it does not append duplicate copies on a rerun. Deduplication uses source/purpose and exact claim sets, not a semantic similarity model. A new source version or changed rendered draft requires review. Already-published timestamps occupy slots and count toward the daily limit. The example supports UTC slots and a bounded 30-day planning horizon.

This queue is a saved local editorial plan. It installs no background scheduler and sends no publication request. Post length, media, publication receipts, uncertain writes and reply eligibility belong to the later publication lessons. These draft candidates are not represented as already approved or posted.

## Optional model-selected planning

```sh
cp .env.example .env
# Set OPENAI_API_KEY and an accessible tool-capable OPENAI_MODEL.
npm run demo -- queue --live-model
```

This sends sanitized fixture identity, channel material and tool results to the OpenAI Responses API and can incur charges. It does not enable live X access. The model chooses tool calls within the same identity, source and queue checks. Live model execution is unverified. The loop allows 24 tool calls, identity reads time out after 15 seconds, and model calls time out after 45 seconds. Incomplete work exits nonzero and records its stop reason.

## Files and checks

- `fixtures/account.json`: illustrative preferences, voice, permitted actions and declared scopes.
- `fixtures/material.json`: source claims, candidates, publication fixture and changed release date.
- `client.ts`: official identity request and replaceable fixture transport.
- `editorial.ts`: identity, evidence-backed drafting and queue calculations.
- `agent.ts`: tool contracts, bounded loop and authored demonstration calls.
- `model.ts`: optional live model client.
- `demo.ts`: CLI and reports.
- `agent.test.ts`: account mismatch, access errors, credential redaction, unsupported claims, provenance, duplication, release changes, occupied slots and stale draft handling.

X’s [post-management documentation](https://docs.x.com/x-api/posts/manage-tweets/introduction) and [automation rules](https://help.x.com/en/rules-and-policies/x-automation) govern any future account operations. No live posting capability or compliance approval is inferred from completing these local lessons.
