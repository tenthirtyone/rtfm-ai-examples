# 11 — Test Your Lab Agent Before You Trust It

Companion for [production issue #17](https://github.com/tenthirtyone/rtfm_ai/issues/17). This chapter evaluates the implementations in chapters 4, 6, 8, 9 and 10. Keep the playlist directories together: these are regression checks against those implementations, not a second implementation of the harness.

## Run

Requires Node 24 or newer. The fixture profile needs OpenSSL for owned local HTTPS fixtures; it uses synthetic lab resources and real local SQLite/CLI processes. It never contacts Proxmox or calls a model.

```sh
npm test
npm run evaluate
npm run demo
```

`evaluate` runs four suites sequentially and writes `reports/latest/report.json`. It requires positive test counts, every test passing, no skipped/cancelled/todo tests, and a zero child exit. Failures do not suppress subsequent suites. The final command exits 1 if any suite fails. Each completed suite is saved immediately; interruption can leave a report with status `running`, which is not a passing result. `demo` displays a saved capture, not fresh verification.

To include real local services:

```sh
npm ci --prefix ../09-repeatable-requests
npm ci --prefix ../10-lifecycle-and-access
# Install PostgreSQL 16 server tools and Redis server/CLI with your package manager.
# Optional paths when they are not in the default locations:
export PG_BIN=/usr/lib/postgresql/16/bin
export REDIS_SERVER=/absolute/path/to/redis-server
export REDIS_CLI=/absolute/path/to/redis-cli
npm run evaluate:all
npm run capture
```

Run as a non-root user. The service tests create their own temporary loopback Redis processes and PostgreSQL clusters, generate private credentials and remove their own resources afterward. No shared server is selected. Missing dependencies fail the run; tests are not silently skipped. `npm run evaluate:services` runs only the three service suites. To preserve another run, use `node evaluate.ts all reports/my-run`.

## What is measured

| Suite | Assertions | Evidence boundary |
| --- | --- | --- |
| Planning | Missing details, capacity, exact approval and reservation conflicts | Synthetic inventory; real SQLite and competing processes |
| Durability | Restart, response loss, task identity, disk/service postconditions | Synthetic lab and SSH; real HTTPS, journals and process restart |
| Repeated requests | Exact-request reuse, distinct allocations, concurrent execution, unrelated resources | Synthetic resources; real HTTPS, SQLite and process crashes |
| Lifecycle | Protected resources, reviewed impact, uncertain writes, scoped cleanup | Synthetic VM state; real HTTPS and CLI |
| Redis health | Authentication, PING, write/read/delete, restricted ACL, process restart | Real local Redis; installation and guest boot identity simulated |
| PostgreSQL requests | Database ownership/login, replay, lost response and partial state | Real owned temporary PostgreSQL |
| PostgreSQL cleanup | Exact approved removal, preserved server/database/rows/roles, uncertain acknowledgement | Real owned temporary PostgreSQL |

Assertions inspect calls, durable state and service behavior. They do not grade answer wording or establish model prompt reliability. `catalog.ts` names the exact source tests and their evidence boundaries; full stdout/stderr and process exit information stay in the ignored report directory. The recorded full run passed **67 tests across seven suites**. The runner itself has four additional tests.

`recordings/expected-failure.json` records a separate run with deliberately nonexistent Redis executable paths. Redis failed, both PostgreSQL suites still ran, and the CLI exited 1. This demonstrates the reporting failure path; it is not a failing lab deployment. You can repeat it locally:

```sh
REDIS_SERVER=/nonexistent/redis-server REDIS_CLI=/nonexistent/redis-cli \
  node evaluate.ts services reports/expected-failure
# Expected exit: 1. Inspect reports/expected-failure/report.json.
```

## Live lab boundary

There is no live-lab profile in this runner. The production lesson also calls for integration against a disposable, explicitly selected lab scope. That remains unverified. Local HTTPS tests do not establish Proxmox ACLs, actual guest installation, runner reboot, certificate renewal or remote service reachability. Use the preceding chapters' explicit plan/approval and verification procedures when preparing that separately authorized acceptance run; retain observed resource identities and service evidence. Do not relabel these local recordings as live lab captures.

Next planned companion: chapter 12, operate the harness.
