# Stop a CLI Request from Waiting Forever

Decision: production-brief

Audience question: How can a Node CLI stop waiting for a slow response?

Editorial angle: Show the verified local deadline behavior separately from retry policy.

Channel coverage: Local companion READMEs and production chapter-plan READMEs at snapshot time; title/path keyword search, not semantic or published-channel completeness (2026-12-24).

Supported facts:
- AbortSignal.timeout(delay) creates a signal scheduled to abort after the specified delay.

Sources:
- https://github.com/nodejs/node/blob/v24.4.0/doc/api/globals.md#static-method-abortsignaltimeoutdelay (snapshot 2026-12-24)

Observed overlap IDs: none in the limited search

Demo: node demos/deadline.ts — VERIFIED

Prerequisites: Node.js 24 or newer; Permission to bind a temporary loopback HTTP port

Expected: A normal local response succeeds; a response delayed beyond the configured deadline is aborted.

Limit: Local client waiting behavior; does not prove remote side effects were rolled back

Captured execution evidence:
```json
{
  "id": "local-deadline",
  "runId": "1a0f6f1f-8a80-49de-a642-de6b88014d65",
  "startedAt": "2026-12-24T19:44:26.092Z",
  "finishedAt": "2026-12-24T19:44:26.272Z",
  "command": "node demos/deadline.ts working",
  "status": "verified",
  "checks": {
    "processSucceeded": true,
    "normalResponse": true,
    "slowRequestAborted": true,
    "bothRequestsObserved": true
  },
  "observed": {
    "node": "v24.4.0",
    "mode": "working",
    "normal": {
      "status": 200,
      "body": "ready"
    },
    "slow": {
      "outcome": "aborted",
      "name": "TimeoutError",
      "elapsedMs": 80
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
    "stdout": "{\"node\":\"v24.4.0\",\"mode\":\"working\",\"normal\":{\"status\":200,\"body\":\"ready\"},\"slow\":{\"outcome\":\"aborted\",\"name\":\"TimeoutError\",\"elapsedMs\":80},\"observedRequests\":[\"/fast\",\"/slow\"],\"scope\":\"Local client cancellation only; no claim about remote rollback\"}\n",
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
