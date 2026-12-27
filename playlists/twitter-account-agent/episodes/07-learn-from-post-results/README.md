# Use Post Results to Improve the Next Content Plan

Companion for [planned video #137](https://github.com/tenthirtyone/rtfm_ai/issues/137). Live account/model execution and video production remain unverified.

## Run locally

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/twitter-account-agent/episodes/07-learn-from-post-results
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

## What the metric demonstration shows

Two teaching posts have snapshots at age 24 hours. Post 201 has 30 interaction events across 1,000 impressions (3%). Post 202 has 21 across 500 (4.2%). Raw count and exposure-adjusted rate identify different descriptive leaders. Neither establishes a causal winner.

The report excludes an announcement with a different purpose, a six-hour snapshot, a post with missing impression data, and a zero-impression post whose rate is undefined. Missing values remain unavailable; recorded zero remains zero. Missing interaction fields also prevent calculation instead of silently becoming zero.

The example rate is `(likes + replies + reposts + quotes) / impressions`. It counts events, not unique engaged people or conversions. Metric definitions and availability must match the actual API response. See [X metrics documentation](https://docs.x.com/x-api/fundamentals/metrics), checked December 24, 2026.

## Proposed experiment

The agent compares posts with matching purpose and observation age, then proposes varying a statement opening versus a question opening across eight distinct teaching posts in four topic pairs. It records the measurement age, exposure threshold, available rate, and unavailable conversion metrics. Topic, timing, audience and exposure remain confounders.

This is an observational content experiment proposal, not a randomized causal study or a promise of increased reach. After the measurement window, inspect pairwise differences and exposure; low-exposure or unavailable cases remain inconclusive. No post is scheduled or published. The experiment template is constrained; the model chooses the tool sequence and comparison rather than inventing a favorable metric.

Snapshots in `fixtures/results.json` are authored cumulative observations. Comparison requires an exact matching age in this small example. A production collection plan should choose consistent observation times and document tolerances; this helper does not quietly equate a six-hour count with a 24-hour count.

## Optional live metric collection

```sh
# Set user-context X_ACCESS_TOKEN and numeric X_EXPECTED_ACCOUNT_ID in .env.
npm run collect -- POST_ID_1 POST_ID_2
```

This explicit command verifies `GET /2/users/me`, then reads up to 100 selected posts with author, creation time and public metrics. It rejects posts belonging to a different account and saves raw evidence, collection time, missing IDs and API errors to `data/live-metrics/raw.json`. Tokens remain in request headers; displayed transport errors omit diagnostics. No live read was performed here.

Only returned fields are available. Public metrics do not establish access to click or conversion data. Missing posts and metrics are retained as missing, not zero. Add purpose and hook from your own publication records before preparing comparison snapshots. The collector intentionally does not infer editorial intent from post text or feed incomplete raw data into the fictional analysis automatically.

## Implementation and checks

- `metrics.ts`: availability, observation-age validation, rate calculation, exclusions and experiment proposal.
- `agent.ts`: read-before-compare, comparison-before-proposal and ten-tool-call bound.
- `collect.ts`: account-checked read-only metric collection.
- `model.ts` / `demo.ts`: model choice and reports.
- `agent.test.ts`: count/rate contrast, window and purpose exclusions, missing versus zero, invalid metrics, experiment requirements, model-tool arguments and partial live-response contracts.

This small sample cannot establish reliable performance gains. The report keeps its evidence and hypothesis distinct.
