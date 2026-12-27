# Ask your agent to create a PostgreSQL database

Companion to [Lab Agent 07, issue #10](https://github.com/tenthirtyone/rtfm_ai/issues/10). The database adapter, fixed guest recipe and explicit new-server/reuse workflows are implemented. Real local PostgreSQL tests pass. Live Proxmox/SSH/package-install verification and video production remain pending.

## Replay or reproduce

Use Node 24 or newer:

```sh
npm ci
npm run demo
```

The replay records actual PostgreSQL 16.9 operations in a temporary local cluster. It creates two databases with separate owner/application roles through a dedicated non-superuser provisioning identity. Both application logins run SELECT 1 and verify their current database, role and database owner. The capture also checks wrong-password rejection, cross-database denial, denial of CREATE DATABASE to the application, and unchanged behavior when a database name already exists.

Both requests use the same endpoint and postmaster start timestamp; no VM is created by this adapter. This establishes database-server reuse, not a Proxmox deployment.

To run the integration checks and replace the capture:

```sh
npm test
npm run capture
# If PostgreSQL binaries are elsewhere:
PG_BIN=/path/to/postgresql/bin npm test
```

`initdb` and `pg_ctl` are required; the default directory is `/usr/lib/postgresql/16/bin`. Run as an ordinary user because PostgreSQL refuses root initialization. The test owns its cluster, loopback port, private temporary socket directory and credentials. Local socket trust applies only to that temporary test cluster; TCP connections use SCRAM authentication. Cleanup stops only the owned cluster and removes its files. No system service or existing database is touched.

Recorded version provenance is not a recommendation to keep an outdated patch release. Use your distribution's maintained PostgreSQL 16 package for reproduction. The adapter's role-membership behavior is specifically tested on PostgreSQL 16.

## Use a selected existing server

Choose a managed server explicitly. For a remote guest, first establish a verified SSH tunnel to its loopback PostgreSQL endpoint. The adapter requires a loopback address; it does not send plaintext database credentials to a remote network address.

```sh
mkdir -p data
cp target.example.json data/target.json
# Set the actual target ID, tunnel port, provisioning role and private credential-file path.
node cli.ts --create data/target.json notes notes_app
node cli.ts --create data/target.json reports reports_app
```

These commands mutate the selected database server and were not run against your lab. The database and application-role names are required; no name or target is invented for an underspecified request. The target's credential file must be mode 600 or stricter. The provisioning role must have CREATEDB and CREATEROLE and must not be a superuser. Its permissions are powerful: keep it separate from the application identity and outside model context.

Names use a deliberately small lowercase identifier contract and are double-quoted in SQL. Values in catalog lookups use parameters. The generated application password is 32 random bytes encoded as hexadecimal; it never comes from model text. PostgreSQL utility DDL requires identifier/literal construction, so the password literal is limited to that generated hex alphabet. No arbitrary SQL is accepted from the request.

The adapter checks existing database and role names before any write. It does not adopt an existing database, change its owner or reset a role's password. A concurrent conflicting create can still leave a partial role; that is recorded and requires inspection.

## Ownership and access policy

The provisioning identity creates the application role without superuser, role-creation, database-creation, replication or row-security-bypass privileges. It receives SET ROLE membership needed to create a database owned by the application. That membership remains part of the provisioning identity's administrative access; it is not granted to unrelated applications.

CREATE DATABASE runs outside a transaction. The new database initially disallows connections while PUBLIC privileges are removed and owner access is established. The application then connects with its own credential, restricts PUBLIC schema access and verifies SELECT 1, current role, database and ownership. This example makes the application the database owner, so it can perform owner-level operations within its database. It is not a least-privilege application runtime-role design.

Credentials are stored in mode-600 files under ignored `data/`; reports contain only file references. Reports retain the last phase when creation fails. Do not blindly rerun or remove partial roles/databases: inspect the named target and existing objects first. There is no automatic rollback across role creation and CREATE DATABASE. Driver errors that could contain statements/passwords are replaced with a concise partial-job report.

The composition tests simulate VM creation and guest installation while using real PostgreSQL for both database requests. They establish orchestration and SQL behavior, not a successful Proxmox deployment.

References: PostgreSQL 16 [CREATE DATABASE](https://www.postgresql.org/docs/16/sql-createdatabase.html), [CREATE ROLE](https://www.postgresql.org/docs/16/sql-createrole.html), and [GRANT](https://www.postgresql.org/docs/16/sql-grant.html); checked December 24, 2026. The Node driver is pinned to `postgres` 3.4.9 in the lockfile.

## Bootstrap a new managed server

The self-contained runtime copies chapter 5's VM executor and chapter 6's verified-SSH pattern. Review those chapters' requirements: known template, working guest agent, fresh capacity, dedicated API privileges, guest-management identity, trusted host-key enrollment and retained task evidence. The new recipe targets a **fresh Ubuntu 24.04 guest with systemd** and PostgreSQL 16 packages. It refuses pre-existing PostgreSQL installation directories or an installed PostgreSQL 16 package.

This chapter's planner accepts the `postgres` service. Its illustrative starting allocation is 2 vCPUs, 4 GiB memory and 40 GiB disk; replace fixture defaults and inventory with actual evidence before real planning.

```sh
mkdir -p data
cp fixtures/proposal.json data/proposal.json
cp fixtures/defaults.json data/defaults.json
cp fixtures/inventory.json data/inventory.json
# Replace defaults and inventory with current verified lab values.
node plan-cli.ts plan data/proposal.json data/defaults.json data/inventory.json
node plan-cli.ts show PLAN_ID
node plan-cli.ts approve data/plan-PLAN_ID.json
```

Do not update a fictional timestamp to make it pass a freshness check. The fixture files are examples of the shape, not observations of your lab. The approval binds the full resolved VM plan. Review bootstrap settings separately: they configure the management user/key and reserve policy.

```sh
cp .env.example .env
cp bootstrap.example.json data/bootstrap.json
# Configure verified Proxmox credentials/CA and actual guest identity paths.
chmod 600 .env
node --env-file=.env live.ts --new-server data/plans.sqlite PLAN_ID data/bootstrap.json notes notes_app
```

This command performs real VM and guest writes when run. It was not executed during verification. It creates the approved VM, applies the fixed `recipes/postgres-v1.sh`, verifies the dedicated provisioning login through a host-key-verified SSH tunnel, records the managed server, then creates the explicitly named database and application role.

The recipe installs the distribution's PostgreSQL 16 package, configures a loopback listener and SCRAM TCP authentication, and creates the non-superuser `rtfm_provisioner` role with CREATEDB/CREATEROLE. Guest-local administration uses PostgreSQL peer authentication. The managed SSH user needs non-interactive sudo to apply this reviewed recipe. No model-supplied shell or SQL is executed.

A generated provisioning password is saved mode 600 before provisioning and sent to the fixed recipe over encrypted SSH stdin. The server record in ignored `data/servers/` contains a protected credential reference and phase/status. Package version selection follows the guest's repositories; record the installed version when filming. Recipe version `v1` is not a package version.

## Reuse that server

After successful bootstrap, use the **same** approved server plan ID:

```sh
node --env-file=.env live.ts --existing-server data/plans.sqlite PLAN_ID data/bootstrap.json reports reports_app
```

This path has no call to clone, configure, start or reinstall the guest. It reads the selected server record, verifies the existing guest's ownership/configuration/readiness, opens a fresh tunnel and creates only the requested SQL objects. An absent or partial server record fails; it does not silently create another VM. Database names and application roles remain mandatory.

The public report's localhost port describes a temporary tunnel that closes after verification. It is not a permanent application endpoint. For application use, establish a new verified SSH tunnel from the intended client to the guest's loopback port 5432 and use the application credential reference. Keep the provisioning credential separate. The standalone `cli.ts --create` path above can also target an explicitly configured existing server through your own verified tunnel.

## Partial outcomes

A failed VM task retains the VM journal. A failed recipe leaves a partial server record, the local credential reference and any known VM evidence; it does not claim a usable server. Once server verification succeeds, a later database failure is reported independently and does not imply the VM disappeared. No automatic cleanup destroys a guest, role or database.

Inspect retained state before retrying. This chapter deliberately does not recover uncertain writes or adopt partial objects. Durable job reconciliation is the next chapter. Do not remove records or create another plan ID just to bypass a failed attempt.
