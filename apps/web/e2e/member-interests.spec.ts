import { test, expect, type Browser, type BrowserContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';

const api = 'http://127.0.0.1:3195/api/v1';
const statePath = join(process.cwd(), 'apps/web/.playwright-e2e-state.json');

async function createMember(browser: Browser, name: string, gender: 'MAN' | 'WOMAN') {
  const context = await browser.newContext();
  const email = `interests-${randomUUID()}@example.test`;
  const response = await fetch(`${api}/auth/register`, {
    method: 'POST',
    headers: { Origin: 'http://127.0.0.1:5174', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Interest E2E member passphrase', signupProfile: { displayName: name, gender, dateOfBirth: '1994-04-12' } }),
  });
  expect(response.status).toBe(201);
  const session = response.headers.getSetCookie().find((value) => value.startsWith('wivah_session='))?.split(';')[0];
  expect(session).toBeTruthy();
  const csrf = await fetch(`${api}/auth/csrf`, { headers: { Cookie: session!, Origin: 'http://127.0.0.1:5174' } });
  const csrfCookie = csrf.headers.getSetCookie().find((value) => value.startsWith('wivah_csrf='))?.split(';')[0];
  await context.addCookies([session!, csrfCookie!].map((value) => ({ name: value.split('=')[0], value: decodeURIComponent(value.split('=').slice(1).join('=')), domain: '127.0.0.1', path: '/' })));
  const profiles = await fetch(`${api}/profiles/me`, { headers: { Cookie: session!, Origin: 'http://127.0.0.1:5174' } }).then((result) => result.json()) as { meta: { primaryProfileId: string } };
  return { context, profileId: profiles.meta.primaryProfileId, session: session!, email };
}

test('member interest exchange works across desktop and mobile layouts', async ({ browser }) => {
  const state = JSON.parse(await readFile(statePath, 'utf8')) as { databaseUrl: string };
  const db = new Client({ connectionString: state.databaseUrl });
  await db.connect();
  const runId = randomUUID().slice(0, 6);
  const arjunName = `Arjun Wivah ${runId}`;
  const priyaName = `Priya ${runId}`;
  const arjun = await createMember(browser, arjunName, 'MAN');
  const page = await arjun.context.newPage();
  const priya = await createMember(browser, priyaName, 'WOMAN');
  try {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto('/');
    await expect(page).toHaveTitle('Wivaah | Curated Matrimony');
    await expect(page.getByRole('link', { name: 'Wivaah home' })).toBeVisible();
    await expect(page.locator('.footer-brand')).toContainText('Curated Indian Matrimony');
    for (const member of [arjun, priya]) {
      const revision = (await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1', [member.profileId])).rows[0].id;
      await db.query('UPDATE profile_revisions SET status=\'APPROVED\' WHERE id=$1', [revision]);
      await db.query('UPDATE profiles SET status=\'APPROVED\', visibility=\'PUBLIC\', "publishedRevisionId"=$2 WHERE id=$1', [member.profileId, revision]);
      if (member.profileId === priya.profileId) {
        await db.query('INSERT INTO member_photos(id,"revisionId",processing,moderation,guest,position) VALUES($1,$2,\'READY\',\'APPROVED\',false,0)', [randomUUID(), revision]);
      }
    }
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto('/member/discover?category=BRIDE');
    await expect(page).toHaveTitle('Wivaah | Curated Matrimony');
    await expect(page.getByRole('link', { name: 'Wivaah public homepage' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Discover Matches' })).toBeVisible();
    const browserPreview = page.waitForResponse((response) => response.url().includes(`/interests/preview/${priya.profileId}`));
    await page.locator('.public-profile-card').filter({ hasText: priyaName }).getByRole('link').click();
    const previewResponse = await browserPreview;
    expect(previewResponse.status()).toBe(200);
    expect((await previewResponse.json()).data.action).toBe('SEND');
    await page.getByRole('button', { name: /Save to Shortlisted/ }).click();
    await expect(page.getByRole('button', { name: /Saved · Remove/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Express interest' })).toBeVisible();
    await page.getByRole('button', { name: 'Express interest' }).focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: `Send interest to ${priyaName}?` });
    await expect(dialog).toBeVisible();
    expect(await dialog.ariaSnapshot()).toContain('dialog');
    await expect(dialog).toContainText('Your photo is private to this member');
    await expect(dialog).toContainText('Wivaah ID');
    await expect(dialog).toContainText('If Priya');
    await expect(dialog).toContainText(arjun.email);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Express interest' })).toBeFocused();
    await page.getByRole('button', { name: 'Express interest' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Send interest & share contact details' }).click();
    await expect(page.getByRole('status')).toContainText('Interest sent');

    const priyaPage = await priya.context.newPage();
    await priyaPage.setViewportSize({ width: 1440, height: 900 });
    await priyaPage.goto('/member/interests');
    await expect(priyaPage.getByRole('heading', { name: 'Interests' })).toBeVisible();
    await expect(priyaPage.getByRole('link', { name: /Received 1/ })).toBeVisible();
    await expect(priyaPage.getByRole('heading', { name: `${arjunName}, 32` })).toBeVisible();
    await priyaPage.getByRole('button', { name: 'Accept & share contact details' }).focus();
    await priyaPage.keyboard.press('Enter');
    await expect(priyaPage.getByRole('dialog')).toContainText(priya.email);
    await priyaPage.getByRole('dialog').getByRole('button', { name: 'Confirm and share' }).click();
    await expect(priyaPage.getByRole('status')).toContainText('accepted');
    const openNavigation = page.getByRole('button', { name: 'Open navigation' });
    if (await openNavigation.isVisible()) await openNavigation.click();
    await page.getByRole('link', { name: 'Interests' }).click();
    await page.getByRole('link', { name: 'Sent' }).click();
    await expect(page.getByRole('status')).toContainText('Interest accepted');
    await page.getByRole('button', { name: 'View contact details' }).click();
    await expect(page.getByRole('link', { name: priya.email })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Interests' })).toBeVisible();
    await expect(page.getByText('Accepting an interest shares the contact details both members have agreed to share.')).toBeVisible();
    await page.reload();
    await page.getByRole('link', { name: 'Sent' }).click();
    await expect(page.getByRole('status')).toContainText('Interest accepted');
    const reopenNavigation = page.getByRole('button', { name: 'Open navigation' });
    if (await reopenNavigation.isVisible()) await reopenNavigation.click();
    await page.getByRole('link', { name: 'Shortlisted' }).click();
    await expect(page.getByRole('heading', { name: 'Shortlisted' })).toBeVisible();
    await expect(page.getByRole('heading', { name: new RegExp(priyaName) })).toBeVisible();

    const cooldownMember = await createMember(browser, `Cooldown ${runId}`, 'WOMAN');
    try {
      const revision = (await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1', [cooldownMember.profileId])).rows[0].id;
      await db.query('UPDATE profile_revisions SET status=\'APPROVED\' WHERE id=$1', [revision]);
      await db.query('UPDATE profiles SET status=\'APPROVED\', visibility=\'PUBLIC\', "publishedRevisionId"=$2 WHERE id=$1', [cooldownMember.profileId, revision]);
      const deadline = new Date(Date.now() + 1800);
      const withdrawnAtUtc = new Date(deadline.getTime() - 72 * 60 * 60_000).toISOString().replace('Z', '');
      await db.query(`INSERT INTO interests(id,"senderProfileId","recipientProfileId",status,"createdAt","updatedAt","withdrawnAt","respondedAt") VALUES($1,$2,$3,'WITHDRAWN',NOW(),NOW(),$4::timestamp,$4::timestamp)`, [randomUUID(), arjun.profileId, cooldownMember.profileId, withdrawnAtUtc]);
      await page.goto(`/member/discover/${cooldownMember.profileId}`);
      const cooldownText = page.getByText(/You can send interest again on/);
      await expect(cooldownText).toBeVisible();
      await expect.poll(async () => cooldownText.textContent()).toMatch(/(?:GMT|UTC|IST)/);
      await expect(page.getByRole('button', { name: 'Express interest' })).toBeVisible({ timeout: 7_000 });
    } finally {
      await cooldownMember.context.close();
    }

    const emptyMember = await createMember(browser, `Empty ${runId}`, 'MAN');
    try {
      const revision = (await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1', [emptyMember.profileId])).rows[0].id;
      await db.query('UPDATE profile_revisions SET status=\'APPROVED\' WHERE id=$1', [revision]);
      await db.query('UPDATE profiles SET status=\'APPROVED\', visibility=\'REGISTERED_USERS\', "publishedRevisionId"=$2 WHERE id=$1', [emptyMember.profileId, revision]);
      const emptyPage = await emptyMember.context.newPage();
      await emptyPage.goto('/member/interests');
      await expect(emptyPage.getByRole('status')).toContainText('No interests received yet');
      await emptyPage.close();
    } finally {
      await emptyMember.context.close();
    }
  } finally {
    await arjun.context.close();
    await priya.context.close();
    await db.end();
  }
});
