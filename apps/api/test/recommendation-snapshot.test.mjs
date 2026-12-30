import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveSnapshotScore, snapshotEntryMatchesCandidate } from '../dist/src/profiles/recommendations.service.js';

const cached = { publishedRevisionId: 'revision-1', preferenceVersion: 4, visibilitySignature: 'BASIC_INFORMATION,LOCATION' };

test('warm recommendation snapshots reuse scores only while profile, preference and visibility fingerprints match', () => {
  assert.equal(snapshotEntryMatchesCandidate(cached, { ...cached }), true);
  assert.equal(snapshotEntryMatchesCandidate(cached, { ...cached, publishedRevisionId: 'revision-2' }), false);
  assert.equal(snapshotEntryMatchesCandidate(cached, { ...cached, preferenceVersion: 5 }), false);
  assert.equal(snapshotEntryMatchesCandidate(cached, { ...cached, visibilitySignature: 'BASIC_INFORMATION' }), false);
});

test('a matching warm snapshot bypasses full scoring and a changed fingerprint recalculates', () => {
  const entry = {
    ...cached,
    profileId: 'candidate-1',
    preferenceAlignment: { score: 91, compared: 4, configured: 5, coveragePercent: 80, limitedInformation: false, reasons: ['Matches your location preferences'] },
    sortScore: 91.25,
    coverage: 0.8,
  };
  let calculations = 0;
  const calculate = () => {
    calculations += 1;
    return { excluded: false, score: 10, unroundedScore: 10, freshnessBonus: 0, compared: 1, configured: 1, coveragePercent: 100, limitedInformation: false, reasons: [] };
  };
  const warm = resolveSnapshotScore(entry, { ...cached }, calculate);
  assert.equal(warm.reused, true);
  assert.equal(warm.result.score, 91);
  assert.equal(warm.result.unroundedScore, 91.25);
  assert.equal(calculations, 0);
  const stale = resolveSnapshotScore(entry, { ...cached, visibilitySignature: 'BASIC_INFORMATION' }, calculate);
  assert.equal(stale.reused, false);
  assert.equal(stale.result.score, 10);
  assert.equal(calculations, 1);
});
