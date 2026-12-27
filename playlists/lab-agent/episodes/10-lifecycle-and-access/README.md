# Let the agent manage its resources

Companion for [Lab Agent 10, issue #15](https://github.com/tenthirtyone/rtfm_ai/issues/15). The lifecycle approval engine and fixture demonstration are implemented. A concrete Proxmox adapter has local HTTPS tests. The operator CLI and reviewed recovery flow also have separate-process HTTPS tests. Shared-server database cleanup has real temporary-cluster and CLI verification. Live lab verification remains pending. No live guest has been stopped, resized or deleted by this companion's development tests.

Use Node 24 or newer and `openssl` on PATH for local HTTPS certificates. `npm ci` installs the pinned PostgreSQL driver for the database example.

```sh
npm run demo
npm test
npm run capture
```

`demo` replays `recordings/lifecycle.json`; `capture` replaces it with a new local run. SQLite approval/journal code is real. All VM inventories, task completion and resource deletion in this scenario are deterministic in-memory fixtures.

## Demonstration

The scenario rejects an unmanaged VM, the runner and a shared PostgreSQL server. It proposes a stop for an owned disposable guest, approves the exact displayed plan, submits once and observes the same task until completion. Next it proposes a disk increase but does not approve or execute it. Finally it displays the stopped guest's exact VM ID, name, volumes and snapshots, approves that cleanup plan and removes only the disposable fixture guest.

The remaining-resource list proves that the runner, shared server and unrelated VM remain in the fixture. The separate PostgreSQL capture below demonstrates removing one real demo database while preserving a second database and their shared server.

## Executable scope checks

`lifecycle.ts` accepts only explicit stop, absolute disk growth and VM-deletion actions. It resolves the target through the adapter and checks a separate operator-managed policy. Model-provided names or ownership assertions cannot supply this policy. Protected VM IDs are denied before an operation can be planned. Current ownership must match the managed record, and deletion additionally requires an explicitly disposable, stopped guest.

The plan includes a normalized resource snapshot and human-readable impact. Approval must match the exact stored plan. Before submission, the engine rereads the resource, reapplies policy and rejects changed ownership, status, disk size, volume inventory or snapshot inventory. Disk growth must increase the current size and stay within the configured bound. The guest filesystem is a separate operation; a disk-size proposal does not claim filesystem growth.

Submission intent commits before the adapter write. A task receipt is retained for later observation. A lost receipt produces `needs_attention` and is never resubmitted automatically. A completed operation returns its saved receipt. Persistent target claims serialize operations on the same VM across a shared journal. A running or uncertain operation retains its claim. Separate worker claims prevent concurrent execution of that operation; independent targets may proceed. A worker crash leaves a claim requiring the reviewed recovery flow below. Claims are not timed out or silently stolen. A later plan is rechecked against fresh state after the earlier operation completes.

Cleanup impact explicitly lists data that would be lost. A VM snapshot is not a tested database backup. The fixture makes no backup or restore claim, and the shared-server cleanup path below removes only its approved database, retaining the PostgreSQL server and application roles.

## Current checks

Tests cover exact approval, protected/unmanaged targets, post-approval resource drift, bounded resize proposals, lost-response handling and the complete fixture scenario. The HTTPS tests validate request methods, parameters and observed fixture state, but do not establish live Proxmox ACLs or installed-release behavior. Policy and adapter input must come from the trusted harness, not from model tool arguments.

Working state belongs under ignored `data/`; captures contain fictional resources and no credentials.

## Proxmox adapter

`proxmox.ts` uses the HTTPS client in `api.ts`. It reads current inventory, configuration, runtime status, snapshots and snapshot configurations. The supported teaching layout is a managed LVM or file-backed guest with a known `scsi0` size. Foreign VM disks, raw devices, attached ISO media and unknown volume layouts are rejected. The inventory includes supported saved-memory volumes referenced by snapshots. A protected, locked or template guest is rejected.

The stop action requests graceful shutdown with `forceStop=0` and a bounded timeout. Resize sends an absolute size and the reviewed configuration digest. Delete leaves purge and unreferenced-disk deletion disabled. Completion requires the original task to report success and the expected resource state to be observed. These request semantics were checked against the [upstream Proxmox Qemu API implementation](https://raw.githubusercontent.com/proxmox/qemu-server/master/src/PVE/API2/Qemu.pm); tests use synthetic responses over actual local TLS.

The adapter rechecks the complete plan snapshot immediately before each write. The resize endpoint accepts the configuration digest; shutdown and delete do not provide an equivalent expected-digest parameter in the inspected API. Local claims coordinate this harness's workers, not arbitrary outside administrators. This companion therefore does not claim an atomic ownership check across concurrent external administrative changes. The operator interface is locally tested; live lab use remains unverified.

## Operator commands

These commands are separate from the fixture demo. `execute` can stop, grow or delete an actual approved guest. No live guest operation was performed while developing this companion.

Copy `.env.example` to `.env` and configure the Proxmox origin, scoped token and verified CA. Copy `policy.example.json` and `action.example.json` into ignored `data/`. Their IDs are fictional: use authoritative managed-resource records to set the runner/shared-server protections and exact ownership marker. Do not let model arguments redefine this policy.

```sh
mkdir -p data
# Read inventory and save a concrete plan; this does not submit a VM operation.
node --env-file=.env cli.ts propose data/lifecycle.sqlite data/policy.json data/action.json data/plan.json
# Review the saved action, target, volumes, snapshots and impact.
node cli.ts approve data/lifecycle.sqlite data/plan.json
# Execute that exact plan, then repeat to observe its original task.
node --env-file=.env cli.ts execute data/lifecycle.sqlite data/policy.json OPERATION_ID
node cli.ts inspect data/lifecycle.sqlite OPERATION_ID
```

The proposal command writes a new plan file exclusively; it does not overwrite an earlier review. Approval is a local operation and performs no API request. Changed plan content is rejected. Execution rereads current policy and resource evidence before the first write. `busy` and `needs_attention` exit with code 2; failures exit with code 1. A running task is reported without claiming completion.

## Reviewed interruption recovery

Use `inspect` to see the operation, worker token and target claim. If an executor stopped without releasing its worker claim, verify it is no longer running, then copy `worker-review.example.json` to `data/worker-review.json`. Record the exact observed token, reviewer and evidence, and set `previousWorkerStopped` to true only after verification:

```sh
node cli.ts release-worker data/lifecycle.sqlite data/worker-review.json
```

This compares and releases only that worker token. It preserves the target claim for an intent/running/uncertain operation and does not reset approval or submission state. A stale review cannot release a newer worker. The stopped-worker field is an operator attestation; the command does not discover or terminate processes.

If the original operation's response was lost before its task handle was recorded, independently match the task log to the original submission, target and operation. Fill in `task-review.example.json` and run:

```sh
node --env-file=.env cli.ts recover-task data/lifecycle.sqlite data/policy.json data/task-review.json
```

Task recovery takes the operation's worker claim, performs read-only task/resource checks and records a reviewed handle only when it establishes a running task or verified completion. It never submits the lifecycle operation. Unresolved observations leave intent and the target claim in place. Verified completion releases the target; a running task retains it until later observation completes. The task review is not automatic proof that an arbitrary recent task belongs to this request.

The CLI integration test runs proposal, approval, a lost shutdown response, inspection and task recovery in separate processes against owned local HTTPS. It verifies one submission and eventual target-claim release. This is transport/persistence evidence with synthetic Proxmox state, not live guest verification.

## Remove one database from a shared PostgreSQL server

```sh
npm ci
npm run demo:postgres
```

`recordings/database-cleanup.json` contains a real run against an owned temporary PostgreSQL 16 cluster. The scenario creates two databases with separate application roles, puts a row in each, and approves removal of only `disposable_notes`. The result verifies that `keep_reports` retains its catalog ID and row, both roles still exist, and the server's start time is unchanged. No Proxmox API or service-stop operation is part of database cleanup.

To repeat those checks or refresh the capture, provide PostgreSQL 16 binaries and run as a non-root user. `PG_BIN` defaults to `/usr/lib/postgresql/16/bin` and can point at your installation:

```sh
npm run test:postgres
npm run capture:postgres
```

These commands start and remove their own loopback test cluster. They do not select your application server.

### Optional cleanup of an explicitly managed database

Use chapter 9's retained managed receipt to populate `managed-database.example.json`: exact server target, database, application role, original request ID and both catalog IDs. Only explicitly disposable records are accepted. Built-in databases are excluded. Copy the managed record and `postgres-target.example.json` into ignored `data/`; the target references a private provisioning-credential file. Use chapter 7's verified SSH tunnel for a remote server.

```sh
node cleanup-cli.ts propose data/database-cleanup.sqlite data/postgres-target.json data/managed-database.json data/database-plan.json
# Review the exact database, catalog IDs, observed relations and permanent data loss.
node cleanup-cli.ts approve data/database-cleanup.sqlite data/database-plan.json
# This performs the approved DROP DATABASE.
node cleanup-cli.ts execute data/database-cleanup.sqlite data/postgres-target.json OPERATION_ID
node cleanup-cli.ts inspect data/database-cleanup.sqlite OPERATION_ID
```

`database-cleanup.ts` checks current catalog IDs, database owner and request markers on both the database and role. It records the server start time and observed user relations in the plan, and rejects changes before submission. The impact covers **every object and all rows at execution time**, not just the displayed relation list; it does not take a data snapshot or verify a backup. Markers are provenance evidence within the trusted management workflow, not an authorization boundary against an administrator who can rewrite them.

The adapter connects to `postgres`, assumes the approved database owner's role and issues one `DROP DATABASE` outside a transaction. It does not use `FORCE`, terminate connections, drop roles or alter other databases. PostgreSQL requires the database owner, a connection outside the target database and no transaction block; an occupied database fails without force. See the [PostgreSQL 16 DROP DATABASE reference](https://www.postgresql.org/docs/16/sql-dropdatabase.html).

The journal commits intent before submission and records acknowledgement separately from observed absence. A failed/lost acknowledgement remains `needs_attention` even when the database is absent; repeating execute observes rather than submitting another drop. Target and worker claims coordinate this journal's callers. A crashed worker or unresolved cleanup retains evidence and claims for operator inspection; this database example provides no automatic claim takeover or retry command. Do not erase those records to force a retry.

As with VM deletion, the final identity check and external administrative changes are not one atomic operation. The example assumes a stable explicitly selected server and coordinated administration. It has real local SQL and CLI evidence, not a live-lab cleanup claim. Generated test credentials are removed with the owned temporary cluster; live receipts/credentials remain under your ignored working directories.
