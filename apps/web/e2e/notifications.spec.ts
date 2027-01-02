import { test, expect, type Browser, type BrowserContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';

const api = 'http://127.0.0.1:3195/api/v1';
const origin = 'http://127.0.0.1:5174';
const statePath = join(process.cwd(), 'apps/web/.playwright-e2e-state.json');

type Member = { context: BrowserContext; profileId: string; cookie: string; csrfToken: string };

async function createMember(browser: Browser, name: string): Promise<Member> {
  const context = await browser.newContext();
  const email = `notifications-e2e-${randomUUID()}@example.test`;
  const registered = await fetch(`${api}/auth/register`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Recommendation E2E passphrase', signupProfile: { displayName: name, gender: 'WOMAN', dateOfBirth: '1992-04-12' } }),
  });
  expect(registered.status).toBe(201);
  const session = registered.headers.getSetCookie().find((value) => value.startsWith('wivah_session='))?.split(';')[0];
  expect(session).toBeTruthy();
  const csrf = await fetch(`${api}/auth/csrf`, { headers: { Cookie: session!, Origin: origin } });
  const csrfCookie = csrf.headers.getSetCookie().find((value) => value.startsWith('wivah_csrf='))?.split(';')[0];
  const { data } = await csrf.json() as { data: { csrfToken: string } };
  expect(csrfCookie).toBeTruthy();
  await context.addCookies([session!, csrfCookie!].map((value) => ({ name: value.split('=')[0], value: decodeURIComponent(value.split('=').slice(1).join('=')), domain: '127.0.0.1', path: '/' })));
  const profileResponse = await fetch(`${api}/profiles/me`, { headers: { Cookie: session!, Origin: origin } });
  const profile = await profileResponse.json() as { meta: { primaryProfileId: string } };
  return { context, profileId: profile.meta.primaryProfileId, cookie: `${session}; ${csrfCookie}`, csrfToken: data.csrfToken };
}


async function fixture() {
  const { databaseUrl, databaseName } = JSON.parse(await readFile(statePath, 'utf8'));
  const url = new URL(databaseUrl);
  expect(url.hostname).toBe('127.0.0.1');
  expect(url.pathname).toBe('/' + databaseName);
  expect(databaseName).toMatch(/^wivah_photo_e2e_[a-f0-9]+$/);
  const db = new Client({ connectionString: databaseUrl });
  await db.connect();
  return db;
}

const events = [
  ['PROFILE_CHANGES_REQUESTED', 'CHANGES_REQUESTED', 'View feedback', 'feedback'],
  ['PROFILE_APPROVED', 'APPROVED', 'View profile', 'visibility'],
  ['PROFILE_REJECTED', 'REJECTED', 'View decision', 'decision'],
  ['PROFILE_RESUBMITTED', 'PENDING_APPROVAL', 'View status', 'pending'],
];

test('member bell, history and authorized review destinations', async ({ browser, isMobile }) => {
  const member = await createMember(browser, 'Inbox Member');
  const db = await fixture();
  try {
    const page = await member.context.newPage();
    if (isMobile) await page.setViewportSize({ width: 320, height: 760 });
    const bell = page.getByRole('button', { name: /^Notifications,/ });
    await page.goto('/member/notifications');
    await expect(page.locator('.notification-page')).toContainText(/no notifications/i);
    const preview = page.getByRole('region', { name: 'Recent notifications' });
    for (const [type, status, action, section] of events) {
      await db.query('UPDATE profiles SET status=$2 WHERE id=$1', [member.profileId, status]);
      await db.query('UPDATE profile_revisions SET status=$2 WHERE "profileId"=$1', [member.profileId, status]);
      await db.query(`INSERT INTO notifications(id,"recipientId",type,"sourceKey","profileId","revisionId")
        SELECT gen_random_uuid(),p."createdByUserId",$2,gen_random_uuid()::text,p.id,r.id
        FROM profiles p JOIN profile_revisions r ON p.id=r."profileId" WHERE p.id=$1`, [member.profileId, type]);
      await page.goto('/dashboard');
      await expect(bell).toHaveAccessibleName('Notifications, 1 unread');
      await bell.focus();
      await page.keyboard.press('Enter');
      if (type === 'PROFILE_CHANGES_REQUESTED' && !isMobile) {
        await expect(preview.getByRole('link', { name: /View feedback/ })).toBeVisible();
        await page.screenshot({ path: '/private/tmp/wivah-notice-preview.png' });
      }
      if (!isMobile) {
        await expect(preview).toBeVisible();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Escape');
        await expect(bell).toBeFocused();
        await bell.click();
        await preview.getByText('View all notifications').click();
      }
      await expect(page).toHaveURL(/member\/notifications/);
      await expect(page.locator('.notification-page').getByRole('status').filter({ hasText: '1 unread' })).toBeVisible();
      await expect(page.locator('.notification-page').getByRole('status').filter({ hasText: '1 unread' })).toHaveAttribute('aria-live', 'polite');
      await page.getByRole('button', { name: 'Unread', exact: true }).click();
      await expect(page.locator('.notification-row')).toHaveCount(1);
      if (isMobile) {
        await page.addStyleTag({ content: 'html {font-size:200% !important}' });
        const overflow = await page.evaluate(() => Array.from(document.querySelectorAll('*'))
          .filter(node => node.getBoundingClientRect().right > 321 && node.getBoundingClientRect().width)
          .map(node => node.className).slice(0, 8));
        expect(await page.evaluate(() => document.documentElement.scrollWidth), JSON.stringify(overflow)).toBeLessThanOrEqual(320);
      }
      if (type === 'PROFILE_CHANGES_REQUESTED') {
        await page.screenshot({ path: '/private/tmp/wivah-notice-list-' + isMobile + '.png' });
      }
      await page.getByRole('link', { name: new RegExp(action) }).click();
      await expect(page.locator('#profile-review-' + section)).toBeFocused();
      if (type === 'PROFILE_CHANGES_REQUESTED' && !isMobile) {
        await page.screenshot({ path: '/private/tmp/wivah-notice-feedback.png' });
      }
      await expect(bell).toHaveAccessibleName('Notifications, 0 unread');
      await page.getByText('Back to notifications', { exact: false }).click();
      await expect(page.locator('.notification-row')).toHaveCount(events.findIndex(row => row[0] === type) + 1);
    }
    await db.query('UPDATE notifications SET "readAt"=NULL WHERE "profileId"=$1', [member.profileId]);
    await page.reload();
    await page.getByRole('button', { name: 'Unread', exact: true }).click();
    await page.getByText('Mark as read', { exact: true }).first().click();
    await expect(page.locator('.notification-row')).toHaveCount(3);
    await page.getByText('Mark all as read').click();
    await expect(page.getByText('You are all caught up.')).toBeVisible();
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.locator('.notification-row').last().getByRole('link').click();
    await expect(page.locator('#profile-review-current')).toBeFocused();
    await expect(page.getByText(/earlier update/)).toBeVisible();
    await page.goto('/member/profiles?notice=' + randomUUID());
    await expect(page.getByRole('alert')).toContainText(/unavailable/);
    await expect(page.locator('#profile-notification-target')).toHaveCount(0);
    await expect(page.locator('.notification-count')).toHaveCount(0);
    await page.route('**/notifications?*', route => route.fulfill({ status: 503, json: {} }));
    await page.goto('/member/notifications');
    await expect(page.getByRole('alert')).toBeVisible();
    await page.unroute('**/notifications?*');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('.notification-row')).toHaveCount(4);
  } finally {
    await db.end();
    await member.context.close();
  }
});

test('interest notices open the exact received and sent entries', async ({ browser, isMobile }) => {
  const sender = await createMember(browser, 'Interest Sender');
  const recipient = await createMember(browser, 'Interest Recipient');
  const db = await fixture();
  try {
    for (const member of [sender, recipient]) {
      await db.query(`UPDATE profile_revisions SET status='APPROVED',gender='WOMAN',"displayName"=$2,"dateOfBirth"='1992-04-12'
        WHERE "profileId"=$1`, [member.profileId, member === sender ? 'Interest Sender' : 'Interest Recipient']);
      await db.query(`UPDATE profiles SET status='APPROVED',visibility='PUBLIC',"publishedRevisionId"=(SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1) WHERE id=$1`, [member.profileId]);
    }
    const previewResponse = await fetch(`${api}/interests/preview/${recipient.profileId}`, { headers: { Cookie: sender.cookie, Origin: origin } });
    expect(previewResponse.status).toBe(200);
    const preview = await previewResponse.json() as { data: { consentProof: string } };
    const sendResponse = await fetch(`${api}/interests`, { method: 'POST', headers: { Cookie: sender.cookie, Origin: origin, 'X-CSRF-Token': sender.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ recipientProfileId: recipient.profileId, consentProof: preview.data.consentProof }) });
    expect(sendResponse.status).toBe(201);
    const sent = await sendResponse.json() as { data: { id: string } };

    const receivedPage = await recipient.context.newPage();
    if (isMobile) await receivedPage.setViewportSize({ width: 320, height: 760 });
    await receivedPage.goto('/member/notifications');
    await receivedPage.getByRole('link', { name: /View interest/ }).click();
    await expect(receivedPage).toHaveURL(/member\/interests\?tab=received&notice=/);
    await expect(receivedPage.locator('.interest-card')).toContainText('Interest Sender');
    await expect(receivedPage.locator('.interest-card')).toBeFocused();
    if (isMobile) expect(await receivedPage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await expect(receivedPage.getByRole('button', { name: 'Notifications, 0 unread' })).toBeVisible();
    await receivedPage.getByRole('link', { name: /Back to notifications/ }).click();
    await expect(receivedPage).toHaveURL(/member\/notifications$/);

    const consentResponse = await fetch(`${api}/interests/${sent.data.id}/contact-preview`, { headers: { Cookie: recipient.cookie, Origin: origin } });
    expect(consentResponse.status).toBe(200);
    const consent = await consentResponse.json() as { data: { consentProof: string } };
    const acceptResponse = await fetch(`${api}/interests/${sent.data.id}/accept`, { method: 'POST', headers: { Cookie: recipient.cookie, Origin: origin, 'X-CSRF-Token': recipient.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ consentProof: consent.data.consentProof }) });
    expect(acceptResponse.status).toBe(200);
    await receivedPage.getByRole('link', { name: /View interest/ }).click();
    await expect(receivedPage.locator('.interest-card')).toContainText('Interest accepted');
    await expect(receivedPage.getByRole('button', { name: /Accept & share contact details/ })).toHaveCount(0);

    const sentPage = await sender.context.newPage();
    if (isMobile) await sentPage.setViewportSize({ width: 320, height: 760 });
    await sentPage.goto('/member/notifications');
    await sentPage.getByRole('article').filter({ hasText: 'Interest accepted' }).getByRole('link', { name: /View interest/ }).click();
    await expect(sentPage).toHaveURL(/member\/interests\?tab=sent&notice=/);
    await expect(sentPage.locator('.interest-card')).toContainText('Interest Recipient');
    await expect(sentPage.locator('.interest-card')).toContainText('Interest accepted');
    await expect(sentPage.locator('.interest-card')).toBeFocused();
    if (isMobile) expect(await sentPage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const senderOwnerId = (await db.query('SELECT "createdByUserId" FROM profiles WHERE id=$1', [sender.profileId])).rows[0].createdByUserId;
    const acceptedNoticeId = (await db.query(`SELECT id FROM notifications WHERE "recipientId"=$1 AND "interestId"=$2 AND type='INTEREST_ACCEPTED'`, [senderOwnerId, sent.data.id])).rows[0]?.id;
    expect(acceptedNoticeId).toBeTruthy();
    await db.query('UPDATE notifications SET "readAt"=NULL WHERE id=$1', [acceptedNoticeId]);
    await db.query(`UPDATE profiles SET visibility='PRIVATE' WHERE id=$1`, [recipient.profileId]);
    await sentPage.getByRole('link', { name: /Back to notifications/ }).click();
    await expect(sentPage.getByRole('link', { name: /View interest/ })).toBeVisible();
    await sentPage.getByRole('link', { name: /View interest/ }).click();
    await expect(sentPage).toHaveURL(/member\/notifications$/);
    await expect(sentPage.getByRole('alert')).toContainText(/no longer available/);
    await expect(sentPage.getByText('Mark as read', { exact: true })).toBeVisible();
    await sentPage.goto(`/member/interests?tab=sent&notice=${acceptedNoticeId}`);
    await expect(sentPage.getByRole('alert')).toContainText(/no longer available/);
    await expect(sentPage.getByRole('link', { name: /Back to notifications/ })).toBeVisible();
    await sentPage.getByRole('link', { name: /Back to notifications/ }).click();
    await expect(sentPage.getByText('Mark as read', { exact: true })).toBeVisible();
    await db.query(`UPDATE profiles SET visibility='PUBLIC' WHERE id=$1`, [recipient.profileId]);
  } finally {
    await db.end();
    await sender.context.close();
    await recipient.context.close();
  }
});

test('bounded refresh at MVP scale', async ({ browser, isMobile }) => {
  test.skip(isMobile, 'API workload runs once per database');
  test.setTimeout(120000);
  const db = await fixture();
  const members: Member[] = [];
  try {
    for (let index = 0; index < 10; index++) members.push(await createMember(browser, 'Member ' + String.fromCharCode(65 + index)));
    const ids = members.map(member => member.profileId);
    const owners = (await db.query('SELECT "createdByUserId" FROM profiles WHERE id=ANY($1::uuid[])', [ids])).rows.map(row => row.createdByUserId);
    for (const size of [500, 10000]) {
      const existing = Number((await db.query('SELECT count(*) FROM profiles')).rows[0].count);
      await db.query(`WITH added AS (
        INSERT INTO users(id,email,"updatedAt") SELECT gen_random_uuid(),gen_random_uuid()::text || '@example.test',now() FROM generate_series(1,$1::int) RETURNING id
      ) INSERT INTO profiles (id,"profileCode","createdByUserId","updatedAt")
        SELECT gen_random_uuid(),'NT-' || lpad((row_number() over () + $2::int)::text,6,'0'),id,now() FROM added`, [size-existing,existing]);
      await db.query(`INSERT INTO interests(id,"senderProfileId","recipientProfileId",status,"respondedAt","updatedAt")
        SELECT gen_random_uuid(),$1,p.id,'ACCEPTED',now(),now() FROM profiles p WHERE p."profileCode" LIKE 'NT-%' ON CONFLICT DO NOTHING`, [ids[0]]);
      await db.query(`INSERT INTO interests(id,"senderProfileId","recipientProfileId",status,"updatedAt")
        SELECT gen_random_uuid(),p.id,$1,'PENDING',now() FROM profiles p WHERE p."profileCode" LIKE 'NT-%' ON CONFLICT DO NOTHING`, [ids[1]]);
      await db.query(`INSERT INTO notifications (id,"recipientId",type,"sourceKey","profileId","revisionId")
        SELECT gen_random_uuid(),p."createdByUserId",'PROFILE_APPROVED',gen_random_uuid()::text,p.id,gen_random_uuid()
        FROM profiles p CROSS JOIN generate_series(1,10) WHERE NOT EXISTS (SELECT 1 FROM notifications n WHERE n."profileId"=p.id)`);
      if (size === 500) await db.query(`INSERT INTO notifications (id,"recipientId",type,"sourceKey","profileId","revisionId")
        SELECT gen_random_uuid(),p."createdByUserId",'PROFILE_REJECTED',gen_random_uuid()::text,p.id,gen_random_uuid()
        FROM profiles p CROSS JOIN generate_series(1,500) WHERE p.id=ANY($1::uuid[])`, [ids]);
      await db.query('ANALYZE notifications');
      await db.query('ANALYZE profiles');
      await db.query('ANALYZE interests');
      const senderRecovery = await db.query(`EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM interests
        WHERE "senderProfileId"=$1 AND status='ACCEPTED' AND "respondedAt" >= NOW()-INTERVAL '1 day' ORDER BY "respondedAt" DESC LIMIT 51`, [ids[0]]);
      const senderRoot = senderRecovery.rows[0]['QUERY PLAN'][0].Plan;
      expect(senderRoot['Actual Rows']).toBe(51);
      if (size === 10000) expect(JSON.stringify(senderRoot)).toContain('interests_senderProfileId_status_respondedAt_idx');
      const recipientRecovery = await db.query(`EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM interests
        WHERE "recipientProfileId"=$1 AND status='PENDING' AND "createdAt" >= NOW()-INTERVAL '1 day' ORDER BY "createdAt" DESC LIMIT 51`, [ids[1]]);
      const recipientRoot = recipientRecovery.rows[0]['QUERY PLAN'][0].Plan;
      expect(recipientRoot['Actual Rows']).toBe(51);
      if (size === 10000) expect(JSON.stringify(recipientRoot)).toContain('interests_recipientProfileId_status_createdAt_idx');
      for (const unread of [false,true]) {
        const plan = await db.query(`EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM notifications
          WHERE "recipientId"=$1 ${unread ? 'AND "readAt" IS NULL' : ''} ORDER BY "occurredAt" DESC,id DESC LIMIT 21`, [owners[0]]);
        const root = plan.rows[0]['QUERY PLAN'][0].Plan;
        console.log(size, unread, root.Plans[0]['Node Type'], root['Actual Rows']);
        expect(root['Actual Rows']).toBe(21);
        expect(JSON.stringify(root)).toContain('Index');
      }
      if (size === 500) {
        const page = await members[0].context.newPage();
        const requests: string[] = [];
        page.on('request', request => {
          const url = new URL(request.url());
          if (request.method() === 'GET' && url.pathname.endsWith('/notifications')) requests.push(url.search);
        });
        await page.goto('/dashboard');
        const bell = page.getByRole('button', { name: 'Notifications, 510 unread' });
        await expect(bell).toBeVisible();
        await bell.click();
        await expect(page.locator('.notification-dropdown .notification-row')).toHaveCount(5);
        await page.locator('.notification-dropdown-footer').click();
        await expect(page.locator('.notification-row')).toHaveCount(20);
        await page.getByRole('button', { name: 'Load more' }).click();
        await expect(page.locator('.notification-row')).toHaveCount(40);
        expect(requests.filter(query => query.includes('cursor='))).toHaveLength(1);
        console.log('Refresh queries', requests.map(query => query.split('&cursor')[0]));
        expect(requests.length).toBeLessThanOrEqual(5);
        const firstId = await page.locator('.notification-row a').first().getAttribute('href');
        await page.goto('/dashboard');
        await expect(bell).toBeVisible();
        await bell.click();
        await page.locator('.notification-dropdown .notification-row a').first().click();
        await expect(page.locator('#profile-review-current')).toBeFocused();
        expect(page.url().endsWith(firstId!)).toBe(true);
        await expect(page.getByRole('button', { name: 'Notifications, 509 unread' })).toBeVisible();
        await page.close();
        await db.query('UPDATE notifications SET "readAt"=NULL WHERE "profileId"=$1', [ids[0]]);
        console.log('Initial dashboard, dropdown, inbox, next page and target refresh', requests.length);
      }
      const started = performance.now();
      const pages = await Promise.all(members.map(async member => {
        const res = await fetch(api + '/notifications?limit=20', { headers: { Cookie: member.cookie, Origin: origin } });
        expect(res.status).toBe(200);
        const page = await res.json();
        expect(page.data).toHaveLength(20);
        expect(page.meta.unreadCount).toBe(510);
        expect(page.meta.catchUpPending).toBe(false);
        return page.data.map((row: { id: string }) => row.id);
      }));
      expect(new Set(pages.flat()).size).toBe(200);
      console.log(size, 'profiles, ten simultaneous inbox reads (ms)', Math.round(performance.now() - started));
    }
  } finally {
    await db.end();
    await Promise.all(members.map(member => member.context.close()));
  }
});
