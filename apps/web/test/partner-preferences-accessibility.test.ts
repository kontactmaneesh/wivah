import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (path: string) => readFile(resolve(root, path), 'utf8');

test('preference criteria expose grouped labels and keyboard-native importance choices', async () => {
  const editor = await read('src/features/profiles/PartnerPreferencesEditor.tsx');
  const styles = await read('src/styles.css');
  assert.match(editor, /<fieldset key=\{criterion\.key\}/);
  assert.match(editor, /<legend[^>]*>\{criterion\.label\}<\/legend>/);
  assert.match(editor, /role="radiogroup" aria-label=\{`\$\{criterion\.label\} importance`\}/);
  assert.match(editor, /type="radio" name=\{`mode-\$\{criterion\.key\}`\}/);
  assert.match(editor, /mode === 'REQUIRED' \? 'Required' : 'Preferred'/);
  assert.match(editor, /'Open preference'/);
  assert.match(editor, /key: 'height', label: 'Height in centimetres', kind: 'range', min: 1, max: undefined/);
  assert.match(styles, /:focus-visible\s*\{\s*outline: var\(--focus-ring-width\)/);
});

test('range validation is announced and associated with the relevant controls', async () => {
  const editor = await read('src/features/profiles/PartnerPreferencesEditor.tsx');
  const feedback = await read('src/components/ui/FeedbackMessage.tsx');
  assert.match(editor, /aria-invalid=\{Boolean\(rangeError\)\}/);
  assert.match(editor, /aria-describedby=\{rangeError \? rangeErrorId : undefined\}/);
  assert.match(editor, /id=\{rangeErrorId\} className="ui-field-error" role="alert" aria-atomic="true"/);
  assert.match(editor, /tone="error">\{error\}<\/FeedbackMessage>/);
  assert.match(feedback, /tone === 'error' \? 'alert' : 'status'/);
  assert.doesNotMatch(editor, /<div role="alert"><FeedbackMessage/);
  assert.doesNotMatch(editor, /<div role="status"><FeedbackMessage/);
});

test('restrictive guidance, save progress, failure and confirmation remain announced', async () => {
  const editor = await read('src/features/profiles/PartnerPreferencesEditor.tsx');
  assert.match(editor, /Required filters can reduce the number of recommendations/);
  assert.match(editor, /aria-busy=\{saving\}/);
  assert.match(editor, /setError\('Preferences changed in another session/);
  assert.match(editor, /setFeedback\('Your private preferences are saved\.'/);
  assert.match(editor, /tone="success">\{feedback\}<\/FeedbackMessage>/);
  assert.match(editor, /countryCode/);
  assert.match(editor, /Location choice \$\{index \+ 1\}/);
  assert.match(editor, /disabled=\{saving \|\| needsMode \|\| rangeErrors\.length > 0 \|\| locationErrors\.length > 0\}/);
});

test('Looking For uses a labelled native radio group with announced save feedback', async () => {
  const editor = await read('src/features/profiles/PartnerPreferencesEditor.tsx');
  assert.match(editor, /<fieldset className="grid gap-3 rounded-xl border border-outline p-4 sm:p-5" aria-describedby=/);
  assert.match(editor, /<legend className="px-1 font-serif text-section-title font-semibold">Looking For<\/legend>/);
  assert.match(editor, /type="radio" name=\{`\$\{idPrefix\}-looking-for`\}/);
  assert.match(editor, /Confirm and save/);
  assert.match(editor, /savingLookingFor \? 'Saving Looking For…'/);
  assert.match(editor, /aria-disabled=\{saving \|\| undefined\}/);
  assert.match(editor, /\{savingLookingFor && <p role="status" aria-live="polite"/);
  assert.match(editor, /lookingForSaveInFlight\.current\) return/);
  assert.match(editor, /Looking For \$\{lookingForDraft/);
  assert.match(editor, /tone="success">\{feedback\}<\/FeedbackMessage>/);
});
