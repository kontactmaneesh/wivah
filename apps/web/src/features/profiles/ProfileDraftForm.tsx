import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { MemberProfileDraft, ProfileDraftFields } from './profile.types';
import { dateEighteenYearsAgo, genderOptions } from './profile-fields';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { FormField, type FormControlA11yProps } from '../../components/ui/FormField';
import { ProfileApiError } from './profile.api';

function ProfileField({
  id,
  label,
  required = false,
  help,
  error,
  wide = false,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  help?: string;
  error?: string;
  wide?: boolean;
  children: (props: FormControlA11yProps) => ReactNode;
}) {
  return <div className={wide ? 'sm:col-span-2' : undefined}><FormField id={id} label={label} required={required} help={help} error={error}>{children}</FormField></div>;
}

const blankFields: ProfileDraftFields = {
  displayName: null,
  gender: null,
  genderDescription: null,
  dateOfBirth: null,
  heightCm: null,
  maritalStatus: null,
  maritalStatusDetails: null,
  headline: null,
  aboutMe: null,
  countryCode: null,
  state: null,
  city: null,
  highestQualification: null,
  profession: null,
};

const maritalOptions = [
  ['NEVER_MARRIED', 'Never married'], ['DIVORCED', 'Divorced'], ['WIDOWED', 'Widowed'],
  ['SEPARATED', 'Separated'], ['OTHER', 'Other'],
] as const;

function fieldsFromProfile(profile: MemberProfileDraft): ProfileDraftFields {
  const revision = profile.revision;
  if (!revision) return { ...blankFields };
  return {
    displayName: revision.displayName,
    gender: revision.gender,
    genderDescription: revision.genderDescription,
    dateOfBirth: revision.dateOfBirth,
    heightCm: revision.heightCm,
    maritalStatus: revision.maritalStatus,
    maritalStatusDetails: revision.maritalStatusDetails,
    headline: revision.headline,
    aboutMe: revision.aboutMe,
    countryCode: revision.countryCode,
    state: revision.state,
    city: revision.city,
    highestQualification: revision.highestQualification,
    profession: revision.profession,
  };
}

function completionPercent(fields: ProfileDraftFields) {
  const completed = [
    Boolean(fields.displayName?.trim()),
    Boolean(fields.gender && (fields.gender !== 'SELF_DESCRIBED' || fields.genderDescription?.trim())),
    Boolean(fields.dateOfBirth),
    Boolean(fields.maritalStatus && (fields.maritalStatus !== 'OTHER' || fields.maritalStatusDetails?.trim())),
    Boolean(fields.countryCode),
    Boolean(fields.city?.trim()),
  ].filter(Boolean).length;
  return Math.round(completed / 6 * 100);
}

export function ProfileDraftForm({
  profile,
  onSave,
}: {
  profile: MemberProfileDraft;
  onSave: (fields: ProfileDraftFields) => Promise<MemberProfileDraft>;
}) {
  const [fields, setFields] = useState<ProfileDraftFields>(() => fieldsFromProfile(profile));
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProfileDraftFields, string>>>({});
  const isEditable = profile.status === 'DRAFT' && profile.revision?.status === 'DRAFT';

  useEffect(() => {
    setFields(fieldsFromProfile(profile));
    setFeedback('');
    setError('');
    setFieldErrors({});
  }, [profile.id, profile.revision?.id]);

  function setField<K extends keyof ProfileDraftFields>(key: K, value: ProfileDraftFields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setFeedback('');
    setIsSaving(true);
    try {
      const saved = await onSave({
        ...fields,
        genderDescription: fields.gender === 'SELF_DESCRIBED' ? fields.genderDescription : null,
        maritalStatusDetails: fields.maritalStatus === 'OTHER' ? fields.maritalStatusDetails : null,
      });
      setFields(fieldsFromProfile(saved));
      setFeedback('Draft saved. It remains private until you choose to submit it for review.');
    } catch (saveError) {
      if (saveError instanceof ProfileApiError) setFieldErrors(saveError.fieldErrors);
      setError(saveError instanceof Error ? saveError.message : 'Could not save this draft. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  const inputClass = 'ui-field-control focus-visible:outline-3 focus-visible:outline-[#70283f] focus-visible:outline-offset-2 disabled:bg-[#f6f2ed]';
  const fieldId = (field: string) => `profile-${profile.id}-${field}`;

  return (
    <form className="rounded-2xl border border-[#e6ddd3] bg-white p-5 shadow-sm sm:p-7" onSubmit={submit}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#806844]">Private draft · Revision {profile.revision?.revisionNumber ?? 1}</span>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-[#332f30]">Profile details</h2>
          <p className="mt-1 text-sm text-[#625d5e]">Save what you know now. You can complete the optional details later.</p>
        </div>
        <div className="min-w-28 rounded-xl bg-[#f9f3e8] px-4 py-3 text-center">
          <strong className="block text-2xl text-[#70283f]">{completionPercent(fields)}%</strong>
          <span className="text-xs text-[#625d5e]">required fields</span>
        </div>
      </div>

      {!isEditable && <p className="mb-4 rounded-lg border border-[#eadcc8] bg-[#f9f3e8] p-3 text-sm text-[#625d5e]">This profile does not have an editable draft. Editing an approved profile requires a new revision.</p>}

      <fieldset disabled={!isEditable || isSaving} className="grid gap-4 sm:grid-cols-2">
        <ProfileField id={fieldId('display-name')} label="Display name" required error={fieldErrors.displayName}>{(a11y) => <input {...a11y} className={inputClass} autoComplete="name" maxLength={80} minLength={2} value={fields.displayName ?? ''} onChange={(event) => setField('displayName', event.target.value || null)} placeholder="Name shown on your profile" />}</ProfileField>
        <ProfileField id={fieldId('gender')} label="Gender" required error={fieldErrors.gender}>{(a11y) => <select {...a11y} className={inputClass} value={fields.gender ?? ''} onChange={(event) => setField('gender', (event.target.value || null) as ProfileDraftFields['gender'])}>
            <option value="">Select gender</option>{genderOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>}</ProfileField>
        {fields.gender === 'SELF_DESCRIBED' && <ProfileField id={fieldId('gender-description')} label="Gender description" required error={fieldErrors.genderDescription}>{(a11y) => <input {...a11y} className={inputClass} maxLength={100} value={fields.genderDescription ?? ''} onChange={(event) => setField('genderDescription', event.target.value || null)} />}</ProfileField>}
        <ProfileField id={fieldId('date-of-birth')} label="Date of birth" required help="You must be at least 18. Your full birth date stays private." error={fieldErrors.dateOfBirth}>{(a11y) => <input {...a11y} className={inputClass} type="date" max={dateEighteenYearsAgo()} value={fields.dateOfBirth ?? ''} onChange={(event) => setField('dateOfBirth', event.target.value || null)} />}</ProfileField>
        <ProfileField id={fieldId('marital-status')} label="Marital status" required error={fieldErrors.maritalStatus}>{(a11y) => <select {...a11y} className={inputClass} value={fields.maritalStatus ?? ''} onChange={(event) => setField('maritalStatus', (event.target.value || null) as ProfileDraftFields['maritalStatus'])}>
            <option value="">Select status</option>{maritalOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>}</ProfileField>
        {fields.maritalStatus === 'OTHER' && <ProfileField id={fieldId('marital-status-details')} label="Marital status details" required error={fieldErrors.maritalStatusDetails}>{(a11y) => <input {...a11y} className={inputClass} maxLength={100} value={fields.maritalStatusDetails ?? ''} onChange={(event) => setField('maritalStatusDetails', event.target.value || null)} />}</ProfileField>}
        <ProfileField id={fieldId('country')} label="Country" required error={fieldErrors.countryCode}>{(a11y) => <select {...a11y} className={inputClass} value={fields.countryCode ?? ''} onChange={(event) => setField('countryCode', event.target.value || null)}>
            <option value="">Select country</option><option value="IN">India</option>
          </select>}</ProfileField>
        <ProfileField id={fieldId('state')} label="State / province" error={fieldErrors.state}>{(a11y) => <input {...a11y} className={inputClass} maxLength={100} value={fields.state ?? ''} onChange={(event) => setField('state', event.target.value || null)} placeholder="e.g. Karnataka" />}</ProfileField>
        <ProfileField id={fieldId('city')} label="City" required error={fieldErrors.city}>{(a11y) => <input {...a11y} className={inputClass} autoComplete="address-level2" maxLength={100} value={fields.city ?? ''} onChange={(event) => setField('city', event.target.value || null)} placeholder="e.g. Bengaluru" />}</ProfileField>
        <ProfileField id={fieldId('height')} label="Height (cm)" error={fieldErrors.heightCm}>{(a11y) => <input {...a11y} className={inputClass} type="number" min={120} max={230} value={fields.heightCm ?? ''} onChange={(event) => setField('heightCm', event.target.value ? Number(event.target.value) : null)} placeholder="Optional" />}</ProfileField>
        <ProfileField id={fieldId('qualification')} label="Highest qualification" error={fieldErrors.highestQualification}>{(a11y) => <input {...a11y} className={inputClass} maxLength={150} value={fields.highestQualification ?? ''} onChange={(event) => setField('highestQualification', event.target.value || null)} placeholder="e.g. M.Tech" />}</ProfileField>
        <ProfileField id={fieldId('profession')} label="Profession" error={fieldErrors.profession}>{(a11y) => <input {...a11y} className={inputClass} maxLength={120} value={fields.profession ?? ''} onChange={(event) => setField('profession', event.target.value || null)} placeholder="e.g. Software engineer" />}</ProfileField>
        <ProfileField id={fieldId('headline')} label="Profile headline" wide>{(a11y) => <input {...a11y} className={inputClass} maxLength={120} value={fields.headline ?? ''} onChange={(event) => setField('headline', event.target.value || null)} placeholder="A short introduction (optional)" />}</ProfileField>
        <ProfileField id={fieldId('about-me')} label="About me" wide>{(a11y) => <textarea {...a11y} className={`${inputClass} min-h-28 resize-y`} maxLength={1000} value={fields.aboutMe ?? ''} onChange={(event) => setField('aboutMe', event.target.value || null)} placeholder="Tell people a little about yourself (optional)" />}</ProfileField>
      </fieldset>

      {error && <FeedbackMessage tone="error" className="mt-4">{error}</FeedbackMessage>}
      {feedback && <FeedbackMessage tone="success" className="mt-4">{feedback}</FeedbackMessage>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee6dd] pt-5">
        <p className="max-w-xl text-xs leading-relaxed text-[#625d5e]">Your draft is private. Saving it does not submit it for approval or make it visible to other members.</p>
        <ActionButton className="px-5 py-3 disabled:cursor-not-allowed disabled:opacity-50" type="submit" disabled={!isEditable} busy={isSaving}>
          {isSaving ? 'Saving…' : 'Save draft'}
        </ActionButton>
      </div>
    </form>
  );
}
