# Run a Complete Account Cycle and Handle a Correction

Companion for [planned video #138](https://github.com/tenthirtyone/rtfm_ai/issues/138). Live account operations and video production remain unverified.

Run a bounded cycle across publication records, queued content, incoming conversations and a source correction. Keep confirmed publications, pending work and unresolved outcomes distinct.

## Run locally

Requires Node.js 24 or newer. No npm dependencies are needed.

```sh
cd playlists/twitter-account-agent/episodes/08-account-cycle-and-corrections
npm run demo -- review
npm run demo -- approved
npm run demo -- uncertain
npm test
```

Inspect `data/<scenario>/report.json`, `original.json`, the optional `correction.json`, and `fixture-api.json`. All account operations use a **persistent fixture API**. Default model decisions are authored. These are not real X posts or captured model traces.

- `review`: publish one initial fixture item, identify the affected queue/post, draft the correction and leave it awaiting authorization.
- `approved`: use externally supplied fixture authorization to create and verify a separate correction post. Two posts exist; the original remains unchanged.
- `uncertain`: the fixture saves the correction but loses the response. The report shows one verified publication and one unresolved publication; it does not count the correction as confirmed.

Repeating any scenario reuses its saved publication records and does not create duplicates. Remove only that scenario’s local generated directory to replay it from scratch. Preserve real publication records when investigating uncertain outcomes.

## Deliberately incorrect teaching input

Version 1 of `fixtures/cycle.json` intentionally says that resetting history removes reusable instructions. This is fictional erroneous source material, not a claim from an actual published video or account. Version 2 corrects it using the existing [Reusable Instructions guide](../../../../episodes/03-reusable-instructions/README.md): resetting saved history does not remove the instruction in the code.

The cycle publishes the false statement only into the fixture account, then introduces the correction. It identifies the original publication and the scheduled `reset-followup` draft through their source ID and version. The stale draft remains blocked for source review, with a proposed replacement and evidence. The unrelated `exceptions-tip` keeps its text and scheduled time.

## Coordinated actions

The agent inspects the cycle, executes the initial authorized fixture publication, introduces the corrected source, assesses impact, reviews the inbox, proposes a correction and evaluates externally supplied authorization. It then reports the resulting state. Tools accept no arbitrary content, authorization or post IDs from the model.

The reset question receives a draft grounded in the corrected guide. An unclear conversation becomes a handoff, and an ineligible conversation receives no response. No tool sends replies. Missing operational approval remains visible in the eligibility evidence.

The correction uses a new standalone post, supported by the same create-post API shape as episode 4. Its text identifies the original post ID. The report also saves an explicit original-to-correction link after verification. It does not edit or delete the original, assume edit access, or reply to a conversation with unverified eligibility.

An unresolved original publication blocks correction publication because the original’s identity is not established. An uncertain correction stays unresolved until an independently identified candidate can be verified. The integration tests demonstrate that reconciliation without another POST. The default uncertain scenario leaves it unresolved so the final report makes this distinction visible.

## Reused components

This folder is self-contained. `publication/` copies episode 4’s client, fixture and publication-state component; `conversations/` copies episode 6’s source-backed routing component and fictional inbox. Their original lesson folders remain unchanged.

`cycle.ts` integrates them using source versions and stored publication identities. `fixtures/cycle.json` supplies the incorrect/corrected claims, queue and fixture authorizations. `demo.ts` drives the three scenarios. `cycle.test.ts` verifies affected-content detection, unchanged unrelated content, correction links, repeat safety, uncertain results, corrected reply evidence and model-tool boundaries.

## Optional live model

```sh
cp .env.example .env
# Set OPENAI_API_KEY and an accessible OPENAI_MODEL.
npm run demo -- approved --live-model
```

This may incur OpenAI usage charges but still uses the fictional account API. The model cannot grant its own correction authorization. The loop allows sixteen tool calls; model requests time out after 45 seconds. Incomplete review exits nonzero. A completed review can legitimately contain unresolved account work.

There is no live X execution option in this cycle launcher. The standalone publication companion contains the explicit live client workflow. No live account operation was performed here.

## Boundaries and references

“Cycle reviewed” does not mean every task is resolved: inspect verified publications, unresolved publications, blocked queue, pending queue, reply drafts and handoffs separately. The source replacement is a proposal; the cycle does not silently approve or publish the stale follow-up. Fixture URLs do not identify actual X posts.

The file records are not a distributed transaction or power-loss-proof database. Keep a stable path per publication and one process per cycle directory. A crashed process can leave a lock; confirm it is stopped before removing that stale lock, retain the publication record, and reconcile the outcome.

The correction uses the documented [post creation capability](https://docs.x.com/x-api/posts/manage-tweets/introduction). Live access remains account-specific. [X automation rules](https://help.x.com/en/rules-and-policies/x-automation) apply to real account operations; this example does not infer permission from fixture authorization. These references were reviewed during implementation of the preceding companions on December 24, 2026.
