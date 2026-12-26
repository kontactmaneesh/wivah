import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRoleName, UserStatus } from '@prisma/client';
import argon2 from 'argon2';

function isLoopback(host) {
  return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host.toLowerCase());
}

if (process.env.NODE_ENV !== 'development' || process.env.ADMIN_PILOT_ENABLED !== 'true') {
  throw new Error('Admin provisioning is available only when the local admin pilot is enabled in development.');
}
if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Run this command in an interactive terminal.');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required in apps/api/.env.');
const databaseUrl = new URL(process.env.DATABASE_URL);
if (!isLoopback(databaseUrl.hostname)) throw new Error('Refusing to provision an administrator in a non-local database.');

const prompt = createInterface({ input: stdin, output: stdout });
const questionHidden = (label) => new Promise((resolve, reject) => {
  let answer = '';
  stdout.write(label);
  stdin.setEncoding('utf8');
  stdin.setRawMode(true);
  const finish = (value) => {
    stdin.off('data', onData);
    stdin.setRawMode(false);
    stdout.write('\n');
    resolve(value);
  };
  const onData = (chunk) => {
    for (const character of chunk) {
      if (character === '\u0003') {
        stdin.off('data', onData);
        stdin.setRawMode(false);
        stdout.write('\n');
        reject(new Error('Provisioning cancelled.'));
        return;
      }
      if (character === '\r' || character === '\n' || character === '\u0004') return finish(answer);
      if (character === '\u007f' || character === '\b') answer = answer.slice(0, -1);
      else if (character >= ' ') answer += character;
    }
  };
  stdin.on('data', onData);
  stdin.resume();
});

let prisma;
try {
  const email = (await prompt.question('Admin email: ')).trim().toLowerCase();
  prompt.close();
  const password = await questionHidden('Admin password (hidden): ');
  const confirmation = await questionHidden('Confirm password (hidden): ');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  if (password.length < 5 || password.length > 128) throw new Error('Use a password from 5 to 128 characters.');
  if (password !== confirmation) throw new Error('Passwords do not match.');
  const hash = await argon2.hash(password, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const wasReset = await prisma.$transaction(async (tx) => {
    const adminCount = await tx.userRole.count({ where: { role: UserRoleName.ADMIN } });
    if (adminCount) {
      const existingAdmin = await tx.user.findFirst({
        where: { email, roles: { some: { role: UserRoleName.ADMIN } } },
        select: { id: true, status: true },
      });
      if (!existingAdmin) throw new Error('An administrator already exists under a different email. A second administrator is disabled.');
      if (existingAdmin.status !== UserStatus.ACTIVE) throw new Error('The existing administrator is not active.');
      await tx.user.update({ where: { id: existingAdmin.id }, data: { passwordHash: hash } });
      return true;
    }
    const existing = await tx.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw new Error('That identifier is already in use. Choose another admin email.');
    const user = await tx.user.create({ data: { email, passwordHash: hash, status: UserStatus.ACTIVE } });
    await tx.userRole.create({ data: { userId: user.id, role: UserRoleName.ADMIN } });
    return false;
  });
  stdout.write(`${wasReset ? 'Local administrator password updated' : 'Local administrator provisioned'}. The password was not stored in plaintext.\n`);
} finally {
  prompt.close();
  if (stdin.isTTY) stdin.setRawMode?.(false);
  await prisma?.$disconnect();
}
