import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildShortlistPath, resolveMemberSummaryReturnPath } from '../src/features/shortlists/shortlistRoutes.ts';
import { profileInitials } from '../src/features/landing/profileInitials.ts';
import { AuthApiError, authErrorMessage } from '../src/features/auth/auth-errors.ts';

const webRoot = resolve(import.meta.dirname, '..');
const source = async (path: string) => readFile(resolve(webRoot, path), 'utf8');

test('authentication API connection failures tell members to connect to Wivaah', () => {
  assert.equal(
    authErrorMessage(new AuthApiError(), 'request'),
    'Could not connect to Wivaah. Check that the API is running, then try again.',
  );
});

test('shortlist URLs normalize search and preserve page state', () => {
  assert.equal(buildShortlistPath('  Priya  ', 3), '/member/shortlisted?search=Priya&page=3');
  assert.equal(buildShortlistPath('', 1), '/member/shortlisted');
  assert.equal(buildShortlistPath('x'.repeat(120), 0), `/member/shortlisted?search=${'x'.repeat(100)}`);
});

test('member summary return path restores shortlist search and page safely', () => {
  const origin = 'http://127.0.0.1:5173';
  assert.equal(resolveMemberSummaryReturnPath('/member/shortlisted?search=Priya&page=3', origin), '/member/shortlisted?search=Priya&page=3');
  assert.equal(resolveMemberSummaryReturnPath('/member/shortlisted?page=1&search=%20Pune%20', origin), '/member/shortlisted?search=Pune');
  assert.equal(resolveMemberSummaryReturnPath('/member/shortlisted?search=Pune&page=2&page=3', origin), '/member/discover?category=BRIDE');
  assert.equal(resolveMemberSummaryReturnPath('//example.com/member/shortlisted', origin), '/member/discover?category=BRIDE');
  assert.equal(resolveMemberSummaryReturnPath('/member/shortlisted?search=Pune#private', origin), '/member/discover?category=BRIDE');
});

test('member summary return path preserves recommendation pagination safely', () => {
  const origin = 'https://wivah.example';
  assert.equal(resolveMemberSummaryReturnPath('/member/recommendations?page=4', origin), '/member/recommendations?page=4');
  assert.equal(resolveMemberSummaryReturnPath('/member/recommendations?page=1', origin), '/member/recommendations');
  assert.equal(resolveMemberSummaryReturnPath('/member/recommendations?search=secret', origin), '/member/discover?category=BRIDE');
  assert.equal(resolveMemberSummaryReturnPath('/member/recommendations?page=0', origin), '/member/discover?category=BRIDE');
});

test('profile cards use stable initials when an eligible photo is unavailable', () => {
  assert.equal(profileInitials('Priya Nair'), 'PN');
  assert.equal(profileInitials('  Meera   Iyer  '), 'MI');
  assert.equal(profileInitials('Rahul'), 'R');
  assert.equal(profileInitials(''), '');
});

test('shared controls expose accessible names, keyboard-native controls, and focus treatment', async () => {
  const search = await source('src/components/ui/SearchField.tsx');
  const pagination = await source('src/components/ui/PaginationControls.tsx');
  const styles = await source('src/styles.css');
  assert.match(search, /htmlFor=\{id\}/);
  assert.match(search, /type="search"/);
  assert.match(pagination, /<nav[^>]+aria-label=\{label\}/);
  assert.match(pagination, /type="button"/);
  assert.match(pagination, /aria-live="polite"/);
  assert.match(styles, /\.shortlist-search-form :is\(button, input\):focus-visible/);
  assert.match(styles, /--control-height: 2\.75rem/);
  assert.match(styles, /--control-height-primary: 2\.75rem/);
  assert.match(styles, /\.button \{[^}]*min-height: var\(--control-height-primary\)/);
  assert.match(styles, /\.public-pagination \.button:disabled/);
});

test('guest, member discovery, and shortlist compose the shared list controls', async () => {
  const guest = await source('src/features/landing/components/GuestSearchForm.tsx');
  const grid = await source('src/features/landing/components/PublicProfileGrid.tsx');
  const memberDiscovery = await source('src/features/landing/MemberDiscoverPage.tsx');
  const shortlist = await source('src/features/shortlists/ShortlistedPage.tsx');
  const styles = await source('src/styles.css');
  assert.match(guest, /SearchField/);
  assert.match(grid, /PaginationControls/);
  assert.match(memberDiscovery, /PublicProfileGrid/);
  assert.match(shortlist, /SearchField/);
  assert.match(shortlist, /PaginationControls/);
  assert.match(styles, /@media \(max-width: 600px\) \{ \.shortlist-search-form/);
  assert.match(styles, /\.shortlist-search-field \{ grid-column: 1 \/ -1/);
  assert.match(styles, /\.public-pagination \{ flex-wrap: wrap/);
});
