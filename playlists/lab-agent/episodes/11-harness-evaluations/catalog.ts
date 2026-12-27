export type Evaluation = {id:string; chapter:string; files:string[]; evidence:string; assertions:string[]};
export const fixtures:Evaluation[] = [
  {id:'planning',chapter:'04-request-to-plan',files:['planner.test.ts'],evidence:'Synthetic inventory; real SQLite and competing local processes',assertions:['Missing target details require clarification','Insufficient capacity rolls back','Exact plan approval and resource reservations']},
  {id:'durability',chapter:'08-durable-jobs',files:['jobs.test.ts','durable.test.ts','proxmox-recovery.test.ts','recovery.test.ts','recover-cli.test.ts'],evidence:'Synthetic Proxmox/SSH/service state; real HTTPS, SQLite and worker processes',assertions:['Crash/restart does not duplicate submissions','Lost response remains uncertain until reconciled','Task success alone cannot establish disk or service readiness']},
  {id:'repeated-requests',chapter:'09-repeatable-requests',files:['requests.test.ts','executor-recovery.test.ts','proxmox.test.ts','vm-cli.test.ts'],evidence:'Synthetic resources; real HTTPS, SQLite, CLI processes and forced worker exit',assertions:['Repeated exact request reuses its allocation','Concurrent requests do not provision twice','Unrelated resources are not adopted or removed']},
  {id:'lifecycle',chapter:'10-lifecycle-and-access',files:['lifecycle.test.ts','concurrency.test.ts','proxmox.test.ts','recovery.test.ts','cli.test.ts'],evidence:'Synthetic VM state; real HTTPS, SQLite and CLI processes',assertions:['Runner and shared database server are protected','Changed impact invalidates approval','Lost response is not retried']},
];
export const services:Evaluation[] = [
  {id:'redis-health',chapter:'06-redis-service',files:['health.test.ts','service.test.ts'],evidence:'Real temporary loopback Redis; guest install and boot identity simulated',assertions:['Authenticated PING and write/read/delete','Restricted ACL rejects unrelated keys and administration','Process restart and service failure detected']},
  {id:'postgres-requests',chapter:'09-repeatable-requests',files:['postgres.integration.ts'],evidence:'Real temporary PostgreSQL cluster; no VM or remote lab',assertions:['Named database ownership and login verified','Replay/lost response does not create again','Partial ownership cannot claim success']},
  {id:'postgres-cleanup',chapter:'10-lifecycle-and-access',files:['cleanup.integration.ts'],evidence:'Real temporary PostgreSQL cluster; no VM or remote lab',assertions:['Only the approved database is removed','Shared server, other database, rows and roles remain','Lost drop acknowledgement is reported as uncertain']},
];
export function catalog(profile:string):Evaluation[] {
  if(profile==='fixtures')return fixtures;
  if(profile==='services')return services;
  if(profile==='all')return [...fixtures,...services];
  throw Error('Profile must be fixtures, services or all');
}
