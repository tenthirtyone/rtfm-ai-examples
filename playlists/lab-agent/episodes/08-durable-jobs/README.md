# Your agent crashed. Did the VM get created?

Companion for [Lab Agent 08, issue #11](https://github.com/tenthirtyone/rtfm_ai/issues/11). This chapter adds a durable SQLite journal to the VM and Redis workflow from chapters 5–6. The local crash/restart, HTTPS adapter and Redis health tests have run. No live lab provisioning or video production is claimed.

## Run the demonstration

Use Node 24 or newer and `openssl` on PATH for HTTPS tests. No npm dependencies are needed. Node 24.4 emits an experimental SQLite warning.

```sh
npm run demo
npm test
npm run capture
```

`demo` replays `recordings/restart.json`. `capture` replaces that file by running the scenario again. It creates two owned temporary SQLite databases and short-lived workers, then sends SIGKILL only to its own worker. No Proxmox guest or shared service is involved.

The runner commits clone intent. A separate persistent lab fixture accepts the clone, and the worker kills itself before saving its task handle. A new worker reads the intent and reconciles the fixture's task and ownership records. It does not call clone again. The running task stays running. After explicit fixture completion, configuration, resize and start finish; a simulated guest-install failure becomes `needs_attention`. An explicit fixture-operator repair supplies evidence that allows the same job to finish. Each of the five operations has one submission.

This is a real process boundary and persistent local state. External task/resource states are deterministic fixtures, not recorded Proxmox behavior. The fixture can correlate a task by job ID; Proxmox cannot be assumed to provide the same correlation.

## Durable workflow

`jobs.ts` stores the resolved plan, resource ID, step state, task handle, evidence, recovery action and event history. SQLite uses WAL and synchronous FULL. Each intent commits before its external write. Only queued steps can submit. Once intent exists, subsequent attempts observe instead of assuming a broken connection means nothing happened.

`durable-proxmox.ts` connects the journal to the Proxmox and SSH adapters. Clone, configuration, disk resize, start and guest installation are separate steps. Configuration is checked against the persisted plan and management settings. Resize needs its successful task receipt and the approved disk size. Start needs the intended guest running. Installation needs verified SSH/cloud-init readiness before its intent is recorded.

One `advance()` call observes each unfinished step once and stops at the first incomplete step. Task polling is bounded by the invocation; the caller can resume later. API, SSH and health operations have timeouts. Readiness delays leave installation queued. A failure after install intent retains the partial guest and requires inspection or repaired service evidence; it does not silently rerun the package recipe.

`redis-service.ts` verifies the recipe marker and active/enabled service through the pinned SSH connection, then performs authenticated PING and disposable SET/GET/DEL checks through a temporary tunnel. It closes the tunnel after the check. Credentials are kept in separate private files, never in the plan or journal. The fixed guest recipe is included under `recipes/`.

This chapter assumes **one executor per job**. It does not implement distributed leases or make a SQLite commit atomic with Proxmox. Repeated requests and concurrent executors are chapter 9. Completed steps are not continuously monitored after the job finishes.

## Optional live workflow

These commands submit VM and guest operations. They are separate from the default demo/tests and were not run against the lab. Use the chapter 4 approval ledger, chapter 5 cloud-init template/verified SSH setup, and a fresh Debian/Ubuntu guest suitable for the included Redis recipe. `ssh` and `redis-cli` must be available on the runner. The existing template must have the QEMU guest agent configured for address discovery.

Copy `.env.example` to `.env`, set the Proxmox origin/token and verified CA path, and fill in `bootstrap.example.json` with your management key and pinned guest-host-key paths. Use token privileges for the intended provisioning operations described in chapter 5; the example token name does not grant those privileges.

```sh
# Begin an existing, exactly approved plan. Run once.
node --env-file=.env live.ts --begin-approved /absolute/path/to/plans.sqlite PLAN_ID bootstrap.example.json

# Observe/resume that same job in a later process.
node --env-file=.env live.ts --resume-approved /absolute/path/to/plans.sqlite PLAN_ID
```

Run from this episode directory. State lives under ignored `data/`: `jobs.sqlite`, `PLAN_ID.settings.json` and a mode-600 `PLAN_ID.credential`. The first invocation retains the complete approved plan and management settings before submission. Later invocations require the same exact plan approval and use the saved settings. They do not create a replacement credential. Output includes partial state and recovery guidance.

If initialization stops before a job is recorded, inspect retained local files before trying again; exclusive file creation prevents accidental replacement. Do not delete a journal or use a new job ID merely to retry an uncertain operation. Early four-step development databases are rejected by `live.ts`; they are not silently upgraded past disk preparation. Chapter 5's JSONL journal is also a different format.

## Recover a reviewed task handle

A missing clone handle remains `needs_attention`, even if an owned VM exists. Clone task IDs identify the source template, so matching a recent task or destination name alone cannot establish the original operation. The API's resize task type is `resize`. These details were checked against [upstream Proxmox Qemu API source](https://raw.githubusercontent.com/proxmox/qemu-server/master/src/PVE/API2/Qemu.pm); installed-release compatibility still needs live verification.

Stop the worker while reviewing. Inspect the original submission, timestamp, task log destination and exact ownership marker. If the relationship is unresolved, leave the job uncertain. Otherwise, copy `review.example.json` to ignored `data/review.json` and record the exact job, stage, task, reviewer and evidence basis. Do not include credentials.

```sh
# Full workflow: read Proxmox and update the local receipt; do not advance.
node --env-file=.env live.ts --recover-reviewed /absolute/path/to/plans.sqlite PLAN_ID data/review.json

# Standalone read-only recovery for clone/start in a chapter-8 job database.
node --env-file=.env recover-cli.ts --record-reviewed-task data/jobs.sqlite data/review.json
```

The full adapter supports clone, resize and start recovery. The standalone reader lacks the approved disk-size probe, so it cannot recover resize. Both paths use GET requests and update only local job state. A reviewed handle is an operator attestation plus fresh checks, not automatic proof of task provenance. A successful review records the handle, observation and reviewer evidence in one transaction. Queued/completed steps, existing receipts, failed observations and state changed during review are rejected. A running task stays running.

## Verification and limits

`npm test` covers actual worker SIGKILL/restart; lost HTTPS clone responses; reopened journals; running tasks; disk-size mismatch; boot readiness; failed and repaired guest-install evidence; ownership conflicts; reviewed recovery; and the live CLI's begin/resume path across separate processes. HTTPS is real and locally certificate-verified; Proxmox responses, SSH readiness and recipe installation in those tests are synthetic.

For the additional real Redis integration test, provide `redis-server` and `redis-cli` on PATH, or set `REDIS_SERVER` and `REDIS_CLI` to their absolute binary paths:

```sh
npm run test:redis
```

That test starts an owned loopback Redis process, verifies authenticated service health, stops it, observes failure, restarts it and verifies recovery. Its SSH/recipe transport is injected; it does not prove a guest installation. Temporary credentials, certificates, databases and owned processes are cleaned up. The recorded crash demo contains no credentials.

Live Proxmox permissions, real clone/resize behavior, guest SSH identity, package installation and recovery on the actual lab remain unverified.
