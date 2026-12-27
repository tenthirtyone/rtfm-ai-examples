# Deployment handbook

## staging
Staging deployment uses npm run deploy:staging. Before running the command, set TARGET=staging. Production uses a separate release procedure. This section describes the current staging workflow.

## rollback
To restore the previous release after a bad rollout, run npm run release:restore. The command requires the previous release identifier from the deployment log. Do not guess that identifier.
