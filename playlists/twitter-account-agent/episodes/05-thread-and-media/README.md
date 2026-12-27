# Publish a Thread with the Right Media and Order

Companion for [planned video #135](https://github.com/tenthirtyone/rtfm_ai/issues/135). Live account capabilities and video production remain unverified.

Prepare a source-backed three-part thread, attach the selected channel image to its root, and verify each returned relationship. Stop on an uncertain segment and reconcile it before continuing.

## Run locally

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/twitter-account-agent/episodes/05-thread-and-media
npm run demo
npm test
```

Inspect `data/thread/report.json`, `thread.json` and `fixture-api.json`. This is **authored offline orchestration with a persistent fixture API**, not captured model decisions or real X posts. The fixture decodes the actual uploaded image bytes and stores their fingerprint. It saves the second post before losing its response.

The first run stops with `verified, uncertain`. The repeated attempt does not publish again. A candidate ID, supplied outside the publication component from fixture account records, resolves the second post. The final run verifies all three segments. There are exactly three create requests and one image upload. Reruns retain that state and do not duplicate posts.

To replay the initial failure, delete only this lesson’s generated local `data/thread/` directory. Never discard real publication records to retry writes.

## Sources and media

`fixtures/thread.json` contains three claims derived from the existing [Reusable Instructions companion](../../../../episodes/03-reusable-instructions/README.md), with the source reference and evidence for each segment. `fixtures/channel.png` is an unchanged copy of your supplied `rtfm_ai/media/x/post-1200x675.png`. It is channel branding, not a screenshot of the lesson.

Preparation reads the actual file, checks its PNG header, dimensions and size, and compares its SHA-256 fingerprint with the selected source in the reviewed plan. This detects accidental asset changes; it is not an image-content classifier. The upload receipt records the returned media ID and key. The first post’s lookup must reference that key, and later posts must have no media attachment.

## Recovery and verification

The component saves upload intent before uploading. An unknown upload outcome stops publication; it does not blindly upload again. A ready receipt is reused. If it expires before creating the root post, the run stops for review.

Each segment’s intent is saved before its POST. A missing response blocks all later segments. A known returned ID is looked up on restart. An unknown ID requires an independently found candidate, supplied as a zero-based segment-index-to-post-ID mapping. Existing confirmed segments are rechecked before continuation.

Verification checks the actual post ID, account, exact text, creation time, immediate reply parent, root conversation ID and media keys. Creation time must be within five minutes of the saved attempt, with one second of timestamp tolerance. A mismatching parent or attachment stops the thread. Completed segments are not republished.

The candidate must be independently investigated: matching text/account/time cannot prove which request created a post if independent identical submissions exist. A saved plan cannot be changed mid-thread. An exclusive lock coordinates processes using the same state path; distinct paths are not deduplicated globally. After a crash, confirm no operation is active before removing a stale lock, preserve the state, and reconcile its outcome.

## Official API adapter

`client.ts` implements the authenticated-user lookup, `POST /2/media/upload` using base64 PNG data and `tweet_image`, post creation with `media_ids` or `in_reply_to_tweet_id`, and post lookup with attachment and relationship fields. References checked December 24, 2026:

- [Media upload](https://docs.x.com/x-api/media/upload-media)
- [Post management](https://docs.x.com/x-api/posts/manage-tweets/introduction)
- [Automation rules](https://help.x.com/en/rules-and-policies/x-automation)

These request shapes are tested against the fixture. No live capability was verified. X’s account-specific media access, reply eligibility and automation requirements must be checked for the actual account. A successful identity lookup alone does not prove those capabilities.

## Explicit live execution

The live path has not been run here. Prepare a reviewed plan matching `fixtures/thread.json`, with the intended stable account ID, selected media and source evidence. Put the image alongside the plan or use its correct relative path. Set user-context `X_ACCESS_TOKEN` in a local `.env`.

```sh
# This uploads media and publishes the reviewed thread to X:
npm run demo -- --live --plan data/reviewed-thread.json --state data/live-thread.json --authorize YOUR_THREAD_ID --capabilities-reviewed

# Resume with an independently found candidate for segment index 1:
npm run demo -- --live --plan data/reviewed-thread.json --state data/live-thread.json --authorize YOUR_THREAD_ID --capabilities-reviewed --candidate '{"1":"POST_ID"}'
```

`--capabilities-reviewed` records your explicit choice to execute after reviewing current eligibility; it is not an API capability detector. Authorization names the exact thread. Credentials stay in the API client, and errors omit raw transport diagnostics. An incomplete result exits 2. Keep one permanent state path per thread.

## Limits

This publisher component is deterministic; a model may prepare or select the reviewed plan upstream, but cannot authorize its own publication or invent reconciliation IDs. It builds on episode 4’s publication-state approach.

The example accepts 2–5 short ASCII segments, up to 280 characters each, and one PNG below 5 MB attached to the root. It handles neither videos nor asynchronous media processing: a non-ready processing receipt remains unresolved. It supports no user-authored URLs or general Unicode length calculation. If the platform transforms returned text, exact-text verification stops for review; no automatic normalization is claimed.

The file records use synced temporary writes and rename, not a distributed transaction or power-loss-proof database. Thread receipts prove attachment identity through the platform’s media key; this is not a downloaded-image pixel comparison. Unknown uploads, expired media and ambiguous posts intentionally remain unresolved rather than being recreated.

## Files

- `thread.ts`: source/media preparation, saved intents, ordered publication and verification.
- `client.ts`: official API adapter.
- `fixture.ts`: persistent simulated account, media bytes and lost segment response.
- `demo.ts`: bounded demonstration and explicit live CLI.
- `thread.test.ts`: asset mismatch, ordered recovery, media identity, reply/conversation mismatches, read failures, changed plans, unknown upload, expiry and wrong account.
