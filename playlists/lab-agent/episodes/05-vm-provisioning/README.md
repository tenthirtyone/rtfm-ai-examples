# Create a VM and wait until it is ready

Companion for [Lab Agent 05, issue #8](https://github.com/tenthirtyone/rtfm_ai/issues/8). The workflow, Proxmox HTTPS adapter and SSH readiness invocation are implemented. Deterministic failure tests and local HTTPS adapter tests pass. Actual Proxmox provisioning, guest SSH/cloud-init verification and video production remain unverified.

Use Node 24 or newer. No npm dependencies are needed; Node 24.4 warns that its built-in SQLite module is experimental.

```sh
npm run demo
npm test
node demo.ts clone-fails
node demo.ts boot-fails
node demo.ts timeout
node demo.ts lost-response
node demo.ts wrong-host
node demo.ts ssh-fails
node demo.ts cloud-init-fails
```

Failure scenarios intentionally exit with code 1. The default demo creates an in-memory approved fixture plan and runs only `FixtureLab`. It never connects to Proxmox, performs SSH, creates a guest or installs software. `192.0.2.25` is a documentation address, not an observed guest address.

The workflow checks exact plan approval and calls a preflight adapter before beginning. It writes a new, exclusive journal under ignored `data/`, then records write intent before clone/configure/resize/start. Returned asynchronous handles are synced to disk before polling. A stopped task succeeds only with an `OK` exit status. Errors stop the workflow and retain evidence; they do not trigger destructive cleanup or automatic write retries.

A timeout means the observation window ended, not that the server stopped its task. `waitTask()` can observe an already-recorded handle without issuing another write. Starting the workflow with the same journal path fails rather than reissuing operations. Full restart reconciliation is a later chapter; creating a different journal path is not a safe retry strategy.

Readiness requires distinct evidence for a running VM, discovered address with a source, verified SSH host identity, a working management connection and completed cloud-init. The fixture supplies these booleans to test orchestration. It does not establish any of them on a real guest. `ProxmoxLab` obtains runtime/configuration and guest-agent evidence, then invokes SSH with a pinned host alias. The HTTPS integration test injects successful SSH proof; it is not a live guest test.

`planner.ts` and fixtures carry forward chapter 4's plan and approval contract. This demo's approval is explicitly synthetic; a real runner must load the user's persisted approved plan, recheck resource availability and retain the configured bootstrap identity. Current fixture modes exercise clone failure, boot failure, uncertain write outcome, task timeout, host-identity failure, SSH failure and incomplete cloud-init.

Source references for the adapter work: [Proxmox QEMU API implementation](https://github.com/proxmox/qemu-server/blob/master/src/PVE/API2/Qemu.pm) and [task API implementation](https://github.com/proxmox/pve-manager/blob/master/PVE/API2/Tasks.pm), inspected December 24, 2026. Installed-release schemas and privileges still need verification; current upstream source is not proof of an older node's exact API.

## Opt-in lab execution

The following command performs real API writes. It was **not run** during companion verification. First verify the exact methods, parameters and privileges against your installed Proxmox release. The adapter implements these operations:

| Operation | Request |
| --- | --- |
| Full clone | POST `/nodes/{node}/qemu/{template}/clone` with `full=1` |
| Configure stopped guest | PUT `/nodes/{node}/qemu/{vmid}/config` |
| Absolute disk size | PUT `/nodes/{node}/qemu/{vmid}/resize`, for example `16G`, never `+16G` |
| Start | POST `/nodes/{node}/qemu/{vmid}/status/start` |
| Observe task | GET `/nodes/{node}/tasks/{upid}/status` |
| Inspect guest | GET config, current status and agent network interfaces |

Use chapter 4 to create and approve a plan in a persisted local ledger using fresh real inventory. All active planning reservations must be in that same ledger. Keep this chapter's execution directory so its deterministic journal/metadata paths prevent accidental repeat execution of the same plan. Do not cancel an executing reservation through chapter 4's planning-only CLI.

```sh
cp .env.example .env
cp bootstrap.example.json data/bootstrap.json
# Edit both files for the verified lab and guest-management identity.
chmod 600 .env
node --env-file=.env live.ts --execute-approved /absolute/path/to/plans.sqlite PLAN_ID data/bootstrap.json
```

Create `data/` first if you have not run the demo. The API CA/token configuration follows chapter 2. Review `bootstrap.json` as well as the approved plan: guest user, SSH key paths, runner ID and reserve policy are operator configuration, not fields chosen by the model or bound by chapter 4's plan approval. The command retains a copy of that configuration and the public key in a local bootstrap record. It does not copy private-key contents or API credentials.

The template must already have cloud-init, a working QEMU guest agent and a compatible single `scsi0` disk. The adapter verifies the cloud-init drive and known template size. Enabling the guest-agent flag does not install its package. Prepare and test the template through chapter 1 before using it here.

Fresh preflight reads check visible IDs/names, template and runner presence, active bridge, free host memory and available target storage against all ledger reservations plus reserve policy. API visibility must include all relevant resources; a restricted list is not proof of ID availability. Existing storage is already reflected in available space. vCPU policy is established by the approved planning stage; this is not a full hypervisor capacity scheduler. External operators and separate ledgers are outside its lock.

The clone gets a `rtfm-plan:PLAN_ID` description. Later writes verify that exact marker and name and reject a template target. This is a teaching ownership marker, not tamper-proof authorization. Final readiness additionally checks the approved CPU, memory, disk and bridge configuration.

## Bootstrap SSH trust and address discovery

The adapter discovers IPv4 addresses through the owned VM's guest agent. It excludes loopback/link-local addresses and proceeds only when exactly one candidate remains. Missing or ambiguous results stay unready; it does not guess a guest IP. IPv6-only/multihomed guests require an adapted, explicit selection policy.

Through a trusted guest console or other verified bootstrap channel, obtain the guest SSH host public key and put it in the configured known-hosts file under alias `rtfm-PLAN_ID`. Verify the key before enrolling it; blind `ssh-keyscan` output is not identity proof. The file must exist before execution and may be populated after the guest boots while readiness polling runs. Use a guest-specific key, not a host key cloned unchanged across guests.

SSH runs without user SSH config, with strict host-key checking, a dedicated known-hosts file, `IdentitiesOnly=yes` and the configured management key. Its only remote command is `cloud-init status --wait`. Readiness requires exit 0 and a `status: done` line. Failed authentication, unknown/changed host key, degraded cloud-init, timeout or a different output format never becomes success. The command has a 15-second timeout; the workflow retries observation within its bounded polling count. No SSH connection was made during verification.

## If execution stops

Keep the bootstrap record, journal, VM ID and any UPID. A lost response may have created a resource. Do not delete those files or select a new plan ID to bypass the stop. Inspect actual tasks/resources first. If preflight failed before any write, the bootstrap file can still exist; inspect the evidence before deliberately removing that local record to retry. The runner does not provide automatic recovery or cleanup in this chapter. Durable restart reconciliation comes later.
