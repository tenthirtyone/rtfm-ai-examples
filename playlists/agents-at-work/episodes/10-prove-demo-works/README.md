# 10 — Make It Prove the Demo Works

Companion for [Agents at Work #81](https://github.com/tenthirtyone/rtfm_ai/issues/81). Extend episode 9's source-backed research with actual bounded demo execution. A production brief requires observed behavior, not just an expected result or a successful process exit. Video production remains pending.

Requires Node 24 and permission to bind a temporary loopback HTTP port. No dependencies or external service credentials are needed for offline demonstrations:

```sh
npm run demo -- extension
npm run demo -- broken
# The broken case intentionally exits 2 and saves a defer brief.
npm test
npm run capture
```

The extension runs `node demos/deadline.ts working` in a fresh temporary workspace. A normal request succeeds; a delayed response is aborted using `AbortSignal.timeout`. The broken case omits the timeout signal: the command exits zero but returns the delayed response, so verification fails. The saved brief explains why to defer production. Tests also run a deliberately hung child and verify that the runner kills it within its budget.

Inspect each run's unique ignored `data/SCENARIO-UUID/` folder for `run.json` and `brief.md`. `recordings/working.json` and `recordings/broken.json` retain observed tool traces, process status, stdout, timestamps and checks; the corresponding Markdown files are readable comparison briefs. `capture` refreshes those two saved examples by actually rerunning the demonstrations. Authored tool decisions are labeled and are not model traces.

## Evidence gate

The model first searches the dated index, fetches the attributed source and inspects the demo contract. `run_demo` accepts only the known demo ID. The runner copies the supplied demo source into its own temporary directory, invokes the current Node executable without a shell, limits captured output to 16 KiB, and terminates the child after at most 2.5 seconds or the remaining investigation time. It removes the temporary workspace afterward. The allowlist is a narrow teaching interface, not a general-purpose sandbox for untrusted code.

A successful check requires a zero process exit, the expected normal HTTP response, a `TimeoutError` for the slow request, and server-side evidence that both local requests arrived. Exact elapsed milliseconds are captured but are not treated as a portable performance guarantee. The brief receives evidence from the runner's retained result; it cannot supply a fabricated success result through tool arguments. Only a verified result permits `production-brief`. Failure permits a `defer` artifact and makes the CLI exit 2.

The demonstration establishes local client waiting behavior. It does not prove that cancellation rolls back remote work or prevents side effects. The source fact is attributed to [Node v24.4.0's AbortSignal documentation](https://github.com/nodejs/node/blob/v24.4.0/doc/api/globals.md#static-method-abortsignaltimeoutdelay). The channel/source fixtures carry the same dated title/path coverage and semantic-search limitations as episode 9.

## Compare with the previous episode

Episode 9 saves an unexecuted command and proposed narration beats. This chapter adds the actual process command, success/failure checks, captured output and a decision based on those results. The broken case is the useful comparison: its outline sounds plausible and its process exits zero, yet the promised behavior is absent.

The already-covered and unsupported-claim scenarios remain available:

```sh
npm run demo -- covered
npm run demo -- unsupported
```

Neither needs to execute a demo. Covered ideas point to observed matching lessons; unsupported claims are deferred. Title, angle and narration beats are editorial proposals, separate from attributed facts and observed execution evidence.

For optional model-selected tools, copy `.env.example` to `.env`, supply an API key and an accessible tool-capable model, then run `npm run demo -- extension --live`. This can incur charges and remains unverified against a paid model. It uses the same bounded tool loop and offline source adapters as episode 9. No publishing or arbitrary command tool is exposed.
