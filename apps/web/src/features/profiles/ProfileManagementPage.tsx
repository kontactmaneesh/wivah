import { markNotificationRead, resolveNotificationTarget } from '../notifications/notifications.api';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { createProfileDraft, getMyProfiles, ProfileApiError, saveProfileDraft, startProfileCorrections, submitProfileDraft } from './profile.api';
import { ProfileDraftForm } from './ProfileDraftForm';
import type { MemberProfileDraft } from './profile.types';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { useMemberContext } from '../dashboard/MemberLayout';
import { ProfilePhotos } from './ProfilePhotos';

export function ProfileManagementPage() {
  const location = useLocation();
  const notice = new URLSearchParams(location.search).get('notice');
  const [target, setTarget] = useState<Awaited<ReturnType<typeof resolveNotificationTarget>>['data']>();
  const [readFailed, setReadFailed] = useState(false);
  const { updateProfile } = useMemberContext();
  const [profiles, setProfiles] = useState<MemberProfileDraft[]>([]);
  const [passwordPilot, setPasswordPilot] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setSelectedProfileId(null);
    setTarget(undefined);
    setReadFailed(false);
    setError('');
    Promise.all([getMyProfiles(controller.signal), notice !== null ? resolveNotificationTarget(notice) : null])
      .then(([{ data, meta }, destination]) => {
        if (controller.signal.aborted) return;
        const profileTarget = destination?.data.kind === 'profile' ? destination.data : undefined;
        if (destination && (!profileTarget || !data.some(row => row.id === profileTarget.profileId))) throw new Error();
        setTarget(profileTarget);
        setPasswordPilot(meta.passwordPilot === true);
        setProfiles(data);
        setSelectedProfileId(profileTarget?.profileId ?? meta.primaryProfileId ?? data[0]?.id ?? null);
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        if (loadError instanceof ProfileApiError && loadError.status === 401) setAuthRequired(true);
        else setError(notice !== null ? 'This update is unavailable.' : loadError instanceof Error ? loadError.message : 'Could not load your profiles.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [notice]);

  async function confirmRead(id: string) {
    try {
      await markNotificationRead(id);
      setReadFailed(false);
      window.dispatchEvent(new Event('wivah:notifications-updated'));
    } catch {
      setReadFailed(true);
    }
  }

  useEffect(() => {
    if (isLoading || !notice || !target || target.kind !== 'profile' || selectedProfileId !== target.profileId) return;
    const element = document.getElementById('profile-review-' + target.section);
    if (!element) return;
    element.focus();
    void confirmRead(notice);
  }, [isLoading, notice, target, selectedProfileId]);

  async function createDraft() {
    setError('');
    setIsCreating(true);
    try {
      const created = await createProfileDraft();
      setProfiles((current) => [created, ...current]);
      setSelectedProfileId(created.id);
    } catch (createError) {
      if (createError instanceof ProfileApiError && createError.status === 401) setAuthRequired(true);
      else setError(createError instanceof Error ? createError.message : 'Could not create a profile draft.');
    } finally {
      setIsCreating(false);
    }
  }

  async function saveDraft(profileId: string, fields: Parameters<typeof saveProfileDraft>[1]) {
    const saved = await saveProfileDraft(profileId, fields);
    setProfiles((current) => current.map((profile) => profile.id === profileId ? saved : profile));
    updateProfile(saved);
    return saved;
  }

  async function submitForReview(profile: MemberProfileDraft) {
    const submitted = await submitProfileDraft(profile);
    setProfiles((current) => current.map((item) => item.id === profile.id ? submitted : item));
    updateProfile(submitted);
    window.dispatchEvent(new Event('wivah:notifications-updated'));
    return submitted;
  }

  async function makeCorrections(profileId: string) {
    setError('');
    const correction = await startProfileCorrections(profileId);
    setProfiles((current) => current.map((profile) => profile.id === profileId ? correction : profile));
    updateProfile(correction);
  }

  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) ?? null;

  if (notice !== null && !isLoading && !target) return <section>
    <p role="alert">This update is unavailable.</p>
    <Link to="/member/notifications">Back to notifications</Link>
  </section>;

  return (
    <section className="member-profile-content">
        {notice && <Link className="text-link" to="/member/notifications">← Back to notifications</Link>}
        {target?.kind === 'profile' && target.superseded && <p role="status">This is an earlier update. Your current profile status appears below.</p>}
        {readFailed && notice && <p role="alert">Could not mark as read. <button onClick={() => void confirmRead(notice)}>Retry</button></p>}
        <div className="mb-7">
          <span className="text-label font-semibold uppercase tracking-[0.12em] text-primary">Member profile</span>
          <h1 className="mt-2 font-serif text-page-title font-semibold text-ink">Your profiles</h1>
          <p className="mt-2 max-w-2xl text-body leading-relaxed text-muted">Edit your private profile draft and save your progress. A saved draft is visible only to you.</p>
        </div>

        {authRequired ? (
          <section className="max-w-xl rounded-2xl border border-outline bg-surface p-6 shadow-sm" aria-labelledby="profile-sign-in-title">
            <span className="grid size-11 place-items-center rounded-full bg-surface-soft text-primary"><Icon name="user" /></span>
            <h2 id="profile-sign-in-title" className="mt-4 font-serif text-section-title font-semibold">Sign in to manage profiles</h2>
            <p className="mt-2 text-body leading-relaxed text-muted">Sign in to access the private drafts saved to your account.</p>
            <Link className="button button-primary mt-5" to="/login">Go to login</Link>
          </section>
        ) : isLoading ? (
          <div className="rounded-xl border border-outline bg-surface p-6 text-body text-muted" role="status">Loading your profiles…</div>
        ) : (
          <>
            {error && <div className="mb-5"><FeedbackMessage tone="error">{error}</FeedbackMessage><ActionButton className="mt-3" variant="outline" type="button" onClick={() => window.location.reload()}>Try again</ActionButton></div>}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-body text-muted">{profiles.length === 0 ? 'No profiles yet' : `${profiles.length} ${profiles.length === 1 ? 'profile' : 'profiles'}`}</p>
              {!passwordPilot && profiles.length > 0 && <ActionButton className="gap-2 px-4 disabled:cursor-wait disabled:opacity-60" type="button" onClick={createDraft} disabled={isCreating} busy={isCreating}>
                <Icon name="user" size={16} />{isCreating ? 'Creating…' : 'Create profile draft'}
              </ActionButton>}
            </div>

            {profiles.length === 0 ? (
              <section className="grid min-h-64 justify-items-center content-center rounded-2xl border border-dashed border-outline bg-surface p-8 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-surface-soft text-primary"><Icon name="user" /></span>
                <h2 className="mt-4 font-serif text-section-title font-semibold">{passwordPilot ? 'No private draft available' : 'Start your profile'}</h2>
                {!passwordPilot && <>
                  <p className="mt-2 max-w-md text-body leading-relaxed text-muted">Add the required basics first. You can save an incomplete draft and return to it later.</p>
                  <ActionButton className="mt-5 px-5 disabled:cursor-wait disabled:opacity-60" type="button" onClick={createDraft} disabled={isCreating} busy={isCreating}>{isCreating ? 'Creating…' : 'Create your first draft'}</ActionButton>
                </>}
              </section>
            ) : (
              <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
                <nav className="grid gap-2" aria-label="Your profile drafts">
                  {profiles.map((profile, index) => (
                    <button
                      key={profile.id}
                      className={`rounded-xl border p-4 text-left transition ${selectedProfileId === profile.id ? 'border-primary bg-surface shadow-sm' : 'border-outline bg-surface hover:border-champagne'}`}
                      type="button"
                      aria-current={selectedProfileId === profile.id ? 'page' : undefined}
                      onClick={() => setSelectedProfileId(profile.id)}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <strong className="min-w-0 break-words text-base">{profile.revision?.displayName || `Profile ${index + 1}`}</strong>
                        <span className="rounded-full bg-surface-soft px-2 py-1 text-caption text-muted">{profile.completion.percent}%</span>
                      </span>
                      <span className="mt-2 block text-caption text-muted">{profile.status === 'DRAFT' ? 'Private draft' : profile.status.replaceAll('_', ' ').toLowerCase()}</span>
                    </button>
                  ))}
                </nav>
                {selectedProfile && <div><div id="profile-notification-target" tabIndex={-1} aria-label="Profile review update"><ProfileDraftForm key={selectedProfile.id} profile={selectedProfile} onSave={(fields) => saveDraft(selectedProfile.id, fields)} onSubmit={submitForReview} onStartCorrections={() => makeCorrections(selectedProfile.id)} /></div><ProfilePhotos profileId={selectedProfile.id} /></div>}
              </div>
            )}
          </>
        )}
    </section>
  );
}
