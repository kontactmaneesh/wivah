import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';

const statePath=join(process.cwd(),'apps/web/.playwright-e2e-state.json');
export default async function teardown() {
  let state:{databaseName:string;apiPid?:number}|undefined;
  try { state=JSON.parse(await readFile(statePath,'utf8')); } catch { return; }
  if(state.apiPid) { try { process.kill(state.apiPid,'SIGTERM'); } catch {} }
  const admin=new Client({connectionString:process.env.DATABASE_URL});
  try { await admin.connect(); await admin.query(`DROP DATABASE IF EXISTS ${state.databaseName} WITH (FORCE)`); }
  finally { await admin.end().catch(()=>{}); await rm(statePath,{force:true}); }
}
