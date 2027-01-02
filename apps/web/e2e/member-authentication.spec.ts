import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';
import argon2 from 'argon2';

const api = 'http://127.0.0.1:3195/api/v1';
const origin = 'http://127.0.0.1:5174';
const statePath = join(process.cwd(), 'apps/web/.playwright-e2e-state.json');

test('verified email registration creates a private member account and session', async ({ page }) => {
  test.setTimeout(60_000);
  const state = JSON.parse(await readFile(statePath, 'utf8')) as { databaseUrl: string };
  const db = new Client({ connectionString: state.databaseUrl });
  await db.connect();
  const email = `auth-e2e-${randomUUID()}@example.test`;
  try {
    const bypass = await page.request.post(`${api}/auth/member/register`, {
      headers: { Origin: origin },
      data: { email, password: 'member registration passphrase', signupProfile: { displayName: 'Bypass', gender: 'WOMAN', dateOfBirth: '1995-04-12' } },
    });
    expect(bypass.status()).toBe(401, 'direct registration without proof is rejected');
    await page.route('**/api/v1/auth/password-pilot', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
    await page.goto('/register');
    await expect(page.getByLabel('Email address')).toHaveAttribute('autocomplete', 'email');
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByText('Local development code: 000000')).toBeVisible();
    await expect(page.getByLabel('Six-digit verification code')).toHaveAttribute('autocomplete', 'one-time-code');
    expect((await db.query('SELECT id FROM users WHERE email=$1', [email])).rowCount).toBe(0);

    await page.getByLabel('Six-digit verification code').fill('000000');
    await page.getByRole('button', { name: 'Verify and continue' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Create your password' })).toBeVisible();
    expect((await db.query('SELECT id FROM users WHERE email=$1', [email])).rowCount).toBe(0);

    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('autocomplete', 'new-password');
    await page.getByLabel('Password', { exact: true }).fill('member registration passphrase');
    await page.getByLabel('Profile display name').fill('Auth Browser Member');
    await page.getByLabel('Profile gender').selectOption('WOMAN');
    await page.getByLabel('Date of birth').fill('1995-04-12');
    await page.getByRole('button', { name: 'Create account' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/dashboard$/);
    const openNavigation = page.getByRole('button', { name: 'Open navigation' });
    if (await openNavigation.isVisible()) await openNavigation.click();
    await expect(page.getByRole('link', { name: 'My Profile', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true, 'registration layout has no horizontal overflow');

    const account = await db.query(`
      SELECT u."emailVerifiedAt", u."passwordHash", s.method, p.status AS profile_status, p.visibility
      FROM users u JOIN sessions s ON s."userId"=u.id
      JOIN profiles p ON p."createdByUserId"=u.id
      WHERE u.email=$1
    `, [email]);
    expect(account.rowCount).toBe(1);
    expect(account.rows[0].emailVerifiedAt).not.toBeNull();
    expect(account.rows[0].passwordHash).toMatch(/^\$argon2id\$/);
    expect(account.rows[0].method).toBe('PASSWORD');
    expect(account.rows[0].profile_status).toBe('DRAFT');
    expect(account.rows[0].visibility).toBe('PRIVATE');
  } finally {
    await db.end();
  }
});

test('verified email recovery and signed-in email addition use separate proofs', async ({ page }) => {
  test.setTimeout(60_000);
  const state = JSON.parse(await readFile(statePath, 'utf8')) as { databaseUrl: string };
  const db = new Client({ connectionString: state.databaseUrl });
  await db.connect();
  const email = `recovery-e2e-${randomUUID()}@example.test`;
  const newEmail = `added-e2e-${randomUUID()}@example.test`;
  const userId = randomUUID();
  const profileId = randomUUID();
  const revisionId = randomUUID();
  const profileCode = `WV-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`;
  try {
    await db.query(`INSERT INTO users(id,email,"emailVerifiedAt","passwordHash",status,"updatedAt") VALUES($1,$2,NOW(),$3,'ACTIVE',NOW())`, [userId, email, await argon2.hash('old legacy passphrase')]);
    await db.query(`INSERT INTO user_roles("userId",role) VALUES($1,'MEMBER')`, [userId]);
    await db.query(`INSERT INTO profiles(id,"profileCode","createdByUserId","updatedAt") VALUES($1,$2,$3,NOW())`, [profileId, profileCode, userId]);
    await db.query(`INSERT INTO profile_revisions(id,"profileId","revisionNumber","displayName",gender,"dateOfBirth","updatedAt") VALUES($1,$2,1,'Recovery Browser Member','WOMAN','1995-04-12',NOW())`, [revisionId, profileId]);

    await page.route('**/api/v1/auth/password-pilot', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
    await page.goto('/forgot-password');
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: 'Send code' }).click();
    await expect(page.getByText('Local development code: 000000')).toBeVisible();
    await page.getByLabel('Six-digit verification code').fill('000000');
    await page.getByRole('button', { name: 'Verify email' }).click();
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await page.getByLabel('New password').fill('recovered member passphrase');
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('Email address').fill(email);
    await page.locator('#member-password').fill('recovered member passphrase');
    await page.getByRole('button', { name: 'Sign in' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/member/account/email');
    await page.getByLabel('Email address').fill(newEmail);
    await page.getByLabel('Current password').fill('recovered member passphrase');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByText('Local development code: 000000')).toBeVisible();
    await page.getByLabel('Six-digit verification code').fill('000000');
    await page.getByRole('button', { name: 'Verify email' }).click();
    await page.getByRole('button', { name: 'Add verified email' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const account = await db.query('SELECT email,"emailVerifiedAt","credentialVersion" FROM users WHERE id=$1', [userId]);
    expect(account.rows[0].email).toBe(newEmail);
    expect(account.rows[0].emailVerifiedAt).not.toBeNull();
    expect(account.rows[0].credentialVersion).toBe(1);
  } finally {
    await db.end();
  }
});
