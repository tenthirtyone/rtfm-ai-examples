# First task: persist a new issue

Build a TypeScript/Node terminal issue tracker.

For this change, implement only:
- `add "title"`: save an open issue with a stable ID.
- `list`: show the saved issues in insertion order.
- Keep previous issues when adding another one.
- Allow a caller-selected data file for isolated demos and tests.

Acceptance: add two different titles in separate processes, then list both.
Do not add a server, database dependency, UI, or network integration.
