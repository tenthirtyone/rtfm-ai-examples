# Ask your agent for a Redis VM

Companion to [Lab Agent 06, issue #9](https://github.com/tenthirtyone/rtfm_ai/issues/9). The authenticated health check, fixed guest recipe, VM/service orchestration and protected credential files are implemented. Real local Redis checks and orchestration tests pass. Guest installation, SSH tunneling, actual guest reboot verification and video production remain unverified.

## Review the actual local evidence

Use Node 24 or newer:

```sh
npm run demo
```

The committed replay contains actual Redis process observations, not authored successful replies. It verifies authenticated PING, a unique disposable SET/GET/DEL/EXISTS cycle, rejection of missing/wrong credentials and an administrative command, a failed check while stopped, and a successful check after restarting the same owned process.

The service was bound to loopback, with the default user disabled and a named `rtfm` user limited to `rtfm:*` keys and the commands needed by this check. No Redis service was installed, no shared daemon was restarted, and no Proxmox VM was created. Process restart is **not** proof of service persistence after a guest reboot.

## Reproduce with installed binaries

```sh
npm test
npm run capture
```

These commands require `redis-server` and `redis-cli` on PATH. Alternatively specify absolute paths:

```sh
REDIS_SERVER=/path/to/redis-server REDIS_CLI=/path/to/redis-cli npm test
REDIS_SERVER=/path/to/redis-server REDIS_CLI=/path/to/redis-cli npm run capture
```

Verification used Ubuntu's `redis-server` and `redis-tools` packages `5:7.0.15-1ubuntu0.24.04.6`, downloaded through the configured package manager and extracted into a temporary directory without system installation. The executable reports Redis 7.0.15; the package revision includes distribution changes. The binaries are not committed. Use an appropriately maintained distribution package for your own environment; this version is provenance, not a claim that it is universally current.

`local.ts` launches a foreground child process on a temporary loopback port, generates an ephemeral random credential and writes a mode-600 temporary configuration. It terminates only that child and removes its configuration afterwards. Capture overwrites `recordings/local-service.json` only after all assertions pass. A forced external termination can prevent cleanup.

## Check an intended client path

Once a service exists with the same named-user contract, save its generated 64-character lowercase hexadecimal credential in a private file and run:

```sh
node check.ts 127.0.0.1 16379 /absolute/path/to/private-credential
```

The example endpoint can be a local end of a verified SSH tunnel to the guest. It is not an already-created tunnel or a discovered lab endpoint. The client reports a protected file reference, never the password. `REDISCLI_AUTH` carries the credential to the child process rather than placing it in command arguments. The file must be mode 600 or stricter; it remains the caller's responsibility to store it outside Git and traces.

The write check uses a random `rtfm:health:` key with a 60-second expiry and `NX`; it removes the key on success and attempts cleanup on failure. It never flushes the database. Commands have a bounded timeout and output size. Failures produce a nonzero exit instead of a successful endpoint report.

Redis authentication does not encrypt network traffic. Keep this plaintext client on loopback or an authenticated encrypted tunnel; a direct remote deployment needs its own verified transport and access policy. The guest recipe binds Redis to loopback; the intended client path is a verified SSH tunnel.

Implementation references: [Redis security and authentication](https://redis.io/docs/latest/operate/oss_and_stack/management/security/) and [Redis CLI](https://redis.io/docs/latest/develop/connect/cli/), checked December 24, 2026.

## Run the complete VM-to-service workflow

This folder includes chapter 5's runtime files, so it does not depend on a sibling directory at execution time. Use chapter 4 to create and approve a fresh Redis plan in a persisted ledger. Before executing, review chapter 5's Proxmox privilege, template, guest-agent, capacity, host-key enrollment and recovery requirements. The copied runtime retains those limitations.

The guest must be a fresh dedicated Debian/Ubuntu VM with systemd, cloud-init and the QEMU guest agent. The managed guest user needs non-interactive sudo for the reviewed recipe. The recipe refuses a previously installed `redis-server` package or its own existing paths; it does not migrate or overwrite an existing Redis deployment.

```sh
mkdir -p data
cp .env.example .env
cp bootstrap.example.json data/bootstrap.json
# Fill in actual API credentials, trusted CA, guest key paths and runner configuration.
chmod 600 .env
node --env-file=.env live.ts --execute-approved /absolute/path/to/plans.sqlite PLAN_ID data/bootstrap.json
```

This opt-in command creates the approved VM, verifies its readiness, and installs the service. It was not run against a lab during verification. Do not first execute the same plan with chapter 5 and then use this command to bypass an existing job; this is the combined workflow for a fresh plan.

`recipes/redis-v1.sh` is a fixed reviewed script. The model never supplies shell text. It installs the distribution Redis package, disables the default service newly introduced by that installation, writes a separate loopback configuration and enables `rtfm-redis.service`. It uses a named restricted Redis user, an append-only data file and a dedicated data directory. The package version is selected by the guest's configured distribution repositories; record the actual installed version when filming. “v1” versions the recipe, not the Redis package.

The credential is generated locally, written with mode 600 under ignored `data/services/`, and sent over the verified SSH connection through stdin. It is absent from SSH command arguments and returned reports. The guest config is readable by root and the service's `redis` group. The report returns a credential file reference. Keep both the local credential file and guest configuration out of captures and Git.

A recipe failure, lost SSH response or failed health check returns a partial result with the completed phase retained. It does not claim success from an enabled systemd unit alone. Inspect actual guest state before retrying: the exclusive credential/bootstrap records deliberately prevent blind replay. No automatic rollback deletes the VM or Redis data.

## Verify through the intended client path

After installation, the runner opens a temporary, host-key-verified SSH tunnel to the guest's `127.0.0.1:6379`, authenticates through that tunnel, and performs the disposable check. The tunnel is closed afterwards. Its temporary port in the health report is historical evidence, not a permanent endpoint.

For an application or manual check, open a new tunnel from the intended client. Use the same verified guest identity and `rtfm-PLAN_ID` host-key alias; replace every placeholder below:

```sh
ssh -F /dev/null -N \
  -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o HostKeyAlias=rtfm-PLAN_ID \
  -o UserKnownHostsFile=/absolute/path/to/verified-guest-known-hosts \
  -o GlobalKnownHostsFile=/dev/null -o IdentitiesOnly=yes \
  -o ExitOnForwardFailure=yes -i /absolute/path/to/guest-management-private-key \
  -L 127.0.0.1:16379:127.0.0.1:6379 lab@VERIFIED_GUEST_IP
```

In a second terminal, use `node check.ts 127.0.0.1 16379 CREDENTIAL_FILE`. Redis is not exposed to every lab host. A different direct-client network policy would need explicit binding, firewall and transport changes; it is not silently enabled here.

## Verify after a guest reboot

The initial successful service report records `/proc/sys/kernel/random/boot_id` through the verified management connection. Reboot only the intended owned guest using your approved lab procedure. Once it returns, run the observation-only mode:

```sh
node --env-file=.env live.ts --verify-after-reboot /absolute/path/to/plans.sqlite PLAN_ID data/bootstrap.json
```

This mode does not create a VM, reinstall Redis or initiate a reboot. It checks guest ownership/configuration/readiness, requires a different boot ID, opens the tunnel and repeats the authenticated service check with the original credential. A same-boot check cannot pass as reboot evidence. A failed check does not produce new successful reboot evidence.

The local test supplies synthetic boot IDs while testing against a real disposable Redis process. It establishes the comparison logic only. Actual persistence through a VM reboot and successful guest package installation remain production verification steps.
