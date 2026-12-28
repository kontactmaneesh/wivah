import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { MemberProfileDraft, MemberProfilePreview, ProfileDraftFields } from './profile.types';
import { dateEighteenYearsAgo, genderOptions } from './profile-fields';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { FormField, type FormControlA11yProps } from '../../components/ui/FormField';
import { getProfilePreview, ProfileApiError } from './profile.api';
import { profileCompletion, requiredProfileFields } from './profile-completion';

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
  preferredHeightMinCm: null,
  preferredHeightMaxCm: null,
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
    preferredHeightMinCm: revision.preferredHeightMinCm,
    preferredHeightMaxCm: revision.preferredHeightMaxCm,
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

export function ProfileDraftForm({
  profile,
  onSave,
  onSubmit,
  onStartCorrections,
}: {
  profile: MemberProfileDraft;
  onSave: (fields: ProfileDraftFields) => Promise<MemberProfileDraft>;
  onSubmit: (profile: MemberProfileDraft) => Promise<MemberProfileDraft>;
  onStartCorrections: () => Promise<void>;
}) {
  const [fields, setFields] = useState<ProfileDraftFields>(() => fieldsFromProfile(profile));
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStartingCorrections, setIsStartingCorrections] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [activeSection, setActiveSection] = useState('basic');
  const [preview, setPreview] = useState<MemberProfilePreview | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [showPreviewChoices, setShowPreviewChoices] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProfileDraftFields, string>>>({});
  const cancelReviewRef = useRef<HTMLButtonElement>(null);
  const reviewTriggerRef = useRef<HTMLButtonElement>(null);
  const reviewWasOpenRef = useRef(false);
  const previewChoiceCancelRef = useRef<HTMLButtonElement>(null);
  const previewTriggerRef = useRef<HTMLButtonElement>(null);
  const previewChoicesWasOpenRef = useRef(false);
  const previewWasOpenRef = useRef(false);
  const isEditable = profile.status === 'DRAFT' && profile.revision?.status === 'DRAFT';
  const isCorrectionDraft = isEditable && Boolean(profile.correctionOfRevisionId);

  useEffect(() => {
    setFields(fieldsFromProfile(profile));
    setFeedback('');
    setError('');
    setFieldErrors({});
  }, [profile.id, profile.revision?.id]);

  useEffect(() => {
    if (!showReview) {
      if (reviewWasOpenRef.current) reviewTriggerRef.current?.focus();
      reviewWasOpenRef.current = false;
      return;
    }
    reviewWasOpenRef.current = true;
    cancelReviewRef.current?.focus();
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) setShowReview(false);
    }
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [showReview, isSubmitting]);

  useEffect(() => {
    if (!showPreviewChoices) {
      if (previewChoicesWasOpenRef.current) previewTriggerRef.current?.focus();
      previewChoicesWasOpenRef.current = false;
      return;
    }
    previewChoicesWasOpenRef.current = true;
    previewChoiceCancelRef.current?.focus();
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSaving) setShowPreviewChoices(false);
    }
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [showPreviewChoices, isSaving]);

  useEffect(() => {
    if (!preview) {
      if (previewWasOpenRef.current) previewTriggerRef.current?.focus();
      previewWasOpenRef.current = false;
      return;
    }
    previewWasOpenRef.current = true;
  }, [preview]);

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

  const genderGuidance = fields.gender && fields.gender !== 'SELF_DESCRIBED' &&
    /gender\s+(details|description)/i.test(profile.latestDecision?.reason ?? '') && (
      <span className="block mt-2 text-secondary">Gender details apply only when you select Self-described. Your current selection is complete.</span>
    );
  const inputClass = 'ui-field-control focus-visible:outline-3 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 disabled:bg-[var(--color-surface-soft)]';
  const completion = profileCompletion(fields);
  const requiredFields = requiredProfileFields(fields);
  const missingRequiredFields = requiredFields.filter((field) => !field.complete);
  const savedFields = fieldsFromProfile(profile);
  const hasUnsavedChanges = JSON.stringify(fields) !== JSON.stringify(savedFields);
  const canSubmit = isEditable && completion.completed === completion.required;
  const fieldId = (field: string) => `profile-${profile.id}-${field}`;
  const sections = [
    { id: 'basic', title: 'Basic information', fields: ['Display name', 'Gender', 'Date of birth', 'Marital status'] },
    { id: 'physical', title: 'Physical details', fields: ['Height'] },
    { id: 'location', title: 'Location', fields: ['Country', 'City'] },
    { id: 'education-career', title: 'Education & career', fields: [] },
    { id: 'about', title: 'About me', fields: [] },
    { id: 'preferences', title: 'Partner preferences', fields: [] },
  ];

  async function loadPreview() {
    setPreviewError('');
    setIsLoadingPreview(true);
    try {
      setPreview(await getProfilePreview(profile.id));
      setShowPreviewChoices(false);
    } catch (loadError) {
      setPreviewError(loadError instanceof Error ? loadError.message : 'Could not load your saved profile preview.');
    } finally {
      setIsLoadingPreview(false);
    }
  }

  async function previewAfterSaving() {
    setShowPreviewChoices(false);
    setError('');
    setIsSaving(true);
    try {
      const saved = await onSave({
        ...fields,
        genderDescription: fields.gender === 'SELF_DESCRIBED' ? fields.genderDescription : null,
        maritalStatusDetails: fields.maritalStatus === 'OTHER' ? fields.maritalStatusDetails : null,
      });
      setFields(fieldsFromProfile(saved));
      await loadPreview();
    } catch (saveError) {
      if (saveError instanceof ProfileApiError) setFieldErrors(saveError.fieldErrors);
      setError(saveError instanceof Error ? saveError.message : 'Could not save this draft. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  function openPreview() {
    if (hasUnsavedChanges) setShowPreviewChoices(true);
    else void loadPreview();
  }

  if (preview) {
    return <section className="rounded-2xl border border-outline bg-surface p-5 shadow-sm sm:p-8" aria-labelledby="member-preview-title">
      <ActionButton type="button" variant="outline" onClick={() => setPreview(null)}>← Return to editor</ActionButton>
      <div className="mt-6">
        <span className="text-label font-semibold uppercase tracking-[0.12em] text-champagne-strong">Member profile preview</span>
        <h2 id="member-preview-title" className="mt-2 font-serif text-page-title font-semibold text-ink">{preview.displayName || 'Your profile'}{preview.age ? `, ${preview.age}` : ''}</h2>
        <p className="mt-2 text-body text-muted">{[preview.city, preview.countryCode].filter(Boolean).join(', ') || 'Location not added'}</p>
        {preview.headline && <p className="mt-6 text-body leading-relaxed">{preview.headline}</p>}
        {preview.aboutMe && <p className="mt-4 whitespace-pre-wrap text-body leading-relaxed text-muted">{preview.aboutMe}</p>}
        <dl className="mt-6 grid gap-4 border-y border-outline py-5 sm:grid-cols-2">
          <div><dt className="text-caption text-muted">Gender</dt><dd className="mt-1 font-medium">{preview.gender?.replaceAll('_', ' ') || 'Not provided'}</dd></div>
          <div><dt className="text-caption text-muted">Marital status</dt><dd className="mt-1 font-medium">{preview.maritalStatus?.replaceAll('_', ' ') || 'Not provided'}</dd></div>
          <div><dt className="text-caption text-muted">Profession</dt><dd className="mt-1 font-medium">{preview.profession || 'Not provided'}</dd></div>
          <div><dt className="text-caption text-muted">Highest qualification</dt><dd className="mt-1 font-medium">{preview.highestQualification || 'Not provided'}</dd></div>
        </dl>
        <FeedbackMessage tone="info" className="mt-5">{preview.privateDraft ? 'This is a preview of your saved private draft. It is visible only to you and is not published.' : 'This preview shows the profile details available to signed-in members. Contact details and partner preferences stay private.'}</FeedbackMessage>
      </div>
    </section>;
  }

  if (isLoadingPreview) return <section className="rounded-2xl border border-outline bg-surface p-8 text-center" role="status">Loading your saved profile preview…</section>;

  async function confirmSubmission() {
    setError('');
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const submitted = await onSubmit(profile);
      setFields(fieldsFromProfile(submitted));
      setShowReview(false);
      setFeedback(isCorrectionDraft
        ? 'Your corrections were resubmitted for review. This revision is now read-only while the review is pending.'
        : 'Your profile was submitted for review. It is now read-only while the review is pending.');
    } catch (submitError) {
      if (submitError instanceof ProfileApiError) setFieldErrors(submitError.fieldErrors);
      setError(submitError instanceof Error ? submitError.message : 'Could not submit your profile. Please try again.');
      setShowReview(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function beginCorrections() {
    setError('');
    setFeedback('');
    setIsStartingCorrections(true);
    try {
      await onStartCorrections();
      setActiveSection('basic');
      setFeedback('A private correction draft is ready. Update the requested details, save, then review and resubmit.');
    } catch (correctionError) {
      setError(correctionError instanceof Error ? correctionError.message : 'Could not start a correction draft. Refresh and try again.');
    } finally {
      setIsStartingCorrections(false);
    }
  }

  return (
    <form className="rounded-2xl border border-outline bg-surface p-5 shadow-sm sm:p-7" onSubmit={submit}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-label font-semibold uppercase tracking-[0.12em] text-primary" role="status" aria-atomic="true">{isCorrectionDraft ? 'Correction draft' : profile.status === 'DRAFT' ? 'Private draft' : profile.status === 'PENDING_APPROVAL' ? 'Pending review' : profile.status === 'CHANGES_REQUESTED' ? 'Changes requested' : profile.status === 'APPROVED' ? 'Approved profile' : 'Rejected profile'} · Revision {profile.revision?.revisionNumber ?? 1}</span>
          <h2 className="mt-2 font-serif text-section-title font-semibold text-ink">Profile details</h2>
          <p className="mt-1 text-body text-muted">{isEditable ? 'Save what you know now. You can complete the optional details later.' : 'Review the saved details and current review status.'}</p>
        </div>
        <div className="min-w-28 rounded-xl bg-surface-soft px-4 py-3 text-center">
          <strong className="block text-2xl text-primary">{completion.completed}/{completion.required}</strong>
          <span className="text-caption text-muted">required details complete</span>
          <span className="sr-only" aria-live="polite">{completion.completed} of {completion.required} required details complete.</span>
        </div>
      </div>

      {!isEditable && profile.status !== 'CHANGES_REQUESTED' && <FeedbackMessage tone={profile.status === 'PENDING_APPROVAL' ? 'info' : profile.status === 'REJECTED' ? 'error' : 'success'} className="mb-4">{profile.status === 'PENDING_APPROVAL' ? `Submitted for review${profile.submittedAt ? ` on ${new Date(profile.submittedAt).toLocaleString()}` : ''}. This saved revision is read-only while it is pending.` : profile.status === 'APPROVED' ? 'Approved. Your permitted profile summary is visible to signed-in members.' : profile.status === 'REJECTED' ? `Not approved${profile.latestDecision?.reason ? `: ${profile.latestDecision.reason}` : '.'} Rejected profiles cannot be resubmitted in this pilot.` : 'This profile does not have an editable draft.'}</FeedbackMessage>}

      {profile.status === 'CHANGES_REQUESTED' && <section className="mb-5 rounded-xl border border-champagne bg-surface-soft p-4" aria-labelledby="profile-corrections-title">
        <h3 id="profile-corrections-title" className="font-semibold text-ink">Changes requested</h3>
        <p className="mt-1 text-secondary leading-relaxed text-muted" role="status" aria-atomic="true">{profile.latestDecision?.reason || 'The reviewer requested updates to your profile.'}</p>
        {genderGuidance}
        {profile.latestDecision?.decidedAt && <p className="mt-2 text-caption text-muted">Decision received {new Date(profile.latestDecision.decidedAt).toLocaleString()} · Revision {profile.revision?.revisionNumber ?? '—'}</p>}
        <p className="mt-3 text-secondary text-muted">Your submitted revision stays unchanged. Start a private copy to make corrections; it will go through review again.</p>
        <ActionButton className="mt-4" type="button" disabled={isStartingCorrections} busy={isStartingCorrections} onClick={() => void beginCorrections()}>{isStartingCorrections ? 'Preparing draft…' : 'Make corrections'}</ActionButton>
      </section>}

      {isCorrectionDraft && <FeedbackMessage tone="info" className="mb-5">Previous review feedback: {profile.latestDecision?.reason || 'The reviewer requested updates to your profile.'}{profile.latestDecision?.decidedAt ? ` · ${new Date(profile.latestDecision.decidedAt).toLocaleString()}` : ''}. This is a new private revision; your previously reviewed revision and decision remain unchanged.{genderGuidance}</FeedbackMessage>}

      <div className="grid gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav aria-label="Profile sections" className="grid grid-cols-2 gap-2 pb-2 sm:grid-cols-3 lg:flex lg:flex-col">
        {sections.map((section) => <button key={section.id} type="button" aria-current={activeSection === section.id ? 'step' : undefined} onClick={() => setActiveSection(section.id)} className={`min-w-0 rounded-xl border px-4 py-3 text-left text-secondary focus-visible:outline-3 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${activeSection === section.id ? 'border-primary bg-primary text-white' : 'border-outline bg-surface text-ink hover:bg-surface-soft'}`}>
          <span className="block font-semibold">{section.title}</span>
          {section.fields.length > 0 && <span className={`mt-1 block text-caption ${activeSection === section.id ? 'text-white/80' : 'text-muted'}`}>{section.fields.filter((label) => !requiredProfileFields(fields).find((item) => item.label === label)?.complete).length ? 'Required details to complete' : 'Required details complete'}</span>}
        </button>)}
      </nav>
      <section aria-labelledby={`section-${activeSection}-title`} className="min-w-0 rounded-xl border border-outline p-4 sm:p-6">
      <h3 id={`section-${activeSection}-title`} className="mb-2 font-serif text-section-title font-semibold text-ink">{sections.find((section) => section.id === activeSection)?.title}</h3>
      <p className="mb-5 text-secondary text-muted">{activeSection === 'preferences' ? 'These preferences are private and do not affect matching in this pilot.' : 'Optional details can be completed later unless marked required.'}</p>
      {activeSection === 'basic' && missingRequiredFields.length > 0 && <div className="mb-5 rounded-xl border border-outline bg-surface-soft p-4" aria-labelledby="required-details-title">
        <h4 id="required-details-title" className="font-semibold text-ink">Required details · {completion.completed} of {completion.required} complete</h4>
        <p className="mt-1 text-secondary text-muted">Complete the remaining details before Review &amp; submit is available.</p>
        <ul className="mt-2 list-inside list-disc text-secondary text-ink">
          {missingRequiredFields.map((field) => <li key={field.label}>{field.label}{field.label === 'Gender' && fields.gender === 'SELF_DESCRIBED' ? ' (include a description)' : ''}{field.label === 'Marital status' && fields.maritalStatus === 'OTHER' ? ' (include details)' : ''}</li>)}
        </ul>
      </div>}
      <fieldset disabled={!isEditable || isSaving} className="grid gap-4 sm:grid-cols-2">
      {activeSection === 'basic' && <>
        <ProfileField id={fieldId('display-name')} label="Display name" required error={fieldErrors.displayName}>{(a11y) => <input {...a11y} className={inputClass} autoComplete="name" maxLength={80} minLength={2} value={fields.displayName ?? ''} onChange={(event) => setField('displayName', event.target.value || null)} placeholder="Name shown on your profile" />}</ProfileField>
        <ProfileField id={fieldId('gender')} label="Gender" required help="Only Self-described requires additional gender details." error={fieldErrors.gender}>{(a11y) => <select {...a11y} className={inputClass} value={fields.gender ?? ''} onChange={(event) => setField('gender', (event.target.value || null) as ProfileDraftFields['gender'])}>
            <option value="">Select gender</option>{genderOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>}</ProfileField>
        {fields.gender === 'SELF_DESCRIBED' && <ProfileField id={fieldId('gender-description')} label="Gender description" required help="A short description is required when you select Self-described." error={fieldErrors.genderDescription}>{(a11y) => <input {...a11y} className={inputClass} maxLength={100} value={fields.genderDescription ?? ''} onChange={(event) => setField('genderDescription', event.target.value || null)} />}</ProfileField>}
        <ProfileField id={fieldId('date-of-birth')} label="Date of birth" required help="You must be at least 18. Your full birth date stays private." error={fieldErrors.dateOfBirth}>{(a11y) => <input {...a11y} className={inputClass} type="date" max={dateEighteenYearsAgo()} value={fields.dateOfBirth ?? ''} onChange={(event) => setField('dateOfBirth', event.target.value || null)} />}</ProfileField>
        <ProfileField id={fieldId('marital-status')} label="Marital status" required error={fieldErrors.maritalStatus}>{(a11y) => <select {...a11y} className={inputClass} value={fields.maritalStatus ?? ''} onChange={(event) => setField('maritalStatus', (event.target.value || null) as ProfileDraftFields['maritalStatus'])}>
            <option value="">Select status</option>{maritalOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>}</ProfileField>
        {fields.maritalStatus === 'OTHER' && <ProfileField id={fieldId('marital-status-details')} label="Marital status details" required help="Please briefly explain the status you selected." error={fieldErrors.maritalStatusDetails}>{(a11y) => <input {...a11y} className={inputClass} maxLength={100} value={fields.maritalStatusDetails ?? ''} onChange={(event) => setField('maritalStatusDetails', event.target.value || null)} />}</ProfileField>}
      </>}
      {activeSection === 'physical' && <ProfileField id={fieldId('height')} label="Height (cm) · optional" help="Enter a positive whole number in centimetres. No product-specific range is set." error={fieldErrors.heightCm}>{(a11y) => <input {...a11y} className={inputClass} type="number" min={1} step={1} value={fields.heightCm ?? ''} onChange={(event) => setField('heightCm', event.target.value ? Number(event.target.value) : null)} placeholder="Optional" />}</ProfileField>}
      {activeSection === 'location' && <>
        <ProfileField id={fieldId('country')} label="Country" required error={fieldErrors.countryCode}>{(a11y) => <select {...a11y} className={inputClass} value={fields.countryCode ?? ''} onChange={(event) => setField('countryCode', event.target.value || null)}>
            <option value="">Select country</option><option value="IN">India</option>
          </select>}</ProfileField>
        <ProfileField id={fieldId('state')} label="State / province · optional" error={fieldErrors.state}>{(a11y) => <input {...a11y} className={inputClass} maxLength={100} value={fields.state ?? ''} onChange={(event) => setField('state', event.target.value || null)} placeholder="e.g. Karnataka" />}</ProfileField>
        <ProfileField id={fieldId('city')} label="City" required error={fieldErrors.city}>{(a11y) => <input {...a11y} className={inputClass} autoComplete="address-level2" maxLength={100} value={fields.city ?? ''} onChange={(event) => setField('city', event.target.value || null)} placeholder="e.g. Bengaluru" />}</ProfileField>
      </>}
      {activeSection === 'education-career' && <>
        <ProfileField id={fieldId('qualification')} label="Highest qualification · optional" error={fieldErrors.highestQualification}>{(a11y) => <input {...a11y} className={inputClass} maxLength={150} value={fields.highestQualification ?? ''} onChange={(event) => setField('highestQualification', event.target.value || null)} placeholder="e.g. M.Tech" />}</ProfileField>
        <ProfileField id={fieldId('profession')} label="Profession · optional" error={fieldErrors.profession}>{(a11y) => <input {...a11y} className={inputClass} maxLength={120} value={fields.profession ?? ''} onChange={(event) => setField('profession', event.target.value || null)} placeholder="e.g. Software engineer" />}</ProfileField>
      </>}
      {activeSection === 'about' && <>
        <ProfileField id={fieldId('headline')} label="Profile headline · optional" wide>{(a11y) => <input {...a11y} className={inputClass} maxLength={120} value={fields.headline ?? ''} onChange={(event) => setField('headline', event.target.value || null)} placeholder="A short introduction (optional)" />}</ProfileField>
        <ProfileField id={fieldId('about-me')} label="About me · optional" wide>{(a11y) => <textarea {...a11y} className={`${inputClass} min-h-28 resize-y`} maxLength={1000} value={fields.aboutMe ?? ''} onChange={(event) => setField('aboutMe', event.target.value || null)} placeholder="Tell people a little about yourself (optional)" />}</ProfileField>
      </>}
      {activeSection === 'preferences' && <>
        <ProfileField id={fieldId('preferred-height-min')} label="Preferred minimum height (cm) · optional" help="Private preference. It does not change match results in this pilot." error={fieldErrors.preferredHeightMinCm}>{(a11y) => <input {...a11y} className={inputClass} type="number" min={1} step={1} value={fields.preferredHeightMinCm ?? ''} onChange={(event) => setField('preferredHeightMinCm', event.target.value ? Number(event.target.value) : null)} placeholder="Optional" />}</ProfileField>
        <ProfileField id={fieldId('preferred-height-max')} label="Preferred maximum height (cm) · optional" help="Must be at least the preferred minimum when both are entered. This preference stays private and does not change matching in this pilot." error={fieldErrors.preferredHeightMaxCm}>{(a11y) => <input {...a11y} className={inputClass} type="number" min={1} step={1} value={fields.preferredHeightMaxCm ?? ''} onChange={(event) => setField('preferredHeightMaxCm', event.target.value ? Number(event.target.value) : null)} placeholder="Optional" />}</ProfileField>
      </>}
      </fieldset>
      </section>
      </div>

      {error && <FeedbackMessage tone="error" className="mt-4">{error}</FeedbackMessage>}
      {feedback && <FeedbackMessage tone="success" className="mt-4">{feedback}</FeedbackMessage>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-5">
        <p className="max-w-xl text-secondary leading-relaxed text-muted">{isEditable ? 'Your draft is private. Saving it does not submit it for approval or make it visible to other members.' : profile.status === 'CHANGES_REQUESTED' ? 'The reviewed revision is unchanged. Start a private correction draft to make updates.' : 'This submitted revision cannot be edited while it is under review.'}</p>
        <div className="flex flex-wrap gap-3">
          <ActionButton ref={previewTriggerRef} className="px-5 py-3" type="button" variant="outline" onClick={openPreview} disabled={isSaving || isSubmitting}>Preview as a member</ActionButton>
          {isEditable && <>
          <ActionButton className="px-5 py-3 disabled:cursor-not-allowed disabled:opacity-50" type="submit" disabled={!isEditable || isSubmitting} busy={isSaving}>
            {isSaving ? 'Saving…' : 'Save draft'}
          </ActionButton>
          <ActionButton ref={reviewTriggerRef} className="px-5 py-3 disabled:cursor-not-allowed disabled:opacity-50" type="button" variant="outline" aria-describedby="profile-submit-help" disabled={!canSubmit || hasUnsavedChanges || isSaving || isSubmitting} onClick={() => setShowReview(true)}>
            {isCorrectionDraft ? 'Review corrections' : 'Review & submit'}
          </ActionButton>
          </>}
        </div>
      </div>

      {previewError && <div className="mt-4"><FeedbackMessage tone="error">{previewError}</FeedbackMessage><ActionButton className="mt-3" type="button" variant="outline" onClick={() => void loadPreview()}>Retry preview</ActionButton></div>}
      {showPreviewChoices && <div className="fixed inset-0 z-40 grid place-items-center bg-ink/50 p-4">
        <section className="w-full max-w-lg rounded-2xl border border-outline bg-surface p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="preview-unsaved-title" onKeyDown={(event) => {
          if (event.key !== 'Tab') return;
          const focusable = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])');
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (!first || !last) return;
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }}>
          <h3 id="preview-unsaved-title" className="font-serif text-section-title font-semibold">You have unsaved changes</h3>
          <p className="mt-3 text-body leading-relaxed text-muted">The member preview shows saved information only. Save your changes first, discard them, or return to editing.</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <ActionButton ref={previewChoiceCancelRef} type="button" variant="outline" disabled={isSaving} onClick={() => setShowPreviewChoices(false)}>Cancel</ActionButton>
            <ActionButton type="button" variant="outline" disabled={isSaving} onClick={() => { setFields(savedFields); setShowPreviewChoices(false); void loadPreview(); }}>Discard changes and preview</ActionButton>
            <ActionButton type="button" disabled={isSaving} onClick={() => void previewAfterSaving()} busy={isSaving}>Save and preview</ActionButton>
          </div>
        </section>
      </div>}

      {isEditable && <p id="profile-submit-help" className="mt-3 text-caption text-muted" role="status">{hasUnsavedChanges ? 'Save your latest changes before reviewing and submitting this profile.' : !canSubmit ? 'Complete all required fields before you can review and submit this profile.' : isCorrectionDraft ? 'Review your saved corrections before resubmitting this profile for approval.' : 'Review the saved profile before you submit it for approval.'}</p>}

      {showReview && <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSubmitting) setShowReview(false); }}>
        <section
          className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-outline bg-surface p-6 shadow-xl sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-review-title"
          aria-describedby="profile-review-description"
          onKeyDown={(event) => {
            if (event.key !== 'Tab') return;
            const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
              'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
            );
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (!first || !last) return;
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }}
        >
          <span className="text-label font-semibold uppercase tracking-[0.12em] text-champagne-strong">{isCorrectionDraft ? 'Review corrections' : 'Review submission'}</span>
          <h2 id="profile-review-title" className="mt-2 font-serif text-section-title font-semibold text-ink">{isCorrectionDraft ? 'Check your corrections before resubmitting' : 'Check your profile before submitting'}</h2>
          <p id="profile-review-description" className="mt-2 text-body leading-relaxed text-muted">This saved revision will be sent to the Wivah team for review. While review is pending, you cannot edit or withdraw it. Submission does not make the profile public.</p>
          {isCorrectionDraft && <FeedbackMessage tone="info" className="mt-4">Previous review feedback: {profile.latestDecision?.reason || 'The reviewer requested updates to your profile.'}{genderGuidance}</FeedbackMessage>}
          <dl className="mt-6 grid gap-4 border-y border-outline py-5 sm:grid-cols-2">
            <div><dt className="text-caption text-muted">Display name</dt><dd className="mt-1 font-medium">{savedFields.displayName}</dd></div>
            <div><dt className="text-caption text-muted">Gender</dt><dd className="mt-1 font-medium">{savedFields.gender === 'SELF_DESCRIBED' ? savedFields.genderDescription : savedFields.gender?.replaceAll('_', ' ')}</dd></div>
            <div><dt className="text-caption text-muted">Date of birth</dt><dd className="mt-1 font-medium">{savedFields.dateOfBirth} <span className="text-caption text-muted">(private)</span></dd></div>
            <div><dt className="text-caption text-muted">Marital status</dt><dd className="mt-1 font-medium">{savedFields.maritalStatus?.replaceAll('_', ' ')}</dd></div>
            <div><dt className="text-caption text-muted">Location</dt><dd className="mt-1 font-medium">{[savedFields.city, savedFields.state, savedFields.countryCode].filter(Boolean).join(', ')}</dd></div>
            <div><dt className="text-caption text-muted">Profession</dt><dd className="mt-1 font-medium">{savedFields.profession || 'Not provided'}</dd></div>
            <div><dt className="text-caption text-muted">Highest qualification</dt><dd className="mt-1 font-medium">{savedFields.highestQualification || 'Not provided'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-caption text-muted">About me</dt><dd className="mt-1 whitespace-pre-wrap font-medium">{savedFields.aboutMe || 'Not provided'}</dd></div>
          </dl>
          <p className="mt-4 rounded-xl border border-outline bg-surface-soft p-4 text-secondary leading-relaxed text-muted">Your date of birth remains private. Approval and public visibility are separate steps; this action only submits the profile for review.</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <ActionButton ref={cancelReviewRef} type="button" variant="outline" disabled={isSubmitting} onClick={() => setShowReview(false)}>Back to edit</ActionButton>
            <ActionButton type="button" disabled={isSubmitting} busy={isSubmitting} onClick={confirmSubmission}>{isSubmitting ? 'Submitting…' : isCorrectionDraft ? 'Resubmit for review' : 'Confirm submission'}</ActionButton>
          </div>
        </section>
      </div>}
    </form>
  );
}
