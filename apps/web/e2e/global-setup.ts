import { randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';
import argon2 from 'argon2';

const statePath = join(process.cwd(), 'apps/web/.playwright-e2e-state.json');

export default async function setup() {
  const base = new URL(process.env.DATABASE_URL!);
  const databaseName = `wivah_photo_e2e_${randomBytes(6).toString('hex')}`;
  const admin = new Client({ connectionString: base.href });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${databaseName}`);
  const database = new URL(base.href);
  database.pathname = `/${databaseName}`;
  database.search = '';
  const db = new Client({ connectionString: database.href });
  try {
    await db.connect();
    const migrationPath = join(process.cwd(), 'apps/api/prisma/migrations');
    const migrations = (await readdir(migrationPath, {withFileTypes:true})).filter(entry=>entry.isDirectory()).map(entry=>entry.name).sort();
    for (const migration of migrations) await db.query(await readFile(join(migrationPath,migration,'migration.sql'),'utf8'));
    const seed = spawn(process.execPath,[join(process.cwd(),'apps/api/prisma/seed.mjs')],{cwd:join(process.cwd(),'apps/api'),env:{...process.env,DATABASE_URL:database.href,NODE_ENV:'development'},stdio:'ignore'});
    const [seedCode] = await once(seed,'exit');
    if (seedCode !== 0) throw new Error('Photo browser test database seed failed');
    const adminEmail=`photo-e2e-${randomUUID()}@example.test`;
    const password='Photo E2E disposable passphrase';
    const adminId=randomUUID();
    await db.query(`INSERT INTO users(id,email,"passwordHash",status,"updatedAt") VALUES($1,$2,$3,'ACTIVE',NOW())`,[adminId,adminEmail,await argon2.hash(password,{type:argon2.argon2id,memoryCost:19456,timeCost:2,parallelism:1})]);
    await db.query(`INSERT INTO user_roles("userId",role) VALUES($1,'ADMIN')`,[adminId]);
    const api = spawn(process.execPath,[join(process.cwd(),'apps/api/dist/apps/api/src/main.js')],{cwd:join(process.cwd(),'apps/api'),env:{...process.env,NODE_ENV:'development',DATABASE_URL:database.href,PORT:'3195',WEB_ORIGIN:'http://127.0.0.1:5174',LOCAL_DEV_OTP_ENABLED:'true',OTP_HMAC_SECRET:randomBytes(32).toString('hex'),LOCAL_PASSWORD_AUTH_ENABLED:'true',ADMIN_PILOT_ENABLED:'true',PASSWORD_PILOT_RATE_LIMIT_SECRET:randomBytes(32).toString('hex'),PASSWORD_PILOT_REGISTER_PER_IP:'1000',RESEND_API_KEY:''},stdio:['ignore','pipe','pipe']});
    let apiOutput = '';
    api.stdout.setEncoding('utf8').on('data', (chunk) => { apiOutput += chunk; });
    api.stderr.setEncoding('utf8').on('data', (chunk) => { apiOutput += chunk; });
    api.unref();
    let ready=false;
    for(let attempt=0;attempt<100;attempt++) {
      try { if((await fetch('http://127.0.0.1:3195/api/v1/health')).ok) { ready=true; break; } } catch {}
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(!ready) {
      api.kill('SIGTERM');
      throw new Error(`Photo browser test API did not start on port 3195. Child process output: ${apiOutput || '(no output)'}`);
    }
    await writeFile(statePath,JSON.stringify({databaseUrl:database.href,databaseName,apiPid:api.pid,adminEmail,adminPassword:password}));
  } finally { await db.end().catch(()=>{}); await admin.end(); }
}
