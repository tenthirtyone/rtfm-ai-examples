# Build an Agent That Runs Your Lab

Viewer companions for the twelve-chapter Lab Agent plan. These are self-contained teaching examples, not a copy of the current Atlas application. No lab deployment or video completion is implied by their presence.

- [01 — Start with the Lab](episodes/01-lab-and-runner/README.md): configuration, capacity checks, bootstrap preview and manual runner verification. Offline tests pass; real template and runner deployment remain pending.

- [02 — Talk to Proxmox from TypeScript](episodes/02-proxmox-api/README.md): typed inventory client and actual HTTPS fixture tests; live lab ACL verification remains pending.

- [03 — Give Your Agent a Proxmox Skill](episodes/03-proxmox-skill/README.md): versioned instructions, manifest loader and validated inventory dispatch; live model/lab behavior remains unverified.

- [04 — Turn a Request into a Plan](episodes/04-request-to-plan/README.md): disclosed defaults, SQLite capacity reservations and exact-plan approval; live interpretation and lab execution remain unverified.

- [05 — Create a VM and Wait Until It Is Ready](episodes/05-vm-provisioning/README.md): task journaling, Proxmox adapter and SSH readiness checks; local adapter tests pass, live provisioning remains unverified.

- [06 — Ask Your Agent for a Redis VM](episodes/06-redis-service/README.md): fixed guest recipe, VM/service workflow and authenticated checks with real local Redis evidence; live guest installation/reboot remain unverified.

- [07 — Create a PostgreSQL Database](episodes/07-postgres-database/README.md): guest bootstrap, explicit server reuse and SQL adapter; real local database checks pass, live guest deployment remains unverified.

- [08 — Your Agent Crashed](episodes/08-durable-jobs/README.md): durable provisioning journal, reviewed task recovery and Proxmox/Redis integration; local crash/HTTPS/Redis tests pass, live lab recovery remains unverified.

- [09 — Repeatable Requests](episodes/09-repeatable-requests/README.md): request identity, concurrency, reviewed crash recovery, real PostgreSQL replay and Proxmox integration; local tests pass, live lab remains unverified.

- [10 — Lifecycle and Access](episodes/10-lifecycle-and-access/README.md): scoped VM lifecycle/recovery and real shared-PostgreSQL database cleanup; local tests pass, live lab remains unverified.

- [11 — Harness Evaluations](episodes/11-harness-evaluations/README.md): seven regression suites with separate fixture and real local service evidence, persistent reports and nonzero failure exits; live lab remains unverified.

- [12 — Operate the Harness](episodes/12-operate-the-harness/README.md): private local CLI, service process, restart, backup/restore and both request paths with real local Redis/PostgreSQL evidence; systemd deployment and live lab acceptance remain unverified.
