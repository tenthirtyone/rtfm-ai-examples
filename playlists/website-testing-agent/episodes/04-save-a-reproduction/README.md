# Produce a Bug Report Someone Else Can Reproduce

Companion implementation for [planned video #128](https://github.com/tenthirtyone/rtfm_ai/issues/128). Video production remains pending.

Save the actual action sequence, input values, expected outcome, observed failure and session assumptions. Read that reproduction from disk and replay it in a fresh browser context against a new server.

## Run the lesson

Requires Node.js 24 or newer and Chromium’s platform libraries. From the examples repository root:

```sh
cd playlists/website-testing-agent/episodes/04-save-a-reproduction
npm ci
npm run browser
npm run demo -- reproduce
npm test
```

`npm ci` installs the pinned Playwright library; `npm run browser` installs its matching Chromium binary. If your operating system lacks browser libraries, consult [Playwright’s browser setup](https://playwright.dev/docs/browsers). Initial setup needs network access. Default demonstrations make no model API calls.

The plan lesson saves `data/plan/plan.json`. Other lessons save `data/reproduce/report.json` and one actual `page.png` screenshot per case. Reproduction and verification also save `reproduction.json` with performed steps, fixture configuration, input values, expected/actual outcome and fresh-session assumptions. Runs replace their own generated artifacts. Generated data and installed packages are ignored by Git.

## What executes

The default agent policy is an **authored offline demonstration**, not a recording of model decisions. It chooses its next action from the actual current browser observation. Chromium, form input, local HTTP requests, response bodies, console messages, order storage and screenshots execute for real. Each case owns a new loopback server and isolated browser context and closes them afterward. No existing browser session or external storefront is used.

The plan is an authored example of translating the checkout goal into checkpoints. `plan` prints it without browser execution; the other scenarios exercise it. Browser controls are assigned references at observation time. Actions must use an enabled control from the latest snapshot. Stale or invented references fail. Required inputs are matched to the supplied fictional customer fixture; a missing field value stops the offline policy instead of inventing data.

## Demonstrated application behavior

The intended demo checkout accepts the supplied postal code `021 10`, normalizes it to `02110`, and stores one notebook order. The broken version rejects that input with HTTP 422. The corrected version normalizes spaces before validation. Both versions are explicit fixture branches in `store.ts`; the testing agent does not edit the application.

The changed layout moves fields and adds required Phone input. A valid existing session starts with a cart and email. The contaminated session starts with a retired catalog SKU and receives HTTP 409. Missing inventory disables purchase and is reported as unavailable test data. These are controlled fixture states, not claims about a production service.

The console emits an unrelated analytics warning in all cases, including successful checkout. Failure reports cite the actual checkout response and visible error. The report explicitly leaves the backend cause unestablished by browser evidence. Review the separate fixture implementation to understand the defect.

## Evidence and replay

Success requires exactly one stored `book-1` order and a visible receipt containing that order’s ID. Clicking Place order or receiving an action acknowledgement is insufficient. A reproduction records semantic control names and values from actions that actually executed. Replay observes the fresh page again, resolves those names to current control references, and executes the saved steps.

The `reproduce` case verifies that a second clean run yields the same failure. The `verify` case uses those same saved steps against both broken and corrected versions, then checks the existing-session neighbor. Reports distinguish `passed`, `application-defect`, `session-contamination`, `blocked-test-data` and `incomplete`. The fixture’s stated expected input behavior establishes whether its 422 is a defect; this is not a rule that every 422 in an arbitrary website is a bug.

## Optional live tool selection

```sh
cp .env.example .env
# Set your own key and an accessible tool-capable model.
npm run demo -- adapt --live
```

Live mode uses the same observed-control tools through the OpenAI Responses API and may incur charges. It has not been verified with a paid request. The plan remains authored; saved-step reproduction and corrected-version replay remain deterministic. The agent has a 24-tool-call budget, four-second browser action timeout and 45-second model-request timeout. Incomplete work exits nonzero rather than claiming an unperformed journey succeeded.

## Read the implementation

- `store.ts`: isolated test storefront, fixture states and broken/corrected validation.
- `browser.ts`: real Chromium interaction, observed references, captured requests, screenshot and application-state oracle.
- `agent.ts`: checkpoint plan, tool loop, dynamic authored policy and saved-step replay.
- `model.ts`: optional live client.
- `demo.ts`: scenarios and saved reproduction/report.
- `agent.test.ts`: real browser tests for success, layout changes, validation failure, reproduction, fix verification, session isolation, missing inventory, reference freshness and completion evidence.

## Limits

This small storefront has unique visible control names and no frames, shadow DOM, payment provider, authentication or asynchronous fulfillment. Its application-state oracle reads the owned fixture server. Adapting the companion to another app requires an appropriate success oracle and supplied test data. Screenshots are evidence attachments, not visual-regression comparisons. The example tests Chromium only; it does not claim cross-browser or accessibility coverage.
