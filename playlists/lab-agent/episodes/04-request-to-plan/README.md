# Turn “Launch a VM” into an executable plan

Companion to [Lab Agent 04, issue #7](https://github.com/tenthirtyone/rtfm_ai/issues/7). Local planning, reservation and approval are implemented and tested. Paid interpretation, live capacity collection, provisioning and video production remain unverified.

Use Node 24 or newer. No package dependencies are needed. Node 24.4 prints an experimental warning for its built-in SQLite module.

```sh
npm run demo
npm test
```

The demo starts with “Launch a new VM that runs Redis” and a labeled **authored proposal**. It resolves disclosed defaults, reserves capacity in an in-memory SQLite ledger, approves the exact plan, and rejects a changed size and an oversized request. No Proxmox client or lab mutation exists in this chapter.

## Follow along with local files

```sh
mkdir -p data
cp fixtures/proposal.json data/proposal.json
cp fixtures/defaults.json data/defaults.json
cp fixtures/inventory.json data/inventory.json
```

Use the fixture demo for fictional data. For real planning, replace inventory with freshly collected evidence from chapters 1–2 and defaults with your reviewed lab configuration. Do not refresh an old observation's timestamp to pass the check. `capturedAt` must describe actual collection within five minutes. The fixed-clock demo is explicit about evaluating the old fictional fixture at its recorded time.

The inventory must verify the configured template and runner IDs, node, bridge and storage. Include existing guest names and IDs. `availableMemoryMiB` and `availableDiskGiB` are current available amounts after existing resources, including the runner. `availableVcpuBudget` is your remaining allocation policy, not a physical-core or instantaneous CPU-utilization measurement. Reserve memory and storage headroom in defaults. The full-clone disk budget is the requested guest disk size; the existing template is already reflected in available storage.

```sh
node cli.ts plan data/proposal.json data/defaults.json data/inventory.json
```

The command prints the resolved plan and writes `data/plan-ID.json`. Review its resource name, selected VM ID, template, sizes, node, storage, network and `defaultsUsed` fields, then explicitly approve that file:

```sh
node cli.ts show REPLACE_WITH_PLAN_ID
node cli.ts approve data/plan-REPLACE_WITH_PLAN_ID.json
```

Approval is tied to the complete reserved plan. Editing the review file does not change the reservation or authorize the edit. Cancel and create a new plan to change it:

```sh
node cli.ts cancel REPLACE_WITH_PLAN_ID
```

Cancellation deletes only a local planning reservation. It does not delete any guest. This planning-only ledger must not be used to cancel already-executing jobs; execution and reconciliation arrive in later chapters. Reservations have no automatic expiry. A crash after reservation but before writing the review file can leave a reservation; inspect the local ledger rather than blindly retrying the same name.

The SQLite database defaults to ignored `data/plans.sqlite`; `LAB_PLAN_DB` can select a different local file. All planners for this one lab must use the same database. `BEGIN IMMEDIATE` covers ID selection, existing reservations, capacity checks and insertion. The concurrency test uses three independent processes and verifies that only two fit. Separate databases, external administrators and changes after the snapshot are outside that lock. The executor must recheck freshness and actual resources before provisioning.

This is a single-user teaching ledger, not a multi-user authorization service. Someone with write access to its database can change its records. `requireApproval()` checks exact stored plan equality; it does not authenticate a human identity.

## Optional model interpretation

```sh
cp .env.example .env
# Set your API key and an accessible model supporting Responses JSON-schema output.
chmod 600 .env
node --env-file=.env model.ts "Launch a new VM that runs Redis" > data/proposal.json
```

This makes one paid API request. Review its JSON before planning. The model can propose the Redis service, a name and sizes; null fields request named defaults. It cannot choose a node, template, VM ID, credentials, approval or executable shell command. Application validation rejects unsupported fields and invalid sizes. Missing name or network policy produces a focused request for those essentials. Schema validity alone does not prove the model understood the user's intent.

No guest IP is invented: this example supports an explicitly configured DHCP policy and leaves address discovery to readiness verification. VM IDs are selected from the configured pool after checking inventory and local reservations.

The model adapter follows [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs). It has not been run against the paid API. Tests verify application planning, not model quality. The next chapter executes the approved VM portion and retains task evidence.
