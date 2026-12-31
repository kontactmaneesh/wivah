import { useEffect, useId, useRef, useState } from 'react';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { confirmLookingFor, getPartnerPreferences, savePartnerPreferences, type PartnerPreferences, type PreferenceMode } from './partner-preferences.api';
import { ProfileApiError } from './profile.api';
import { preferenceOptions } from './preference-options';

const criteria = [
  { key: 'age', label: 'Age', kind: 'range', min: 18, max: 100 },
  { key: 'location', label: 'Location', kind: 'multi', options: preferenceOptions.locations },
  { key: 'religionCommunity', label: 'Religion and community', kind: 'group', fields: [{ key: 'religion', label: 'Religion', options: preferenceOptions.religions }, { key: 'community', label: 'Community', options: preferenceOptions.communities }] },
  { key: 'education', label: 'Education', kind: 'multi', options: preferenceOptions.education },
  { key: 'profession', label: 'Profession and career', kind: 'multi', options: preferenceOptions.profession },
  { key: 'motherTongue', label: 'Mother tongue', kind: 'multi', options: preferenceOptions.motherTongue },
  { key: 'lifestyle', label: 'Lifestyle', kind: 'group', fields: [{ key: 'dietPreference', label: 'Diet', options: preferenceOptions.dietPreference }, { key: 'smoking', label: 'Smoking', options: preferenceOptions.smoking }, { key: 'alcohol', label: 'Alcohol', options: preferenceOptions.alcohol }] },
  { key: 'familyPreferences', label: 'Family preferences', kind: 'group', fields: [{ key: 'familyType', label: 'Family type', options: preferenceOptions.familyType }, { key: 'familyValues', label: 'Family values', options: preferenceOptions.familyValues }] },
  { key: 'height', label: 'Height in centimetres', kind: 'range', min: 1, max: undefined },
] as const;

function populated(value: unknown) {
  if (value == null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.values(value).some(populated);
  return true;
}

function MultiSelect({ id, label, value, available, onChange }: { id: string; label: string; value: unknown; available: readonly string[]; onChange: (values: string[]) => void }) {
  const selected = Array.isArray(value) ? value as string[] : [];
  return <fieldset id={id} className="grid gap-2">
    <legend className="text-secondary font-medium">{label}</legend>
    <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
      {available.map((option) => <label key={option} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-secondary hover:bg-surface-soft">
        <input type="checkbox" checked={selected.includes(option)} onChange={(event) => onChange(event.target.checked ? [...selected, option] : selected.filter((item) => item !== option))} />
        <span>{option.replaceAll('_', ' ')}</span>
      </label>)}
    </div>
  </fieldset>;
}

type LocationChoice = { countryCode?: string; state?: string; city?: string };
function asLocationChoices(value: unknown): LocationChoice[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => typeof item === 'string' ? [{ city: item }] : item && typeof item === 'object' && !Array.isArray(item) ? [item as LocationChoice] : []);
}

function LocationPreferences({ idPrefix, value, onChange }: { idPrefix: string; value: unknown; onChange: (choices: LocationChoice[]) => void }) {
  const choices = asLocationChoices(value);
  const rows = choices.length ? choices : [{}];
  function update(index: number, field: keyof LocationChoice, next: string) {
    const updated = [...rows];
    const choice = { ...updated[index] };
    if (!next.trim()) delete choice[field];
    else choice[field] = field === 'countryCode' ? next.trim().toUpperCase() : next.trimStart();
    updated[index] = choice;
    onChange(updated.filter((item) => item.countryCode || item.state || item.city));
  }
  return <div className="grid gap-3" role="group" aria-label="Preferred locations">
    {rows.map((choice, index) => <fieldset key={`${idPrefix}-location-${index}`} className="grid gap-3 rounded-lg border border-outline p-3 sm:grid-cols-3">
      <legend className="px-1 text-label font-medium">Location choice {index + 1}</legend>
      {(['countryCode', 'state', 'city'] as const).map((field) => {
        const labels = { countryCode: 'Country code (ISO alpha-2)', state: 'State or province', city: 'City' };
        const id = `${idPrefix}-location-${index}-${field}`;
        return <label key={field} htmlFor={id} className="grid min-w-0 gap-1.5 text-label font-medium">{labels[field]}
          <input id={id} type="text" maxLength={field === 'countryCode' ? 2 : 100} autoCapitalize={field === 'countryCode' ? 'characters' : 'words'} value={choice[field] ?? ''} placeholder={field === 'countryCode' ? 'IN' : ''} onChange={(event) => update(index, field, event.target.value)} className="min-h-11 min-w-0 rounded-lg border border-outline bg-surface px-3 text-body" />
        </label>;
      })}
      {choices.length > 0 && <button type="button" className="text-link justify-self-start sm:col-span-3" aria-label={`Remove location choice ${index + 1}`} onClick={() => onChange(choices.filter((_, choiceIndex) => choiceIndex !== index))}>Remove location choice</button>}
    </fieldset>)}
    <button type="button" className="button button-outline justify-self-start" onClick={() => onChange([...rows, {}])}>Add another location choice</button>
    <p className="text-caption text-muted">Enter any combination. Every level you fill must match; an empty level stays open. Country uses its two-letter ISO code.</p>
  </div>;
}

export function PartnerPreferencesEditor({ profileId, onSaved, onLookingForSaved }: { profileId: string; onSaved?: () => void; onLookingForSaved?: () => void }) {
  const idPrefix = useId();
  const [settings, setSettings] = useState<PartnerPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingLookingFor, setSavingLookingFor] = useState(false);
  const lookingForSaveInFlight = useRef(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [lookingForDraft, setLookingForDraft] = useState<'BRIDE' | 'GROOM' | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    getPartnerPreferences(profileId, controller.signal)
      .then((loaded) => { setSettings(loaded); setLookingForDraft(loaded.lookingFor ?? loaded.suggestedLookingFor); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Preferences could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [profileId]);

  function setValue(key: string, value: unknown) {
    if (!settings) return;
    const values = { ...settings.values };
    if (!populated(value)) {
      delete values[key];
      const modes = { ...settings.modes };
      delete modes[key];
      setSettings({ ...settings, values, modes });
      return;
    }
    setSettings({ ...settings, values: { ...values, [key]: value } });
  }

  function setMode(key: string, mode: PreferenceMode) {
    if (!settings) return;
    setSettings({ ...settings, modes: { ...settings.modes, [key]: mode } });
  }

  async function saveLookingFor() {
    if (!settings || !lookingForDraft || saving || lookingForSaveInFlight.current) return;
    lookingForSaveInFlight.current = true;
    setError(''); setFeedback(''); setSaving(true); setSavingLookingFor(true);
    try {
      const updated = await confirmLookingFor(profileId, settings, lookingForDraft);
      setSettings({ ...updated, suggestedLookingFor: settings.suggestedLookingFor });
      setFeedback(`Looking For ${lookingForDraft === 'BRIDE' ? 'Bride' : 'Groom'} is saved.`);
      onLookingForSaved?.();
    } catch (reason) {
      setError(reason instanceof Error ? `${reason.message} Try again or reload your preferences.` : 'Looking For could not be saved. Try again.');
    } finally { lookingForSaveInFlight.current = false; setSavingLookingFor(false); setSaving(false); }
  }

  async function save() {
    if (!settings) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const updated = await savePartnerPreferences(profileId, settings);
      setSettings(updated);
      setFeedback('Your private preferences are saved.');
      onSaved?.();
    } catch (reason) {
      if (reason instanceof ProfileApiError && reason.status === 409) setError('Preferences changed in another session. Reload the page to get the latest settings.');
      else setError(reason instanceof Error ? reason.message : 'Preferences could not be saved.');
    } finally { setSaving(false); }
  }

  if (loading) return <p role="status" className="text-muted">Loading private preferences…</p>;
  if (!settings) return <FeedbackMessage tone="error">{error || 'Partner preferences are unavailable.'}</FeedbackMessage>;

  const activeKeys = Object.keys(settings.values).filter((key) => populated(settings.values[key]));
  const needsMode = activeKeys.some((key) => !settings.modes[key]);
  const rangeErrors = criteria.flatMap((criterion) => {
    if (criterion.kind !== 'range') return [];
    const range = settings.values[criterion.key] as Record<string, unknown> | undefined;
    if (!range) return [];
    const min = range.min;
    const max = range.max;
    const validBound = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= criterion.min && (criterion.max === undefined || value <= criterion.max);
    const boundsText = criterion.max === undefined ? `a whole number of at least ${criterion.min}` : `a whole number from ${criterion.min} to ${criterion.max}`;
    if (min !== undefined && !validBound(min)) return [{ key: criterion.key, message: `${criterion.label} minimum must be ${boundsText}.` }];
    if (max !== undefined && !validBound(max)) return [{ key: criterion.key, message: `${criterion.label} maximum must be ${boundsText}.` }];
    if (typeof min === 'number' && typeof max === 'number' && min > max) return [{ key: criterion.key, message: `${criterion.label} maximum must be at least the minimum.` }];
    return [];
  });
  const locationErrors = asLocationChoices(settings.values.location).flatMap((choice, index) => {
    if (choice.countryCode && !/^[A-Z]{2}$/.test(choice.countryCode.trim())) return [`Location choice ${index + 1}: country code must be two letters (ISO alpha-2).`];
    if (choice.state !== undefined && (!choice.state.trim() || choice.state.trim().length > 100)) return [`Location choice ${index + 1}: state must be 1–100 characters.`];
    if (choice.city !== undefined && (!choice.city.trim() || choice.city.trim().length > 100)) return [`Location choice ${index + 1}: city must be 1–100 characters.`];
    return [];
  });

  return <div className="grid gap-5" aria-busy={saving}>
    <p className="text-secondary text-muted">These settings are private to you. Required preferences filter profiles; Preferred preferences affect their order. Required filters can reduce the number of recommendations. Leave a field blank to keep it open.</p>
    <fieldset className="grid gap-3 rounded-xl border border-outline p-4 sm:p-5" aria-describedby={`${idPrefix}-looking-for-help`}>
      <legend className="px-1 font-serif text-section-title font-semibold">Looking For</legend>
      <p id={`${idPrefix}-looking-for-help`} className="text-secondary text-muted">Private to you. Confirm your choice to use it for recommendations and member discovery.</p>
      <div className="flex flex-wrap gap-5">{(['BRIDE', 'GROOM'] as const).map((choice) => <label key={choice} className="inline-flex min-h-11 items-center gap-2"><input type="radio" name={`${idPrefix}-looking-for`} checked={lookingForDraft === choice} onChange={() => setLookingForDraft(choice)} />{choice === 'BRIDE' ? 'Bride' : 'Groom'}{!settings.lookingForConfirmedAt && settings.suggestedLookingFor === choice && <span className="text-caption">Suggested</span>}</label>)}</div>
      {!settings.lookingForConfirmedAt && !settings.suggestedLookingFor && <p className="text-secondary">Select Bride or Groom.</p>}
      <button type="button" className="button button-primary justify-self-start" aria-disabled={saving || undefined} disabled={!lookingForDraft || (settings.lookingFor === lookingForDraft && Boolean(settings.lookingForConfirmedAt))} onClick={() => void saveLookingFor()}>{savingLookingFor ? 'Saving Looking For…' : settings.lookingForConfirmedAt ? 'Save Looking For' : 'Confirm and save'}</button>
      {savingLookingFor && <p role="status" aria-live="polite" className="text-secondary text-muted">Saving Looking For…</p>}
    </fieldset>
    {needsMode && <FeedbackMessage tone="info">Choose Required or Preferred for each filled field before saving. Existing height bounds need a mode before they can affect recommendations.</FeedbackMessage>}
    {criteria.map((criterion) => {
      const current = settings.values[criterion.key];
      const isPopulated = populated(current);
      const rangeError = rangeErrors.find((item) => item.key === criterion.key)?.message;
      const rangeErrorId = `${idPrefix}-${criterion.key}-error`;
      return <fieldset key={criterion.key} className="grid gap-4 rounded-xl border border-outline p-4 sm:p-5">
        <legend className="px-1 font-serif text-section-title font-semibold">{criterion.label}</legend>
        {criterion.kind === 'range' ? <div className="grid gap-3 sm:grid-cols-2">
          {(['min','max'] as const).map((bound) => {
            const inputId = `${idPrefix}-${criterion.key}-${bound}`;
            return <label key={bound} htmlFor={inputId} className="grid gap-1.5 text-secondary font-medium">{`${criterion.label} ${bound === 'min' ? 'minimum' : 'maximum'}`}
              <input id={inputId} type="number" min={criterion.min} max={criterion.max} step={1} aria-invalid={Boolean(rangeError)} aria-describedby={rangeError ? rangeErrorId : undefined} value={typeof current === 'object' && current ? String((current as Record<string, unknown>)[bound] ?? '') : ''} onChange={(event) => { const range = typeof current === 'object' && current ? current as Record<string, unknown> : {}; setValue(criterion.key, { ...range, [bound]: event.target.value ? Number(event.target.value) : undefined }); }} className="min-h-11 rounded-lg border border-outline bg-surface px-3 text-body" />
            </label>;
          })}
        </div> : criterion.key === 'location' ? <LocationPreferences idPrefix={idPrefix} value={current} onChange={(value) => setValue(criterion.key, value)} /> : criterion.kind === 'multi' ? <MultiSelect id={`preference-${criterion.key}`} label="Choose one or more" value={current} available={criterion.options} onChange={(value) => setValue(criterion.key, value)} /> : <div className="grid gap-4 sm:grid-cols-2">
          {criterion.fields.map((field) => <MultiSelect key={field.key} id={`preference-${field.key}`} label={field.label} value={typeof current === 'object' && current ? (current as Record<string, unknown>)[field.key] : []} available={field.options} onChange={(value) => { const group = typeof current === 'object' && current ? current as Record<string, unknown> : {}; setValue(criterion.key, { ...group, [field.key]: value }); }} />)}
        </div>}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="radiogroup" aria-label={`${criterion.label} importance`} aria-describedby={`${idPrefix}-${criterion.key}-mode-guidance`}>
          <span id={`${idPrefix}-${criterion.key}-mode-guidance`} className="text-secondary text-muted">{isPopulated ? 'Choose Required or Preferred' : 'Open preference'}</span>
          {(['REQUIRED','PREFERRED'] as const).map((mode) => <label key={mode} className="inline-flex min-h-11 items-center gap-2 text-secondary">
            <input type="radio" name={`mode-${criterion.key}`} value={mode} checked={settings.modes[criterion.key] === mode} disabled={!isPopulated} onChange={() => setMode(criterion.key, mode)} />
            {mode === 'REQUIRED' ? 'Required' : 'Preferred'}
          </label>)}
          {!isPopulated && <span className="text-caption text-muted">No filter or ranking effect</span>}
        </div>
        {rangeError && <p id={rangeErrorId} className="ui-field-error" role="alert" aria-atomic="true">{rangeError}</p>}
      </fieldset>;
    })}
    {locationErrors.map((message) => <FeedbackMessage key={message} tone="error">{message}</FeedbackMessage>)}
    {error && <FeedbackMessage tone="error">{error}</FeedbackMessage>}
    {feedback && <FeedbackMessage tone="success">{feedback}</FeedbackMessage>}
    <div><button type="button" className="button button-primary min-h-11 px-5" disabled={saving || needsMode || rangeErrors.length > 0 || locationErrors.length > 0} onClick={() => void save()}>{saving ? 'Saving preferences…' : 'Save preferences'}</button></div>
  </div>;
}
