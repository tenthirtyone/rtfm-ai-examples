# Publish a Post and Verify What Went Live

Companion for [planned video #134](https://github.com/tenthirtyone/rtfm_ai/issues/134). Live publication and video production remain unverified.

Save intent before publishing, retain the returned post ID, and verify account and text. A lost response leaves an unresolved record instead of causing a duplicate post.

## Run locally

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/twitter-account-agent/episodes/04-publish-and-verify
npm run demo -- publish
npm run demo -- uncertain
npm test
```

Both commands use authored model decisions and a persistent **fixture API**, not X. Inspect `data/<scenario>/report.json`, `publication.json` and `fixture-api.json`. The uncertain case saves a fixture post before losing its response. Repeating the publish operation makes no second POST. Reconciliation uses a candidate ID independently supplied from fixture account records. Both demos finish with one fixture post and a verified record.

Reruns reuse their records. To replay the initial failure, remove only the corresponding local `data/publish/` or `data/uncertain/` directory. Never delete a live publication record to retry a write.

The queued text comes from the [Reusable Instructions companion](../../../../episodes/03-reusable-instructions/README.md). The account ID, due time and authorization are teaching fixtures. Fixture URLs have the shape of X URLs but do not identify actual published posts.

## Publication state

1. Check item authorization, due time, connected username and stable account ID.
2. Save `attempting` before POST. Sync the temporary file and rename it into place.
3. Save `accepted-unverified` with the returned ID, or `uncertain` when no outcome is established.
4. Lookup the post and compare ID, author, exact text and creation time. Save matching evidence as `verified`.

Repeated publication calls return existing records without another POST, including `attempting` records left by interruption. Lookup errors and mismatches never trigger an automatic write retry. Verification requires a post created within the five-minute attempt window, allowing one second for timestamp precision.

If no ID was returned, an operator must independently find a candidate. Matching account, text and time supports reconciliation but cannot distinguish two independent identical submissions within that window. Investigate ambiguity before selecting a candidate. No platform idempotency-key support is assumed.

## Official API client

The client uses `GET /2/users/me`, `POST /2/tweets` and `GET /2/tweets/:id` with author and creation-time fields. Tokens remain in the client closure; errors omit raw transport diagnostics. References checked December 24, 2026: [create post](https://docs.x.com/x-api/posts/create-post), [post lookup](https://docs.x.com/x-api/posts/get-post-by-id), [automation rules](https://help.x.com/en/rules-and-policies/x-automation).

The explicit live path has not been executed here. Prepare `data/reviewed-item.json` using the fields in `fixtures/item.json`. Replace the fixture identity, review the exact text/source/due time, and configure your user-context `X_ACCESS_TOKEN` in `.env`. Use one permanent state path for each queued item.

```sh
# Publishes the reviewed item to the real account:
npm run demo -- --live --item data/reviewed-item.json --state data/live-publication.json --authorize YOUR_ITEM_ID

# Read-only verification of the returned ID:
npm run demo -- --live --item data/reviewed-item.json --state data/live-publication.json --verify

# Read-only reconciliation with an independently located candidate:
npm run demo -- --live --item data/reviewed-item.json --state data/live-publication.json --reconcile POST_ID
```

Publishing saves a receipt and exits 2 until a separate lookup verifies it. Verification exits 0 only for a verified record. Actual API access depends on your account and application; configured scopes alone do not establish endpoint eligibility. Creating this companion performs no live operation and installs no scheduler.

## Agent tool selection

The local agent has inspect, publish, verify and finish tools. Item content, authorization and reconciliation identity come from outside the model. Finish reports saved state, including unresolved outcomes.

```sh
# Optional paid OpenAI request; X still uses the fixture:
npm run demo -- uncertain --live-model
```

Set `OPENAI_API_KEY` and an accessible `OPENAI_MODEL` first. Live model execution is unverified. The loop allows ten tool calls; model requests time out after 45 seconds and X requests after 15 seconds. `--live-model` does not authorize live X writes.

## Limits and recovery

This lesson supports short ASCII text up to 280 characters without URLs or media. It explicitly rejects other shapes because URL rewriting and weighted Unicode length require additional handling. The source reference remains in queue metadata. Threads and media belong to the next lesson.

An exclusive lock prevents concurrent processes using the same record path. Distinct paths can create distinct posts. After a crash, confirm the owning operation is no longer running before removing its stale `.lock` file; retain the record and reconcile the outcome. This example is not a distributed transaction or power-loss-proof database.

## Implementation

- `publication.ts`: intent, locking, receipts and verification.
- `client.ts`: official request shapes and sanitized errors.
- `fixture.ts`: persistent simulated posts and response loss.
- `agent.ts` / `model.ts`: bounded tools and model selection.
- `demo.ts`: fixture demonstrations and explicit live CLI.
- `publication.test.ts`: intent-before-POST, lost responses, reload, duplicate suppression, identity/authorization, due times, mismatches, concurrency, credentials and tool boundaries.

Tests use fixtures. Passing them does not establish live account permissions or prove a real post was published.
