# 12 — Run Your Lab Agent as a Service

Companion for [issue #18](https://github.com/tenthirtyone/rtfm_ai/issues/18). The local service, both request paths, exclusive runner lock, process restart and stopped-runner backup/restore have test evidence. Actual systemd installation, host reboot, live VM provisioning and live restore reconciliation remain unverified.

Keep this chapter beside chapter 9: `executor.ts` invokes its existing VM and database CLIs. It does not interpret natural language or grant new approvals. The two original requests first become the exact reviewed plans/requests demonstrated in chapters 4 and 9.

## Local verification

Requires Linux, Node 24+, `flock`, PostgreSQL 16 binaries and chapter 9's pinned dependencies:

```sh
npm ci --prefix ../09-repeatable-requests
npm test
```

Tests use owned temporary directories, a private Unix socket and a temporary loopback PostgreSQL cluster. They verify persistent status, explicit resume review, exclusive process ownership, one database creation and authenticated application access. The queue tests use synthetic VM outcomes; they do not claim a real Redis VM. No systemd service is installed by these commands.

For the complete local walkthrough, provide Redis server/CLI as well as PostgreSQL 16 binaries:

```sh
# Set these only if the tools are outside PATH.
export REDIS_SERVER=/absolute/path/to/redis-server
export REDIS_CLI=/absolute/path/to/redis-cli
npm run test:acceptance
npm run capture
npm run demo
```

`acceptance.ts` launches the actual service through `runner.sh` in separate processes and controls it through the Unix-socket CLI. Its Proxmox HTTPS server and SSH executable are explicitly local fixtures. The SSH fixture starts a real temporary Redis process and forwards local connections, so authenticated Redis health is real while guest installation/host identity are simulated. PostgreSQL is a real temporary cluster. No external SSH or Proxmox endpoint is contacted.

The run starts an approved Redis request, restarts the process while its clone task is running, verifies the paused queue retained that task, and resumes to service verification. It then completes the approved PostgreSQL request, stops the runner, backs up and restores state/config at the same absolute paths, starts paused, and replays both original requests against the retained local resources. The capture records one outer submission intent per request, four VM API writes, one Redis recipe submission and `reused` results for both requests after restore. Service health evidence is retained in the original request receipts.

`recordings/operations.json` is the saved observed run, not a live lab recording. `demo` only displays it. The acceptance test verifies process restart; it does not reboot a host or test systemd startup. The restore fixture preserves the same original absolute paths after retiring the source directories. It rechecks live local services, not a remote lab. Generated credentials and temporary processes are removed afterward; the capture omits passwords.

## Filesystem layout

| Location | Contents |
| --- | --- |
| `/opt/rtfm-ai-examples/` | Read-only checkout, including prior chapters and installed dependencies |
| `/etc/rtfm-lab/` | Private configuration, API environment, verified CA, pinned SSH known-hosts and credentials |
| `/var/lib/rtfm-lab/` | Request registry, approved plan ledger, queue, receipts and generated service credentials |
| `/var/lib/rtfm-lab/control.sock` | Mode-600 local control socket; no TCP listener |
| Separate protected backup location | Stopped-runner copies containing secrets; never commit these |

`config.example.json` fixes the selected PostgreSQL target, bootstrap settings and plan ledger. Put referenced secrets and configuration under `/etc/rtfm-lab/`; put all runtime receipts and databases under `/var/lib/rtfm-lab/`. Use absolute paths. Copy chapter 9's target/bootstrap examples and edit them for the verified runner. PostgreSQL access still uses its explicit loopback target, typically through the verified SSH tunnel from chapter 7. This service does not create that tunnel.

Install Node 24 at the path configured by `NODE_BIN` in the unit. The sample uses `/usr/bin/node`; change it if needed. The service account must have access to SSH, Redis CLI and configured CA/keys. Keep code writable only by the administrator. Create the `rtfm-lab` dedicated account and private state/config directories before installing the supplied unit; review the unit's paths and settings first. No installation is performed by this companion.

`runner.env` uses the chapter 9 `.env.example` variables: `PROXMOX_ORIGIN`, `PROXMOX_TOKEN_ID`, `PROXMOX_TOKEN_SECRET`, `PROXMOX_CA_FILE`. Keep it private. Use the dedicated API identity, verified hostname and CA. Persist the selected resolver/hostname configuration on the runner using its existing network management system. Never disable TLS or SSH host verification to make startup succeed.

## Control the service over SSH

Run commands as the dedicated account on the runner, for example through an authenticated SSH session and your configured `sudo -u rtfm-lab` access. All commands below assume that account, working directory `/var/lib/rtfm-lab`, and Node 24. The service socket permits that user (and local administrators), not arbitrary network clients.

```sh
CHAPTER=/opt/rtfm-ai-examples/playlists/lab-agent/episodes
SOCKET=/var/lib/rtfm-lab/control.sock
node "$CHAPTER/12-operate-the-harness/cli.ts" "$SOCKET" status
node "$CHAPTER/12-operate-the-harness/cli.ts" "$SOCKET" pause
```

Pause prevents the next execution; it does not cancel an already submitted job. Wait until status reports `executing: false` before changing configuration. A graceful stop waits for the current child command. A forced stop may leave an executor claim; inspect and use chapter 9's reviewed recovery procedure rather than clearing it automatically.

Register the PostgreSQL request using chapter 9, from the state directory, before enqueueing:

```sh
node "$CHAPTER/09-repeatable-requests/postgres-cli.ts" register requests.sqlite /etc/rtfm-lab/request.json
# Read the exact displayed request first.
node "$CHAPTER/09-repeatable-requests/postgres-cli.ts" approve requests.sqlite /etc/rtfm-lab/request.json
node "$CHAPTER/12-operate-the-harness/cli.ts" "$SOCKET" enqueue REQUEST_ID
```

For Redis, use chapter 4 with `LAB_PLAN_DB=/var/lib/rtfm-lab/plans.sqlite` to create and review the full plan against fresh inventory. Register the approved plan using chapter 9's `vm-cli.ts register-approved`, with `/var/lib/rtfm-lab/requests.sqlite` and the absolute plan ledger path. Load the private API environment for that command. Enqueue the resulting plan ID through the same local CLI. The service never invents a new allocation or edits approved instructions.

The queue begins paused after every process start, including reboot or restore. Fill in `resume-review.example.json` only after checking the original runner/executors are stopped and retained jobs agree with current target inventory. Then:

```sh
node "$CHAPTER/12-operate-the-harness/cli.ts" "$SOCKET" resume /etc/rtfm-lab/resume-review.json
```

The review is an operator attestation, not automatic discovery or cross-host fencing. Only one runner may use a restored identity/registry. Do not run the source and replacement concurrently. The local `flock` excludes only processes using the same local state directory. Always launch through `runner.sh` or the unit, never directly through `service.ts`.

The service serially observes running jobs through the existing commands. An uncertain/failed command becomes `needs_attention`; it is not blindly retried. Pause, inspect the original request and job journals, complete any chapter 9 executor/task recovery, then request reconciliation explicitly:

```sh
node "$CHAPTER/12-operate-the-harness/cli.ts" "$SOCKET" reconcile REQUEST_ID
# Review and resume again after resolving the cause.
```

Reconciliation queues the original request ID. The original journal decides whether observation, advancement or attention is appropriate; no allocation or intent record is erased. Completed queue items retain their status on repeated enqueue. Queue completion is a historical result; it is not continuous service monitoring. Use chapter 9's explicit replay/health checks for current service health.

## Backup and restore

Stop the service and all manual chapter CLI processes before backup. Pausing alone is insufficient. The wrapper acquires the same exclusive runner lock, then copies stopped databases (including any WAL files), receipts, credentials and config. It excludes the runtime socket/lock. This is a harness-state backup, not a backup of VM disks or application data.

```sh
# Administrator: systemctl stop rtfm-lab
# Dedicated account, after confirming no manual workers remain:
NODE_BIN=/usr/bin/node "$CHAPTER/12-operate-the-harness/snapshot.sh" backup \
  /etc/rtfm-lab /var/lib/rtfm-lab /protected/backups/rtfm-lab-RUN_ID
```

Use a new backup directory. The backup contains secrets and must be stored with restricted access. The copier rejects symlinks and special files. It does not capture arbitrary external paths, system packages, DNS configuration or code: retain the exact code revision, Node/dependency versions and runner configuration separately. Stop direct CLI callers as well; they do not participate in the service lock.

For a disposable replacement runner, first fence/stop the source runner. Restore to the same absolute config/state paths because receipts and settings contain absolute credential references. Create those two empty private directories owned by the dedicated account, install the matching code/runtime, then:

```sh
NODE_BIN=/usr/bin/node "$CHAPTER/12-operate-the-harness/snapshot.sh" restore \
  /etc/rtfm-lab /var/lib/rtfm-lab /protected/backups/rtfm-lab-RUN_ID
```

Restore refuses nonempty destinations and marks interrupted work for attention. It leaves the queue paused. Inspect original request/task IDs, ownership and current service state before enabling execution; preserve uncertain records. A partially copied restore is left inspectable and must not be started as a valid restore. The local test restores SQLite state and private config at the original paths; it does not establish remote resource reconciliation.

## Operations and acceptance still to perform

Use `systemctl status rtfm-lab` and `journalctl -u rtfm-lab` for process status; inspect the private request/queue journals for operation details. Logs intentionally omit subprocess stdout and credentials. For updates or credential rotation, pause and drain, stop, back up, update the reviewed code/config, then restart paused and verify connectivity before resuming. Saved VM settings are not overwritten by changing bootstrap JSON; inspect them before attempting a change.

The discovery record observed a node certificate expiring **2027-02-11**. Check the actual certificate at deployment time. Renew it using the lab's established certificate process, replace verified CA/trust material where necessary, and rerun the chapter 2 read-only connectivity check. Re-test pinned SSH identity after an intentional guest key change. No renewal or network change is executed here.

The production acceptance run still needs actual systemd installation on the dedicated runner, a runner reboot with retained job status, a Redis VM with authenticated health checks, a named PostgreSQL database with application access, and a disposable restore reconciled against live inventory before writes resume. These are pending lab operations, not results implied by local tests.
