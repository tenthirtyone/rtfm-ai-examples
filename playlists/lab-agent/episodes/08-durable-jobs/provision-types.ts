import type {Plan} from './planner.ts';
export type Task={status:'running'|'stopped';exitstatus?:string};
export type Readiness={running:boolean;address:string|null;addressSource:string|null;hostIdentityVerified:boolean;sshConnected:boolean;cloudInitComplete:boolean};
export type Lab={preflight(plan:Plan):Promise<void>;clone(plan:Plan):Promise<string>;configure(plan:Plan):Promise<string|null>;resize(plan:Plan):Promise<string|null>;start(plan:Plan):Promise<string>;task(handle:string):Promise<Task>;ready(plan:Plan):Promise<Readiness>};
