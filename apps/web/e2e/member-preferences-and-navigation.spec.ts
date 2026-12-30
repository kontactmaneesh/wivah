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
  const email = `recommendations-e2e-${randomUUID()}@example.test`;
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

async function publishMember(db: Client, member: Member) {
  const revision = (await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1', [member.profileId])).rows[0]?.id;
  expect(revision).toBeTruthy();
  await db.query('UPDATE profile_revisions SET status=\'APPROVED\' WHERE id=$1', [revision]);
  await db.query('UPDATE profiles SET status=\'APPROVED\', visibility=\'REGISTERED_USERS\', "publishedRevisionId"=$2 WHERE id=$1', [member.profileId, revision]);
}

async function confirmLookingFor(member: Member, lookingFor: 'BRIDE' | 'GROOM') {
  const result = await fetch(`${api}/profiles/${member.profileId}/partner-preferences/looking-for`, {
    method: 'PUT', headers: { Origin: origin, Cookie: member.cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': member.csrfToken },
    body: JSON.stringify({ version: 0, lookingFor }),
  });
  expect(result.status).toBe(200);
}

async function saveAgePreference(member: Member) {
  const current = await fetch(`${api}/profiles/${member.profileId}/partner-preferences`, { headers: { Origin: origin, Cookie: member.cookie } });
  const { data } = await current.json() as { data: { version: number } };
  const result = await fetch(`${api}/profiles/${member.profileId}/partner-preferences`, {
    method: 'PUT',
    headers: { Origin: origin, Cookie: member.cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': member.csrfToken },
    body: JSON.stringify({ version: data.version, values: { age: { min: 18 } }, modes: { age: 'PREFERRED' } }),
  });
  expect(result.status).toBe(200);
}

async function withDatabase<T>(run: (db: Client) => Promise<T>): Promise<T> {
  const state = JSON.parse(await readFile(statePath, 'utf8')) as { databaseUrl: string };
  const db = new Client({ connectionString: state.databaseUrl });
  await db.connect();
  try { return await run(db); } finally { await db.end(); }
}

test('first-time dashboard setup saves preferences and shows an empty recommendation state', async ({ browser }) => {
  await withDatabase(async (db) => {
    const member = await createMember(browser, `Setup ${randomUUID().slice(0, 6)}`);
    try {
      await publishMember(db, member);
      await confirmLookingFor(member, 'GROOM');
      const page = await member.context.newPage();
      await page.route('**/member/recommendations**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], meta: { page: 1, pageSize: 3, totalItems: 0, totalPages: 0 } }) }));
      await page.goto('/dashboard');
      await expect(page.getByRole('heading', { name: 'Complete Partner Preferences' })).toBeVisible();
      await page.getByRole('button', { name: 'Set preferences' }).click();
      const dialog = page.getByRole('dialog', { name: 'Partner preferences' });
      await expect(dialog).toBeVisible();
      await dialog.getByRole('spinbutton', { name: 'Age minimum' }).fill('25');
      await dialog.getByRole('radiogroup', { name: 'Age importance' }).getByRole('radio', { name: 'Preferred' }).check();
      await dialog.getByRole('button', { name: 'Save preferences' }).click();
      await expect(dialog).not.toBeVisible();
      await expect(page.getByRole('heading', { name: 'Recommended matches' })).toBeVisible();
      await expect(page.getByText('No fresh recommendations right now', { exact: true })).toBeVisible();
      await expect(page.locator('#recommendations').getByRole('link', { name: 'Discover Matches' })).toBeVisible();
      await page.close();
    } finally { await member.context.close(); }
  });
});

test('Looking For save announces pending, failure, and success states without moving focus', async ({ browser }) => {
  await withDatabase(async () => {
    const member = await createMember(browser, `Save feedback ${randomUUID().slice(0, 6)}`);
    try {
      const page = await member.context.newPage();
      let finishRequest: ((status: number) => void) | undefined;
      let requestCount = 0;
      await page.route('**/partner-preferences/looking-for', async (route) => {
        requestCount += 1;
        const status = await new Promise<number>((resolve) => { finishRequest = resolve; });
        await route.fulfill(status === 200
          ? { status, contentType: 'application/json', body: JSON.stringify({ data: { profileId: member.profileId, version: 1, values: {}, modes: {}, lookingFor: 'GROOM', lookingForConfirmedAt: new Date().toISOString(), suggestedLookingFor: 'GROOM' } }) }
          : { status, contentType: 'application/json', body: JSON.stringify({ message: 'Simulated save failure' }) });
      });
      await page.goto('/member/partner-preferences');
      const saveButton = page.getByRole('button', { name: 'Confirm and save' });
      await saveButton.click();
      const progress = page.getByRole('status').filter({ hasText: 'Saving Looking For…' });
      await expect(progress).toHaveText('Saving Looking For…');
      const pendingButton = page.getByRole('button', { name: 'Saving Looking For…' });
      await expect(pendingButton).toHaveAttribute('aria-disabled', 'true');
      await expect(pendingButton).toBeFocused();
      await page.keyboard.press('Enter');
      const pendingButtonBounds = await pendingButton.boundingBox();
      expect(pendingButtonBounds).toBeTruthy();
      await page.mouse.click(pendingButtonBounds!.x + pendingButtonBounds!.width / 2, pendingButtonBounds!.y + pendingButtonBounds!.height / 2);
      expect(requestCount).toBe(1);
      await expect.poll(() => Boolean(finishRequest)).toBe(true);
      finishRequest?.(503);
      finishRequest = undefined;
      await expect(page.getByRole('alert')).toContainText('Try again or reload your preferences.');
      await expect(progress).toHaveCount(0);

      const retryButton = page.getByRole('button', { name: 'Confirm and save' });
      await expect(retryButton).toBeEnabled();
      await retryButton.click();
      await expect(progress).toBeVisible();
      await expect(page.getByRole('button', { name: 'Saving Looking For…' })).toBeFocused();
      await expect.poll(() => Boolean(finishRequest)).toBe(true);
      finishRequest?.(200);
      finishRequest = undefined;
      await expect(page.getByRole('status').filter({ hasText: 'Looking For Groom is saved.' })).toBeVisible();
      await expect(progress).toHaveCount(0);
      await page.getByRole('radio', { name: 'Bride' }).check();
      const changedChoiceButton = page.getByRole('button', { name: 'Save Looking For' });
      await expect(changedChoiceButton).toBeEnabled();
      await expect(changedChoiceButton).not.toHaveAttribute('aria-disabled', 'true');
      await page.close();
    } finally { await member.context.close(); }
  });
});

test('recommendation loading failure offers retry and recovers without stale results', async ({ browser }) => {
  await withDatabase(async (db) => {
    const member = await createMember(browser, `Retry ${randomUUID().slice(0, 6)}`);
    try {
      await publishMember(db, member);
      await confirmLookingFor(member, 'BRIDE');
      await saveAgePreference(member);
      let attempts = 0;
      const page = await member.context.newPage();
      await page.route('**/member/recommendations**', (route) => {
        attempts += 1;
        return attempts === 1
          ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'temporarily unavailable' }) })
          : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], meta: { page: 1, pageSize: 3, totalItems: 0, totalPages: 0 } }) });
      });
      await page.goto('/dashboard');
      const alert = page.getByRole('alert');
      await expect(alert).toContainText('Recommendations are temporarily unavailable');
      await expect(alert).toContainText('Your public profile browsing is still available.');
      await alert.getByRole('button', { name: 'Try again' }).click();
      await expect(page.getByText('No fresh recommendations right now', { exact: true })).toBeVisible();
      expect(attempts).toBe(2);
      await page.close();
    } finally { await member.context.close(); }
  });
});

test('mobile preference editor fits the viewport and completes the first save', async ({ browser }) => {
  await withDatabase(async (db) => {
    const member = await createMember(browser, `Mobile ${randomUUID().slice(0, 6)}`);
    try {
      await publishMember(db, member);
      await confirmLookingFor(member, 'BRIDE');
      const page = await member.context.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.route('**/member/recommendations**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], meta: { page: 1, pageSize: 3, totalItems: 0, totalPages: 0 } }) }));
      await page.goto('/dashboard');
      await page.getByRole('button', { name: 'Set preferences' }).click();
      const dialog = page.getByRole('dialog', { name: 'Partner preferences' });
      await expect(dialog).toBeVisible();
      const bounds = await dialog.boundingBox();
      expect(bounds).toBeTruthy();
      expect(bounds!.x).toBe(0);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      expect(bounds!.width).toBeGreaterThanOrEqual(viewportWidth - 20);
      await dialog.getByLabel('Country code (ISO alpha-2)').fill('IN');
      await dialog.getByLabel('State or province').fill('Kerala');
      await dialog.getByRole('radiogroup', { name: 'Location importance' }).getByRole('radio', { name: 'Preferred' }).check();
      await expect(dialog.getByRole('button', { name: 'Save preferences' })).toBeEnabled();
      await dialog.getByRole('button', { name: 'Save preferences' }).click();
      await expect(dialog).not.toBeVisible();
      await expect(page.getByRole('heading', { name: 'Recommended matches' })).toBeVisible();
      await expect(page.getByText('No fresh recommendations right now', { exact: true })).toBeVisible();
      await page.close();
    } finally { await member.context.close(); }
  });
});

test('session failure is retryable, expired sessions go to sign-in, and a valid session recovers', async ({ browser }) => {
  const member = await createMember(browser, `Session ${randomUUID().slice(0, 6)}`);
  try {
    const page = await member.context.newPage();
    let sessionMode: 'fail' | 'valid' | 'expired' = 'fail';
    await page.route('**/api/v1/auth/session', (route) => {
      if (sessionMode === 'fail') return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'unavailable' }) });
      if (sessionMode === 'expired') return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'unauthorized' }) });
      return route.continue();
    });
    await page.goto('/dashboard');
    await expect(page.getByRole('alert')).toContainText('We could not verify your member session');
    sessionMode = 'valid';
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Choose who you are looking for' })).toBeVisible();
    sessionMode = 'expired';
    await page.goto('/member/partner-preferences');
    await expect(page).toHaveURL(/\/login$/);
    sessionMode = 'valid';
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Choose who you are looking for' })).toBeVisible();
    await page.close();
  } finally { await member.context.close(); }
});

test('profile edits survive section changes and narrow navigation remains usable without horizontal overflow', async ({ browser }) => {
  const member = await createMember(browser, `Sections ${randomUUID().slice(0, 6)}`);
  try {
    const page = await member.context.newPage();
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const navigation = page.getByRole('navigation');
    const links = navigation.getByRole('link');
    const myProfileIndex = await links.evaluateAll((items) => items.findIndex((item) => item.textContent?.trim() === 'My Profile'));
    const preferencesIndex = await links.evaluateAll((items) => items.findIndex((item) => item.textContent?.trim() === 'Partner Preferences'));
    expect(preferencesIndex).toBe(myProfileIndex + 1);
    await links.filter({ hasText: 'My Profile' }).click();
    await expect(page.getByRole('heading', { name: 'Profile details' })).toBeVisible();
    const displayName = page.getByLabel('Display name');
    await displayName.fill('Unsaved profile change');
    await page.getByRole('button', { name: 'About me' }).click();
    await page.getByLabel('About me · optional').fill('Keep this unsaved text while moving across sections.');
    await page.getByRole('button', { name: 'Basic information' }).click();
    await expect(page.getByLabel('Display name')).toHaveValue('Unsaved profile change');
    await page.getByRole('button', { name: 'About me' }).click();
    await expect(page.getByLabel('About me · optional')).toHaveValue('Keep this unsaved text while moving across sections.');
    await page.getByRole('button', { name: 'Location' }).click();
    await expect(page.getByLabel('City')).toBeVisible();
    const noHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    expect(noHorizontalOverflow).toBe(true);
    await page.close();
  } finally { await member.context.close(); }
});

test('member discovery keeps a temporary category separate from the saved choice', async ({ browser }) => {
  const member = await createMember(browser, `Category ${randomUUID().slice(0, 6)}`);
  try {
    await confirmLookingFor(member, 'GROOM');
    const page = await member.context.newPage();
    await page.goto('/member/discover');
    const lookingFor = page.getByRole('combobox', { name: 'Looking For' });
    await expect(lookingFor).toHaveValue('GROOM');
    await page.goto('/member/discover?category=BRIDE');
    await expect(page.getByText(/Temporary search for Bride/)).toBeVisible();
    await expect(lookingFor).toHaveValue('BRIDE');
    await page.getByRole('button', { name: 'Use saved choice' }).click();
    await expect(lookingFor).toHaveValue('GROOM');
    await expect(page.getByText(/Temporary search for Bride/)).toHaveCount(0);
    await page.close();
  } finally {
    await member.context.close();
  }
});

test('member discovery waits for a choice when no Looking For value is confirmed', async ({ browser }) => {
  const member = await createMember(browser, `No choice ${randomUUID().slice(0, 6)}`);
  try {
    const page = await member.context.newPage();
    const categorySearches: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/member/profiles/search?')) categorySearches.push(request.url());
    });
    await page.goto('/member/discover');
    await expect(page.getByRole('group', { name: 'Choose a discovery category' })).toBeVisible();
    await expect.poll(() => categorySearches.length).toBe(0);
    await page.close();
  } finally {
    await member.context.close();
  }
});

test('suggested category needs confirmation and confirmation alone asks for other criteria', async ({ browser }) => {
  const member = await createMember(browser, `Suggestion ${randomUUID().slice(0, 6)}`);
  try {
    const page = await member.context.newPage();
    const searches: string[] = [];
    page.on('request', (request) => { if (request.url().includes('/member/profiles/search?')) searches.push(request.url()); });
    await page.goto('/member/discover');
    await expect(page.getByRole('group', { name: 'Choose a discovery category' })).toBeVisible();
    expect(searches).toHaveLength(0);
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Set preferences' }).click();
    const dialog = page.getByRole('dialog', { name: 'Partner preferences' });
    await expect(dialog.getByText('Suggested', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('radio', { name: 'Groom' })).toBeChecked();
    await dialog.getByRole('button', { name: 'Confirm and save' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { name: 'Complete Partner Preferences' })).toBeVisible();
    await expect(page.getByText('Recommended matches', { exact: true })).toHaveCount(0);
    await page.close();
  } finally {
    await member.context.close();
  }
});

test('dashboard preview keeps the saved Groom category and destination', async ({ browser }) => {
  const member = await createMember(browser, `Preview ${randomUUID().slice(0, 6)}`);
  try {
    await confirmLookingFor(member, 'GROOM');
    const page = await member.context.newPage();
    const searched: string[] = [];
    page.on('request', (request) => { if (request.url().includes('/member/profiles/search?')) searched.push(request.url()); });
    await page.goto('/dashboard');
    await expect(page.getByText('Public Groom summaries to help you begin.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View all profiles' })).toHaveAttribute('href', '/member/discover?category=GROOM');
    await expect.poll(() => searched.some((url) => url.includes('category=GROOM'))).toBe(true);
    await page.close();
  } finally {
    await member.context.close();
  }
});

test('dashboard keeps a saved Groom category when its preview has no results', async ({ browser }) => {
  const member = await createMember(browser, `Empty Groom ${randomUUID().slice(0, 6)}`);
  try {
    await confirmLookingFor(member, 'GROOM');
    const page = await member.context.newPage();
    const categoriesRequested: string[] = [];
    await page.route('**/member/profiles/search?**', (route) => {
      categoriesRequested.push(new URL(route.request().url()).searchParams.get('category') ?? '');
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], meta: { page: 1, pageSize: 8, totalItems: 0, totalPages: 0 } }) });
    });
    await page.goto('/dashboard');
    await expect(page.getByText('No approved public Groom profiles are available yet', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open Discover Matches' })).toHaveAttribute('href', '/member/discover?category=GROOM');
    await expect.poll(() => categoriesRequested).toContain('GROOM');
    expect(categoriesRequested).not.toContain('BRIDE');
    await page.close();
  } finally {
    await member.context.close();
  }
});
