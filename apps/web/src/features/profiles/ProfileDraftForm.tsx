import { useEffect, useState, type FormEvent } from 'react';
import type { MemberProfileDraft, ProfileDraftFields } from './profile.types';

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

const genderOptions = [
  ['WOMAN', 'Woman'], ['MAN', 'Man'], ['NON_BINARY', 'Non-binary'],
  ['SELF_DESCRIBED', 'Self-described'], ['PREFER_NOT_TO_SAY', 'Prefer not to say'],
] as const;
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

function dateEighteenYearsAgo() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - 18);
  return date.toISOString().slice(0, 10);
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
  const isEditable = profile.status === 'DRAFT' && profile.revision?.status === 'DRAFT';

  useEffect(() => {
    setFields(fieldsFromProfile(profile));
    setFeedback('');
    setError('');
  }, [profile.id, profile.revision?.id]);

  function setField<K extends keyof ProfileDraftFields>(key: K, value: ProfileDraftFields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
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
      setError(saveError instanceof Error ? saveError.message : 'Could not save this draft. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  const inputClass = 'mt-1 w-full rounded-lg border border-[#e6ddd3] bg-white px-3 py-2.5 text-sm text-[#332f30] outline-none focus:border-[#70283f] focus:ring-2 focus:ring-[#70283f]/10 disabled:bg-[#f6f2ed]';
  const labelClass = 'block text-sm font-medium text-[#625d5e]';

  return (
    <form className="rounded-2xl border border-[#e6ddd3] bg-white p-5 shadow-sm sm:p-7" onSubmit={submit}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#806844]">Private draft · Revision {profile.revision?.revisionNumber ?? 1}</span>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-[#332f30]">Profile details</h2>
          <p className="mt-1 text-sm text-[#817b77]">Save what you know now. You can complete the optional details later.</p>
        </div>
        <div className="min-w-28 rounded-xl bg-[#f9f3e8] px-4 py-3 text-center">
          <strong className="block text-2xl text-[#70283f]">{completionPercent(fields)}%</strong>
          <span className="text-xs text-[#817b77]">required fields</span>
        </div>
      </div>

      {!isEditable && <p className="mb-4 rounded-lg border border-[#eadcc8] bg-[#f9f3e8] p-3 text-sm text-[#625d5e]">This profile does not have an editable draft. Editing an approved profile requires a new revision.</p>}

      <fieldset disabled={!isEditable || isSaving} className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>Display name <span className="text-[#70283f]">*</span>
          <input className={inputClass} autoComplete="name" maxLength={80} minLength={2} value={fields.displayName ?? ''} onChange={(event) => setField('displayName', event.target.value || null)} placeholder="Name shown on your profile" />
        </label>
        <label className={labelClass}>Gender <span className="text-[#70283f]">*</span>
          <select className={inputClass} value={fields.gender ?? ''} onChange={(event) => setField('gender', (event.target.value || null) as ProfileDraftFields['gender'])}>
            <option value="">Select gender</option>{genderOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {fields.gender === 'SELF_DESCRIBED' && <label className={labelClass}>Gender description <span className="text-[#70283f]">*</span>
          <input className={inputClass} maxLength={100} value={fields.genderDescription ?? ''} onChange={(event) => setField('genderDescription', event.target.value || null)} />
        </label>}
        <label className={labelClass}>Date of birth <span className="text-[#70283f]">*</span>
          <input className={inputClass} type="date" max={dateEighteenYearsAgo()} value={fields.dateOfBirth ?? ''} onChange={(event) => setField('dateOfBirth', event.target.value || null)} />
          <span className="mt-1 block text-xs font-normal text-[#817b77]">You must be at least 18. Your full birth date stays private.</span>
        </label>
        <label className={labelClass}>Marital status <span className="text-[#70283f]">*</span>
          <select className={inputClass} value={fields.maritalStatus ?? ''} onChange={(event) => setField('maritalStatus', (event.target.value || null) as ProfileDraftFields['maritalStatus'])}>
            <option value="">Select status</option>{maritalOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {fields.maritalStatus === 'OTHER' && <label className={labelClass}>Marital status details <span className="text-[#70283f]">*</span>
          <input className={inputClass} maxLength={100} value={fields.maritalStatusDetails ?? ''} onChange={(event) => setField('maritalStatusDetails', event.target.value || null)} />
        </label>}
        <label className={labelClass}>Country <span className="text-[#70283f]">*</span>
          <select className={inputClass} value={fields.countryCode ?? ''} onChange={(event) => setField('countryCode', event.target.value || null)}>
            <option value="">Select country</option><option value="IN">India</option>
          </select>
        </label>
        <label className={labelClass}>State / province
          <input className={inputClass} maxLength={100} value={fields.state ?? ''} onChange={(event) => setField('state', event.target.value || null)} placeholder="e.g. Karnataka" />
        </label>
        <label className={labelClass}>City <span className="text-[#70283f]">*</span>
          <input className={inputClass} autoComplete="address-level2" maxLength={100} value={fields.city ?? ''} onChange={(event) => setField('city', event.target.value || null)} placeholder="e.g. Bengaluru" />
        </label>
        <label className={labelClass}>Height (cm)
          <input className={inputClass} type="number" min={120} max={230} value={fields.heightCm ?? ''} onChange={(event) => setField('heightCm', event.target.value ? Number(event.target.value) : null)} placeholder="Optional" />
        </label>
        <label className={labelClass}>Highest qualification
          <input className={inputClass} maxLength={150} value={fields.highestQualification ?? ''} onChange={(event) => setField('highestQualification', event.target.value || null)} placeholder="e.g. M.Tech" />
        </label>
        <label className={labelClass}>Profession
          <input className={inputClass} maxLength={120} value={fields.profession ?? ''} onChange={(event) => setField('profession', event.target.value || null)} placeholder="e.g. Software engineer" />
        </label>
        <label className={`${labelClass} sm:col-span-2`}>Profile headline
          <input className={inputClass} maxLength={120} value={fields.headline ?? ''} onChange={(event) => setField('headline', event.target.value || null)} placeholder="A short introduction (optional)" />
        </label>
        <label className={`${labelClass} sm:col-span-2`}>About me
          <textarea className={`${inputClass} min-h-28 resize-y`} maxLength={1000} value={fields.aboutMe ?? ''} onChange={(event) => setField('aboutMe', event.target.value || null)} placeholder="Tell people a little about yourself (optional)" />
        </label>
      </fieldset>

      {error && <p className="mt-4 rounded-lg border border-[#e8c7c4] bg-[#fff6f4] p-3 text-sm text-[#8d332c]" role="alert">{error}</p>}
      {feedback && <p className="mt-4 rounded-lg border border-[#d7e1d4] bg-[#f4f8f2] p-3 text-sm text-[#45664b]" role="status">{feedback}</p>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee6dd] pt-5">
        <p className="max-w-xl text-xs leading-relaxed text-[#817b77]">Your draft is private. Saving it does not submit it for approval or make it visible to other members.</p>
        <button className="rounded-lg bg-[#70283f] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#4d1d30] disabled:cursor-not-allowed disabled:opacity-50" type="submit" disabled={!isEditable || isSaving}>
          {isSaving ? 'Saving…' : 'Save draft'}
        </button>
      </div>
    </form>
  );
}
