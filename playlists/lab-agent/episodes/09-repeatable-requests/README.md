# Run the same request twice without duplicates

Companion for [Lab Agent 09, issue #14](https://github.com/tenthirtyone/rtfm_ai/issues/14). The persistent request registry, ownership claims, reviewed executor recovery and concurrent-worker tests are implemented. The PostgreSQL adapter and CLI have real temporary-cluster verification; the Proxmox workflow has local HTTPS and CLI integration tests. This folder does not claim a live lab run or a produced video.

Use Node 24 or newer. Run `npm ci` to install the pinned `postgres` 3.4.9 driver for the PostgreSQL adapter; fixture demos do not contact a database.

```sh
npm run demo
npm test
npm run capture
```

`demo` replays `recordings/replay.json`. `capture` replaces it with a fresh local run using temporary SQLite databases. VM, role and database creation are explicitly **persistent deterministic fixtures**. The tests also launch independent Node processes to exercise concurrent target registration against a shared registry.

## Identity and ownership

`requests.ts` stores an exact request ID, kind, target and resource name. Database requests also specify an application role. Unknown fields are rejected. These are deliberately explicit resource intents, not natural-language similarity or a complete VM provisioning plan. The Proxmox adapter binds this intent and allocation to the full, exactly approved chapter-8 plan.

Registering the same ID and exact intent returns its existing allocation. Reusing an ID for a different intent fails. A genuinely new Redis request with a different name gets a separate VM ID from the configured pool. Pool allocation and resource-name claims commit together under `BEGIN IMMEDIATE`. VM IDs and names are exclusive across nodes in this shared cluster registry; database/role names remain scoped to their explicit server target. The supplied occupied-ID list is an observation, not a guarantee: the adapter checks external resources again before submission.

Database names are claimed within an explicit server target. Application roles are claimed at server scope too, so two database requests cannot accidentally share the same role. Matching a name does not establish ownership. The fixture records the request ID separately on each resource; a real adapter must prove the same provenance through its receipts and independently verified resource state.

`approve()` accepts only the exact stored intent. The demo and worker approve authored fixture requests to keep the demonstration short; they are not production approval interfaces.

## Execution and replay

Before an external submission, the registry durably records intent. Only a queued request whose resources are observed absent can submit. A broken response is reconciled; it never resets the request to queued. Owned and ready resources complete the request. Partial, conflicting or absent resources after intent produce `needs_attention` rather than a blind retry.

Completed requests are checked again when replayed. A verified replay returns `reused`; it does not call submit. Drift or loss of visibility produces `needs_attention`. An unmanaged resource occupying an allocated ID remains untouched. The caller must inspect or replan; the registry does not adopt, delete or silently pick a different resource after approval.

Each request has an atomic persistent executor claim. Another worker receives `busy` while that claim is held. Conflicting requests cannot both own the same target because resource claims are unique and durable. Claims are scoped to this shared SQLite registry; two unrelated registry files cannot coordinate the same lab.

Executor claims have **no timeout-based takeover**. A crashed worker can leave a claim behind. Do not delete it while an earlier worker might still execute an external write. The reviewed release command below removes only the observed executor claim. It preserves submission intent so the next worker reconciles rather than repeating the create. The Proxmox adapter uses this executor claim while advancing the saved chapter-8 workflow. Actual lab behavior remains unverified.

## Current evidence

The saved scenario creates one Redis fixture VM, replays it, creates a distinct VM for a new request, and creates/replays one fixture database with its role. Submission counts stay at one per request. It also shows a conflicting new request and an unmanaged resource conflict.

Tests cover changed identity, role/name conflicts, uncertain writes, unmanaged resources, same-request concurrency and two actual worker processes competing for one target. The process race verifies one accepted request and one fixture resource; it does not demonstrate real Proxmox concurrency or PostgreSQL behavior yet.

All persistent working state belongs under ignored `data/`. Temporary demo/test state is removed after use. The fixture commands require no credentials. The PostgreSQL commands below retain private application credentials under their ignored data directory.

## Recover an interrupted executor

```sh
npm run demo:recovery
npm run capture:recovery
```

The saved recovery scenario starts an owned worker, lets its external fixture commit a resource, then kills that worker before completion is recorded. The scenario waits for the actual child-process close event with SIGKILL before releasing its executor claim through a separate CLI process. A newly launched worker reconciles the resource and another replay reuses it. The external resource remains a fixture; process interruption and local persistence are real.

For a retained local registry, inspect the exact current claim:

```sh
node executor-cli.ts inspect data/requests.sqlite REQUEST_ID
```

Verify the previous worker has stopped and inspect its request intent and external task/resource evidence. Copy `executor-review.example.json` to ignored `data/executor-review.json`, record the exact claim token, reviewer and evidence, and set `previousWorkerStopped` to true only after verification. Then run:

```sh
node executor-cli.ts release-reviewed data/requests.sqlite data/executor-review.json
```

This command makes no resource API calls and launches no worker. It atomically compares/deletes that exact executor token and appends the review evidence. It neither resets the request nor removes resource claims, receipts or approval. A stale token, missing confirmation or empty evidence fails. Once another worker holds a new token, the earlier review cannot release it. A worker with the old token can no longer record state.

The stopped-worker confirmation is an **operator attestation**; the CLI does not discover or terminate arbitrary processes. In the test scenario, the owning parent supplies actual termination evidence. This mechanism is not a distributed fencing guarantee for an external API. Continue to use one shared registry and reconcile outstanding external operations before taking further action.

## Real PostgreSQL replay

```sh
npm ci
npm run demo:postgres
```

`recordings/postgres-replay.json` comes from a real, owned temporary PostgreSQL 16 cluster. The capture creates a database and application role, simulates a lost caller response after SQL completion, reopens the request registry, and replays the request. The database and role IDs remain unchanged. A distinct request creates a second database and role on the same server. An existing unmanaged database is rejected without creating its proposed application role.

To run the real integration checks or refresh that capture, provide PostgreSQL 16's `initdb` and `pg_ctl` binaries. `PG_BIN` defaults to `/usr/lib/postgresql/16/bin`; set it to your installation's binary directory if different. Run as a non-root OS user. These commands create and clean up their own loopback cluster; they do not use your configured application server:

```sh
npm run test:postgres
npm run capture:postgres
```

The additional tests remove an ownership marker, leave a partially created owned role, and run the viewer CLI across separate processes. The adapter reports uncertainty/conflict instead of resetting passwords, adopting existing names or recreating partial objects.

### Follow along against an explicitly selected server

Reuse chapter 7's dedicated non-superuser provisioning identity and verified SSH tunnel for a remote server. The adapter connects only to loopback. Keep the target ID stable for that server; a target label is configuration, not automatic server discovery.

Copy `postgres-request.example.json` and `postgres-target.example.json` into ignored `data/`. Edit their target IDs to match. The target file references a private mode-600 file containing the provisioning credential; it does not embed that credential. Choose database and role names that do not already exist.

```sh
mkdir -p data
node postgres-cli.ts register data/requests.sqlite data/request.json
# Review the displayed exact request before approving it.
node postgres-cli.ts approve data/requests.sqlite data/request.json
# This command creates the approved database and application role.
node postgres-cli.ts run data/requests.sqlite REQUEST_ID data/target.json
# Repeating the same ID verifies and reuses the existing objects.
node postgres-cli.ts run data/requests.sqlite REQUEST_ID data/target.json
```

`postgres-requests.ts` checks the database owner, a request marker on both database and role, restricted role flags, their catalog IDs, the matching retained provisioning receipt and an authenticated application `SELECT 1`. Matching names alone are insufficient. Comments are provenance markers within this trusted management workflow, not an authorization boundary against a database administrator who can rewrite them.

`database.ts` creates the role and its marker in one transaction. Database creation itself runs outside a transaction, as in chapter 7. A gap before the database marker or final receipt exists remains partial/conflicting and needs review; it is not automatically repaired. The adapter never reconstructs a missing password. Generated credentials are stored privately under `data/postgres/REQUEST_ID/` and omitted from command output and captures.

These examples verify real local SQL behavior. They do not claim live lab deployment, SSH-tunnel verification against your server or real Proxmox request replay.

## Proxmox request replay

```sh
npm run demo:proxmox
npm run capture:proxmox
```

The capture uses real locally trusted HTTPS and SQLite with synthetic Proxmox responses, SSH readiness and Redis installation. It leaves the first clone running across two request runs, completes that job, reopens the journal and replays it. A distinct approved plan creates a second VM. A third plan whose ID is occupied by an unmanaged guest stops without writing to it. There is one clone, resize and start per created VM.

`vm/` contains the chapter-8 runtime used here. `proxmox-requests.ts` requires the request ID, node, name and allocated VM ID to match an exactly approved plan. It also compares the saved full plan before resuming. A new top-level request may create one durable job. Subsequent calls only advance that saved job; each underlying step retains chapter 8's intent/task checks. A missing durable job after an uncertain outer submission is not recreated automatically.

The request executor claim stays held during the durable-job advance. Both ordinary replay and reviewed task recovery use that claim. A running task stays `running`. Completed jobs must still pass current ownership, configuration/readiness and service checks before returning `reused`. If a completed guest disappears or its service fails, the workflow reports the problem rather than recreating or reinstalling it.

### Optional live VM commands

These commands can submit real VM and guest operations and were not run against the live lab. Follow chapter 8's template, pinned SSH host identity, Redis tools and API permission setup. Use one stable Proxmox cluster configuration and shared request registry. This episode starts its own durable jobs; it does not import earlier JSONL or SQLite job state automatically.

Copy `.env.example` to `.env` and configure the API origin/token/verified CA. Fill in `vm/bootstrap.example.json`. First create and approve the full plan through the earlier planning workflow, then register that exact plan here:

```sh
mkdir -p data
node --env-file=.env vm-cli.ts register-approved data/requests.sqlite /absolute/path/to/plans.sqlite PLAN_ID
node --env-file=.env vm-cli.ts run-approved data/requests.sqlite /absolute/path/to/plans.sqlite PLAN_ID vm/bootstrap.example.json
# Repeat the same command to observe/resume/reuse the saved request.
node --env-file=.env vm-cli.ts run-approved data/requests.sqlite /absolute/path/to/plans.sqlite PLAN_ID vm/bootstrap.example.json
```

Registration inherits the exact existing plan approval and checks current inventory. It does not generate or approve a new VM plan. A genuinely new request needs a new approved plan ID, name and available allocation. An allocation collision is reported for review/replanning, not silently replaced.

State lives under ignored `data/vm/`: `jobs.sqlite`, per-plan management settings and private credentials. Settings are saved on first use and reused on later invocations; the bootstrap argument does not overwrite saved settings. Partial initialization retains its files for inspection. Keep the original credential and journal rather than deleting them to retry.

For a lost clone/resize/start handle, prepare a review based on `vm/task-review.example.json` using chapter 8's task-log and ownership checks. Once any interrupted executor has been reviewed/released, record the task evidence without advancing the workflow:

```sh
node --env-file=.env vm-cli.ts recover-task data/requests.sqlite /absolute/path/to/plans.sqlite PLAN_ID vm/bootstrap.example.json data/task-review.json
```

This path claims the request executor, checks the reviewed task against the owned resource, and updates only the local step receipt. The normal run command can then reconcile it. The live CLI's registration/resume behavior is tested against a local HTTPS fixture; real Proxmox permissions, guest provisioning and SSH behavior still require lab verification.
