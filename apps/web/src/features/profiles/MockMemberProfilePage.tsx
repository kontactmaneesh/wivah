import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { clearLegacyMockProfile, getMockRequiredCompletion, rahulSampleProfile, readLegacyMockProfile, type MockProfileFields } from './mockProfileData';
import { loadLocalMockProfile, MockProfileApiError, saveLocalMockProfile } from './mockProfile.api';
import { FormField, type FormControlA11yProps } from '../../components/ui/FormField';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { ActionButton } from '../../components/ui/ActionButton';

type Field = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'textarea' | 'select';
  options?: readonly string[];
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
};

type Section = { id: string; title: string; description: string; fields: Field[] };

const sections: Section[] = [
  {
    id: 'basic', title: 'Basic Information', description: 'The essential details shown on a matrimonial profile.', fields: [
      { key: 'displayName', label: 'Profile display name', required: true, maxLength: 80 },
      { key: 'gender', label: 'Gender', type: 'select', required: true, options: ['WOMAN', 'MAN', 'NON_BINARY', 'SELF_DESCRIBED', 'PREFER_NOT_TO_SAY'] },
      { key: 'genderDescription', label: 'Gender description', placeholder: 'Only needed for self-described gender', maxLength: 100 },
      { key: 'dateOfBirth', label: 'Date of birth', type: 'date', required: true },
      { key: 'heightCm', label: 'Height (cm)', type: 'number', placeholder: '120–230' },
      { key: 'maritalStatus', label: 'Marital status', type: 'select', required: true, options: ['NEVER_MARRIED', 'DIVORCED', 'WIDOWED', 'SEPARATED', 'OTHER'] },
      { key: 'maritalStatusDetails', label: 'Marital status details', placeholder: 'Only needed when status is Other', maxLength: 100 },
      { key: 'headline', label: 'Profile headline', placeholder: 'A short introduction', maxLength: 120 },
    ],
  },
  {
    id: 'religion', title: 'Religion & Community', description: 'These details are optional and private by default.', fields: [
      { key: 'religion', label: 'Religion', placeholder: 'Choose or enter a sample value', maxLength: 100 },
      { key: 'religionOther', label: 'Other religion', maxLength: 100 },
      { key: 'community', label: 'Community', maxLength: 100 },
      { key: 'subCommunity', label: 'Sub-community', maxLength: 100 },
      { key: 'motherTongue', label: 'Mother tongue', placeholder: 'Primary language', maxLength: 100 },
      { key: 'languages', label: 'Other languages', placeholder: 'Separate multiple languages with commas', maxLength: 300 },
    ],
  },
  {
    id: 'location', title: 'Location', description: 'Share a city or region only. Do not enter a home address.', fields: [
      { key: 'countryCode', label: 'Country', type: 'select', required: true, options: ['IN'] },
      { key: 'state', label: 'State / province', maxLength: 100 },
      { key: 'city', label: 'City', required: true, maxLength: 100 },
      { key: 'relocationPreference', label: 'Relocation preference', type: 'select', options: ['OPEN', 'SAME_CITY', 'SAME_COUNTRY', 'SPECIFIC_LOCATIONS'] },
      { key: 'relocationPreferredLocations', label: 'Preferred locations for relocation', placeholder: 'Separate multiple cities or regions with commas', maxLength: 500 },
    ],
  },
  {
    id: 'education', title: 'Education', description: 'Education information is optional. Catalogue values will be connected later.', fields: [
      { key: 'highestQualification', label: 'Highest qualification', maxLength: 150 },
      { key: 'qualificationDetails', label: 'Qualification details', maxLength: 150 },
      { key: 'institution', label: 'Institution / university', maxLength: 150 },
      { key: 'graduationYear', label: 'Graduation year', type: 'number', placeholder: 'e.g. 2017' },
      { key: 'additionalEducation', label: 'Additional education', type: 'textarea', placeholder: 'Add other qualifications (one per line)', maxLength: 750 },
    ],
  },
  {
    id: 'career', title: 'Career', description: 'Income is optional; use a range rather than an exact salary.', fields: [
      { key: 'employmentStatus', label: 'Employment status', type: 'select', options: ['EMPLOYED', 'SELF_EMPLOYED', 'BUSINESS', 'STUDENT', 'NOT_WORKING', 'OTHER'] },
      { key: 'profession', label: 'Profession / occupation', maxLength: 120 },
      { key: 'employer', label: 'Employer / organisation', maxLength: 120 },
      { key: 'workLocation', label: 'Work location (city / region)', maxLength: 100 },
      { key: 'annualIncomeRange', label: 'Annual income range', type: 'select', options: ['Below 3 LPA', '3–5 LPA', '5–10 LPA', '10–20 LPA', '20–30 LPA', '30–50 LPA', '50 LPA+', 'PREFER_NOT_TO_SAY'] },
      { key: 'incomeCurrency', label: 'Currency', type: 'select', options: ['INR'] },
    ],
  },
  {
    id: 'family', title: 'Family Details', description: 'Optional family details. Do not enter relatives’ contact details or exact addresses.', fields: [
      { key: 'familyType', label: 'Family type', type: 'select', options: ['NUCLEAR', 'JOINT', 'OTHER'] },
      { key: 'familyValues', label: 'Family values', type: 'select', options: ['TRADITIONAL', 'MODERATE', 'LIBERAL', 'OTHER'] },
      { key: 'fatherDetails', label: 'Father status / occupation', maxLength: 120 },
      { key: 'motherDetails', label: 'Mother status / occupation', maxLength: 120 },
      { key: 'siblings', label: 'Siblings', placeholder: 'Describe briefly', maxLength: 500 },
      { key: 'familyLocation', label: 'Family location (city / region)', maxLength: 100 },
      { key: 'familyDescription', label: 'About your family', type: 'textarea', maxLength: 500 },
    ],
  },
  {
    id: 'lifestyle', title: 'Lifestyle', description: 'Personal disclosures are optional. You can choose “Prefer not to say”.', fields: [
      { key: 'dietPreference', label: 'Diet preference', type: 'select', options: ['VEGETARIAN', 'NON_VEGETARIAN', 'EGGETARIAN', 'VEGAN', 'OTHER', 'PREFER_NOT_TO_SAY'] },
      { key: 'smoking', label: 'Smoking', type: 'select', options: ['NO', 'OCCASIONALLY', 'YES', 'PREFER_NOT_TO_SAY'] },
      { key: 'alcohol', label: 'Alcohol', type: 'select', options: ['NO', 'OCCASIONALLY', 'YES', 'PREFER_NOT_TO_SAY'] },
      { key: 'hobbies', label: 'Hobbies / interests', placeholder: 'Separate multiple items with commas', maxLength: 600 },
      { key: 'lifestyleDescription', label: 'Lifestyle description', type: 'textarea', maxLength: 500 },
    ],
  },
  {
    id: 'preferences', title: 'Partner Preferences', description: 'All preferences are optional. Leaving one blank means it is open.', fields: [
      { key: 'preferredAgeMin', label: 'Minimum preferred age', type: 'number', placeholder: '18–100' },
      { key: 'preferredAgeMax', label: 'Maximum preferred age', type: 'number', placeholder: '18–100' },
      { key: 'preferredHeightMinCm', label: 'Minimum preferred height (cm)', type: 'number', placeholder: '120–230' },
      { key: 'preferredHeightMaxCm', label: 'Maximum preferred height (cm)', type: 'number', placeholder: '120–230' },
      { key: 'preferredMaritalStatuses', label: 'Preferred marital statuses', placeholder: 'Separate values with commas', maxLength: 300 },
      { key: 'preferredReligions', label: 'Preferred religions', placeholder: 'Separate values with commas', maxLength: 500 },
      { key: 'preferredCommunities', label: 'Preferred communities', placeholder: 'Separate values with commas', maxLength: 500 },
      { key: 'preferredLocations', label: 'Preferred partner locations', placeholder: 'Separate cities or regions with commas', maxLength: 500 },
      { key: 'preferredEducation', label: 'Preferred education', placeholder: 'Separate values with commas', maxLength: 500 },
      { key: 'preferredProfessions', label: 'Preferred professions', placeholder: 'Separate values with commas', maxLength: 500 },
      { key: 'additionalExpectations', label: 'Additional expectations', type: 'textarea', maxLength: 500 },
    ],
  },
  {
    id: 'about', title: 'About Me', description: 'Write in your own voice. This text is not duplicated elsewhere in the saved profile.', fields: [
      { key: 'aboutMe', label: 'Personal description', type: 'textarea', placeholder: 'Tell people what matters to you and what you enjoy.', maxLength: 1000 },
    ],
  },
  { id: 'photos', title: 'Photos', description: 'Photo upload and moderation will be connected in a later step.', fields: [] },
];

const optionLabels: Record<string, string> = {
  WOMAN: 'Woman', MAN: 'Man', NON_BINARY: 'Non-binary', SELF_DESCRIBED: 'Self-described', PREFER_NOT_TO_SAY: 'Prefer not to say',
  NEVER_MARRIED: 'Never married', DIVORCED: 'Divorced', WIDOWED: 'Widowed', SEPARATED: 'Separated', OTHER: 'Other',
  IN: 'India', OPEN: 'Open to relocation', SAME_CITY: 'Same city', SAME_COUNTRY: 'Same country', SPECIFIC_LOCATIONS: 'Specific locations',
  EMPLOYED: 'Employed', SELF_EMPLOYED: 'Self-employed', BUSINESS: 'Business owner', STUDENT: 'Student', NOT_WORKING: 'Not working',
  NUCLEAR: 'Nuclear', JOINT: 'Joint', TRADITIONAL: 'Traditional', MODERATE: 'Moderate', LIBERAL: 'Liberal',
  VEGETARIAN: 'Vegetarian', NON_VEGETARIAN: 'Non-vegetarian', EGGETARIAN: 'Eggetarian', VEGAN: 'Vegan',
  NO: 'No', OCCASIONALLY: 'Occasionally', YES: 'Yes', INR: 'INR — Indian rupee',
};

function prettify(value: string) {
  return optionLabels[value] ?? value.replaceAll('_', ' ');
}

function SectionField({ field, value, onChange }: { field: Field; value: string; onChange: (value: string) => void }) {
  const baseClass = 'ui-field-control focus-visible:outline-3 focus-visible:outline-[#70283f] focus-visible:outline-offset-2';
  const common = (a11y: FormControlA11yProps) => ({ ...a11y, className: baseClass, maxLength: field.maxLength });
  const help = field.key === 'dateOfBirth' ? 'Your full birth date stays private.' : undefined;
  return (
    <div className={field.type === 'textarea' ? 'sm:col-span-2' : undefined}>
      <FormField id={field.key} label={field.label} required={field.required} help={help}>{(a11y) => field.type === 'select' ? (
        <select {...common(a11y)} value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Choose an option</option>
          {field.options?.map((option) => <option key={option} value={option}>{prettify(option)}</option>)}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea {...common(a11y)} className={`${baseClass} min-h-28 resize-y`} value={value} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input {...common(a11y)} type={field.type ?? 'text'} value={value} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
      )}</FormField>
    </div>
  );
}

export function MockMemberProfilePage() {
  const [fields, setFields] = useState<MockProfileFields>({ ...rahulSampleProfile });
  const [activeSectionId, setActiveSectionId] = useState(sections[0].id);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [photoNames, setPhotoNames] = useState<string[]>([]);
  const activeSection = sections.find((section) => section.id === activeSectionId) ?? sections[0];
  const requiredCompletion = useMemo(() => getMockRequiredCompletion(fields), [fields]);
  const completedSections = sections.filter((section) => section.fields.length > 0 && section.fields.some((field) => fields[field.key]?.trim())).length;

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrInitialize() {
      try {
        const stored = await loadLocalMockProfile(controller.signal);
        if (controller.signal.aborted) return;
        if (stored) {
          clearLegacyMockProfile();
          setFields({ ...rahulSampleProfile, ...stored });
          return;
        }
        const legacy = readLegacyMockProfile();
        const initial = legacy ? { ...rahulSampleProfile, ...legacy } : rahulSampleProfile;
        const saved = await saveLocalMockProfile(initial);
        clearLegacyMockProfile();
        if (!controller.signal.aborted) setFields({ ...rahulSampleProfile, ...saved });
      } catch (loadError: unknown) {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Could not load the local mock profile.');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    void loadOrInitialize();
    return () => controller.abort();
  }, []);

  function updateField(key: string, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    setFeedback('');
    setError('');
  }

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setFeedback('');
    setError('');
    try {
      const saved = await saveLocalMockProfile(fields);
      setFields({ ...rahulSampleProfile, ...saved });
      setFeedback('Demo draft saved to the local PostgreSQL database.');
    } catch (saveError: unknown) {
      setError(saveError instanceof MockProfileApiError ? saveError.message : 'Could not save the local mock profile.');
    } finally {
      setIsSaving(false);
    }
  }

  async function resetSample() {
    const sample = { ...rahulSampleProfile };
    setFields(sample);
    setPhotoNames([]);
    setError('');
    setFeedback('');
    setIsSaving(true);
    try {
      const saved = await saveLocalMockProfile(sample);
      setFields({ ...rahulSampleProfile, ...saved });
      setFeedback('Rahul’s sample profile has been restored in the local database.');
    } catch (resetError: unknown) {
      setError(resetError instanceof MockProfileApiError ? resetError.message : 'Could not reset the local mock profile.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] text-[#332f30]">
      <header className="flex min-h-16 items-center justify-between border-b border-[#e6ddd3] bg-[#fffdfa] px-4 sm:px-8">
        <Link className="flex items-center gap-3" to="/" aria-label="Wivaah home">
          <span className="grid size-10 place-items-center rounded-full border border-[#eadcc8] bg-[#f9f3e8] text-[#70283f]"><Icon name="heart" size={18} /></span>
          <span className="grid"><strong className="font-serif text-xl text-[#70283f]">Wivaah</strong><small className="text-xs text-[#625d5e]">Curated Matrimony</small></span>
        </Link>
        <Link className="min-w-0 max-w-full break-words text-sm font-medium text-[#70283f] hover:underline" to="/demo/dashboard">Back to dashboard</Link>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#d7e1d4] bg-[#f4f8f2] px-3 py-1 text-xs font-semibold text-[#45664b]"><span className="size-1.5 rounded-full bg-[#66896f]" />Local demo member · Rahul Sharma</span>
            <h1 className="mt-3 font-serif text-3xl font-semibold sm:text-4xl">My Profile</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#625d5e]">Explore the profile form using fictional sample details. This local demo uses a development-only API and does not sign in or publish a profile.</p>
          </div>
          <ActionButton variant="outline" className="px-4 disabled:opacity-50" type="button" onClick={resetSample} disabled={isSaving || isLoading}>Reset Rahul’s sample</ActionButton>
        </div>

        {isLoading && <p className="mb-5 rounded-lg border border-[#e6ddd3] bg-white p-4 text-sm text-[#625d5e]" role="status">Loading Rahul’s profile from the local database…</p>}
        {error && <div className="mb-5"><FeedbackMessage tone="error">{error}<button className="ml-2 font-semibold underline" type="button" onClick={() => window.location.reload()}>Retry</button></FeedbackMessage></div>}

        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#e6ddd3] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-[#625d5e]">Required information</p><p className="mt-1 text-sm text-[#625d5e]">Needed before a real profile can be submitted</p></div><strong className="font-serif text-3xl text-[#70283f]">{requiredCompletion.percent}%</strong></div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#eee8e1]" role="progressbar" aria-label="Required information completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={requiredCompletion.percent}><div className="h-full rounded-full bg-[#70283f] transition-all" style={{ width: `${requiredCompletion.percent}%` }} /></div>
            <p className="mt-2 text-xs text-[#625d5e]">{requiredCompletion.completed} of {requiredCompletion.total} required fields complete</p>
          </div>
          <div className="rounded-2xl border border-[#e6ddd3] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-[#625d5e]">Profile sections</p><p className="mt-1 text-sm text-[#625d5e]">Sections with sample content</p></div><strong className="font-serif text-3xl text-[#70283f]">{completedSections}/9</strong></div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#eee8e1]" role="progressbar" aria-label="Profile section completion" aria-valuemin={0} aria-valuemax={9} aria-valuenow={completedSections}><div className="h-full rounded-full bg-[#c5a46d] transition-all" style={{ width: `${Math.round(completedSections / 9 * 100)}%` }} /></div>
            <p className="mt-2 text-xs text-[#625d5e]">Photos are preview-only in this mock</p>
          </div>
        </div>

        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
          <nav className="grid min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-1" aria-label="Profile sections">
            {sections.map((section, index) => {
              const isActive = section.id === activeSectionId;
              const filled = section.fields.length > 0 && section.fields.some((field) => fields[field.key]?.trim());
              return <button key={section.id} type="button" onClick={() => { setActiveSectionId(section.id); setFeedback(''); }} aria-current={isActive ? 'step' : undefined} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${isActive ? 'border-[#70283f] bg-[#70283f] text-white shadow-sm' : 'border-[#e6ddd3] bg-[#fffdfa] text-[#625d5e] hover:border-[#c5a46d]'}`}>
                <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${isActive ? 'bg-white/15 text-white' : 'bg-[#f4eee6] text-[#806844]'}`}>{filled ? <Icon name="check" size={14} /> : index + 1}</span>
                <span className="min-w-0"><span className="block whitespace-normal break-words font-medium">{section.title}</span><span className={`block text-xs ${isActive ? 'text-white' : 'text-[#625d5e]'}`}>{filled ? 'Started' : section.id === 'photos' ? 'Preview only' : 'Optional draft section'}</span></span>
              </button>;
            })}
          </nav>

          <form className="min-w-0 rounded-2xl border border-[#e6ddd3] bg-white p-5 shadow-sm sm:p-7" onSubmit={saveDraft}>
            <fieldset className="min-w-0 border-0 p-0" disabled={isLoading || isSaving}>
            <div className="mb-6 border-b border-[#eee6dd] pb-5">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#806844]">Section {sections.findIndex((section) => section.id === activeSection.id) + 1} of {sections.length}</span>
              <h2 className="profile-section-title mt-2 font-serif text-2xl font-semibold">{activeSection.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#625d5e]">{activeSection.description}</p>
            </div>

            {activeSection.id === 'photos' ? (
              <div className="rounded-xl border border-dashed border-[#d9cbbb] bg-[#faf7f2] p-6">
                <div className="mx-auto grid max-w-lg justify-items-center text-center">
                  <span className="grid size-12 place-items-center rounded-full bg-white text-[#70283f]"><Icon name="heart" /></span>
                  <h3 className="mt-4 font-semibold">Photo upload preview</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#625d5e]">The real photo flow will use private storage, processing, moderation, and owner visibility controls. This mock only reads filenames in this browser and does not upload or retain image files.</p>
                  <label className="mt-5 inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-[#817b77] bg-white px-4 py-2.5 text-sm font-medium text-[#70283f] hover:bg-[#f9f3e8] focus-within:outline-3 focus-within:outline-[#70283f] focus-within:outline-offset-2">Choose files for local preview<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setPhotoNames(Array.from(event.target.files ?? []).map((file) => file.name))} /></label>
                  {photoNames.length > 0 && <ul className="mt-4 w-full text-left text-xs text-[#625d5e]">{photoNames.slice(0, 10).map((name) => <li className="truncate border-t border-[#eee6dd] py-2" key={name}>{name}</li>)}</ul>}
                </div>
              </div>
            ) : (
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                {activeSection.fields
                  .filter((field) => field.key !== 'genderDescription' || fields.gender === 'SELF_DESCRIBED')
                  .filter((field) => field.key !== 'maritalStatusDetails' || fields.maritalStatus === 'OTHER')
                  .map((field) => <SectionField key={field.key} field={field} value={fields[field.key] ?? ''} onChange={(value) => updateField(field.key, value)} />)}
              </div>
            )}

            {activeSection.id === 'basic' && <p className="mt-4 rounded-lg bg-[#f9f3e8] p-3 text-xs leading-relaxed text-[#625d5e]">Date of birth is used to confirm the profile subject is at least 18. A real profile must never expose the full birth date publicly.</p>}
            {feedback && <div className="mt-5"><FeedbackMessage tone="success">{feedback}</FeedbackMessage></div>}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee6dd] pt-5">
              <p className="max-w-xl text-xs leading-relaxed text-[#625d5e]">Demo data is saved to the local database. It does not create a real account, submit for approval, or become public.</p>
              <div className="flex flex-wrap gap-2">
                <ActionButton variant="outline" className="px-4 disabled:opacity-40" type="button" onClick={() => { const index = sections.findIndex((section) => section.id === activeSection.id); setActiveSectionId(sections[Math.max(0, index - 1)].id); setFeedback(''); }} disabled={activeSection.id === sections[0].id}>Previous</ActionButton>
                {activeSection.id !== 'photos' ? <ActionButton variant="outline" className="px-4" type="button" onClick={() => { const index = sections.findIndex((section) => section.id === activeSection.id); setActiveSectionId(sections[index + 1].id); setFeedback(''); }}>Next</ActionButton> : <ActionButton variant="outline" className="px-4" type="button" onClick={() => setPhotoNames([])}>Clear filenames</ActionButton>}
                <ActionButton className="px-5 disabled:cursor-wait disabled:opacity-50" type="submit" disabled={isSaving || isLoading} busy={isSaving}>{isSaving ? 'Saving…' : 'Save demo draft'}</ActionButton>
              </div>
            </div>
            </fieldset>
          </form>
        </div>
      </main>
    </div>
  );
}
