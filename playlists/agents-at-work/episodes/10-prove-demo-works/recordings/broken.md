# Stop a CLI Request from Waiting Forever

Decision: defer

Audience question: How can a Node CLI stop waiting for a slow response?

Editorial angle: The proposed demo failed its checks; repair and rerun before production.

Channel coverage: Local companion READMEs and production chapter-plan READMEs at snapshot time; title/path keyword search, not semantic or published-channel completeness (2026-12-24).

Supported facts:
- AbortSignal.timeout(delay) creates a signal scheduled to abort after the specified delay.

Sources:
- https://github.com/nodejs/node/blob/v24.4.0/doc/api/globals.md#static-method-abortsignaltimeoutdelay (snapshot 2026-12-24)

Observed overlap IDs: none in the limited search

Demo: node demos/deadline.ts — FAILED

Prerequisites: Node.js 24 or newer; Permission to bind a temporary loopback HTTP port

Expected: A normal local response succeeds; a response delayed beyond the configured deadline is aborted.

Limit: Local client waiting behavior; does not prove remote side effects were rolled back

Captured execution evidence:
```json
{
  "id": "local-deadline",
  "runId": "2f35815f-e58d-476e-ad89-a56435fe50d1",
  "startedAt": "2026-12-24T19:44:26.276Z",
  "finishedAt": "2026-12-24T19:44:26.686Z",
  "command": "node demos/deadline.ts broken",
  "status": "failed",
  "checks": {
    "processSucceeded": true,
    "normalResponse": true,
    "slowRequestAborted": false,
    "bothRequestsObserved": true
  },
  "observed": {
    "node": "v24.4.0",
    "mode": "broken",
    "normal": {
      "status": 200,
      "body": "ready"
    },
    "slow": {
      "outcome": "response",
      "status": 200,
      "body": "late",
      "elapsedMs": 303
    },
    "observedRequests": [
      "/fast",
      "/slow"
    ],
    "scope": "Local client cancellation only; no claim about remote rollback"
  },
  "execution": {
    "exitCode": 0,
    "signal": null,
    "stdout": "{\"node\":\"v24.4.0\",\"mode\":\"broken\",\"normal\":{\"status\":200,\"body\":\"ready\"},\"slow\":{\"outcome\":\"response\",\"status\":200,\"body\":\"late\",\"elapsedMs\":303},\"observedRequests\":[\"/fast\",\"/slow\"],\"scope\":\"Local client cancellation only; no claim about remote rollback\"}\n",
    "stderr": "",
    "error": false
  }
}
```

Narration beats (editorial proposals):
- Show a normal response.
- Introduce a slow response and a deadline.
- Explain that stopping the wait does not undo server work.

Next-video connection: Connect client deadlines to the existing retry and duplicate-handling lessons.
