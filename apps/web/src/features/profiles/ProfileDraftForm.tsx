import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { MemberProfileDraft, ProfileDraftFields } from './profile.types';
import { dateEighteenYearsAgo, genderOptions } from './profile-fields';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { FormField, type FormControlA11yProps } from '../../components/ui/FormField';
import { ProfileApiError } from './profile.api';
import { profileCompletion } from './profile-completion';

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

export function ProfileDraftForm({
  profile,
  onSave,
  onSubmit,
}: {
  profile: MemberProfileDraft;
  onSave: (fields: ProfileDraftFields) => Promise<MemberProfileDraft>;
  onSubmit: (profile: MemberProfileDraft) => Promise<MemberProfileDraft>;
}) {
  const [fields, setFields] = useState<ProfileDraftFields>(() => fieldsFromProfile(profile));
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProfileDraftFields, string>>>({});
  const cancelReviewRef = useRef<HTMLButtonElement>(null);
  const reviewTriggerRef = useRef<HTMLButtonElement>(null);
  const reviewWasOpenRef = useRef(false);
  const isEditable = profile.status === 'DRAFT' && profile.revision?.status === 'DRAFT';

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

  const inputClass = 'ui-field-control focus-visible:outline-3 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 disabled:bg-[var(--color-surface-soft)]';
  const completion = profileCompletion(fields);
  const savedFields = fieldsFromProfile(profile);
  const hasUnsavedChanges = JSON.stringify(fields) !== JSON.stringify(savedFields);
  const canSubmit = isEditable && completion.completed === completion.required;
  const fieldId = (field: string) => `profile-${profile.id}-${field}`;

  async function confirmSubmission() {
    setError('');
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const submitted = await onSubmit(profile);
      setFields(fieldsFromProfile(submitted));
      setShowReview(false);
      setFeedback('Your profile was submitted for review. It is now read-only while the review is pending.');
    } catch (submitError) {
      if (submitError instanceof ProfileApiError) setFieldErrors(submitError.fieldErrors);
      setError(submitError instanceof Error ? submitError.message : 'Could not submit your profile. Please try again.');
      setShowReview(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="rounded-2xl border border-outline bg-surface p-5 shadow-sm sm:p-7" onSubmit={submit}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-label font-semibold uppercase tracking-[0.12em] text-primary">Private draft · Revision {profile.revision?.revisionNumber ?? 1}</span>
          <h2 className="mt-2 font-serif text-section-title font-semibold text-ink">Profile details</h2>
          <p className="mt-1 text-body text-muted">Save what you know now. You can complete the optional details later.</p>
        </div>
        <div className="min-w-28 rounded-xl bg-surface-soft px-4 py-3 text-center">
          <strong className="block text-2xl text-primary">{completion.percent}%</strong>
          <span className="text-caption text-muted">required fields</span>
        </div>
      </div>

      {!isEditable && <FeedbackMessage tone={profile.status === 'PENDING_APPROVAL' ? 'info' : profile.status === 'CHANGES_REQUESTED' || profile.status === 'REJECTED' ? 'error' : 'success'} className="mb-4">{profile.status === 'PENDING_APPROVAL' ? `Submitted for review${profile.submittedAt ? ` on ${new Date(profile.submittedAt).toLocaleString()}` : ''}. This saved revision is read-only while it is pending.` : profile.status === 'APPROVED' ? 'Approved. Your permitted profile summary is visible to signed-in members.' : profile.status === 'CHANGES_REQUESTED' ? `Changes requested${profile.latestDecision?.reason ? `: ${profile.latestDecision.reason}` : '.'} The submitted revision is read-only; resubmission is not available in this pilot.` : profile.status === 'REJECTED' ? `Not approved${profile.latestDecision?.reason ? `: ${profile.latestDecision.reason}` : '.'} The submitted revision is read-only; resubmission is not available in this pilot.` : 'This profile does not have an editable draft.'}</FeedbackMessage>}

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
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-5">
        <p className="max-w-xl text-secondary leading-relaxed text-muted">{isEditable ? 'Your draft is private. Saving it does not submit it for approval or make it visible to other members.' : 'This submitted revision cannot be edited while it is under review.'}</p>
        {isEditable && <div className="flex flex-wrap gap-3">
          <ActionButton className="px-5 py-3 disabled:cursor-not-allowed disabled:opacity-50" type="submit" disabled={!isEditable || isSubmitting} busy={isSaving}>
            {isSaving ? 'Saving…' : 'Save draft'}
          </ActionButton>
          <ActionButton ref={reviewTriggerRef} className="px-5 py-3 disabled:cursor-not-allowed disabled:opacity-50" type="button" variant="outline" aria-describedby="profile-submit-help" disabled={!canSubmit || hasUnsavedChanges || isSaving || isSubmitting} onClick={() => setShowReview(true)}>
            Review &amp; submit
          </ActionButton>
        </div>}
      </div>

      {isEditable && <p id="profile-submit-help" className="mt-3 text-caption text-muted" role="status">{hasUnsavedChanges ? 'Save your latest changes before reviewing and submitting this profile.' : !canSubmit ? 'Complete all required fields before you can review and submit this profile.' : 'Review the saved profile before you submit it for approval.'}</p>}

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
          <span className="text-label font-semibold uppercase tracking-[0.12em] text-champagne-strong">Review submission</span>
          <h2 id="profile-review-title" className="mt-2 font-serif text-section-title font-semibold text-ink">Check your profile before submitting</h2>
          <p id="profile-review-description" className="mt-2 text-body leading-relaxed text-muted">This saved revision will be sent to the Wivah team for review. While review is pending, you cannot edit or withdraw it. Submission does not make the profile public.</p>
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
            <ActionButton type="button" disabled={isSubmitting} busy={isSubmitting} onClick={confirmSubmission}>{isSubmitting ? 'Submitting…' : 'Confirm submission'}</ActionButton>
          </div>
        </section>
      </div>}
    </form>
  );
}
