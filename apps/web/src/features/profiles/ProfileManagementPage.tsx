import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { createProfileDraft, getMyProfiles, ProfileApiError, saveProfileDraft } from './profile.api';
import { ProfileDraftForm } from './ProfileDraftForm';
import type { MemberProfileDraft } from './profile.types';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';

export function ProfileManagementPage() {
  const [profiles, setProfiles] = useState<MemberProfileDraft[]>([]);
  const [passwordPilot, setPasswordPilot] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getMyProfiles(controller.signal)
      .then(({ data, meta }) => {
        setPasswordPilot(meta.passwordPilot === true);
        setProfiles(data);
        setSelectedProfileId(meta.primaryProfileId ?? data[0]?.id ?? null);
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        if (loadError instanceof ProfileApiError && loadError.status === 401) setAuthRequired(true);
        else setError(loadError instanceof Error ? loadError.message : 'Could not load your profiles.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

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
    return saved;
  }

  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) ?? null;

  return (
    <div className="min-h-screen bg-[#faf7f2] text-[#332f30]">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-[#e6ddd3] bg-[#fffdfa] px-4 sm:px-8">
        <Link className="flex items-center gap-3" to="/" aria-label="Wivah home">
          <span className="grid size-10 place-items-center rounded-full border border-[#eadcc8] bg-[#f9f3e8] text-[#70283f]"><Icon name="heart" size={18} /></span>
          <span className="grid"><strong className="font-serif text-xl text-[#70283f]">Wivah</strong><small className="text-xs text-[#625d5e]">Curated Matrimony</small></span>
        </Link>
        <Link className="inline-flex min-h-11 items-center text-sm font-medium text-[#70283f] hover:underline" to="/dashboard">Back to dashboard</Link>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="mb-7">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#806844]">Member profile</span>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#332f30] sm:text-4xl">Your profiles</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#625d5e]">Edit your private profile draft and save your progress. A saved draft is visible only to you.</p>
        </div>

        {authRequired ? (
          <section className="max-w-xl rounded-2xl border border-[#e6ddd3] bg-white p-6 shadow-sm" aria-labelledby="profile-sign-in-title">
            <span className="grid size-11 place-items-center rounded-full bg-[#f9f3e8] text-[#70283f]"><Icon name="user" /></span>
            <h2 id="profile-sign-in-title" className="mt-4 font-serif text-2xl font-semibold">Sign in to manage profiles</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#625d5e]">Sign in to access the private drafts saved to your account.</p>
            <Link className="mt-5 inline-flex rounded-lg bg-[#70283f] px-5 py-3 text-sm font-medium text-white hover:bg-[#4d1d30]" to="/login">Go to login</Link>
          </section>
        ) : isLoading ? (
          <div className="rounded-xl border border-[#e6ddd3] bg-white p-6 text-sm text-[#625d5e]" role="status">Loading your profiles…</div>
        ) : (
          <>
            {error && <div className="mb-5"><FeedbackMessage tone="error">{error}</FeedbackMessage></div>}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[#625d5e]">{profiles.length === 0 ? 'No profiles yet' : `${profiles.length} ${profiles.length === 1 ? 'profile' : 'profiles'}`}</p>
              {!passwordPilot && profiles.length > 0 && <ActionButton className="gap-2 px-4 disabled:cursor-wait disabled:opacity-60" type="button" onClick={createDraft} disabled={isCreating} busy={isCreating}>
                <Icon name="user" size={16} />{isCreating ? 'Creating…' : 'Create profile draft'}
              </ActionButton>}
            </div>

            {profiles.length === 0 ? (
              <section className="grid min-h-64 justify-items-center content-center rounded-2xl border border-dashed border-[#d9cbbb] bg-[#fffdfa] p-8 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-[#f9f3e8] text-[#70283f]"><Icon name="user" /></span>
                <h2 className="mt-4 font-serif text-xl font-semibold">{passwordPilot ? 'No private draft available' : 'Start your profile'}</h2>
                {!passwordPilot && <>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-[#625d5e]">Add the required basics first. You can save an incomplete draft and return to it later.</p>
                  <ActionButton className="mt-5 px-5 disabled:cursor-wait disabled:opacity-60" type="button" onClick={createDraft} disabled={isCreating} busy={isCreating}>{isCreating ? 'Creating…' : 'Create your first draft'}</ActionButton>
                </>}
              </section>
            ) : (
              <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
                <nav className="grid gap-2" aria-label="Your profile drafts">
                  {profiles.map((profile, index) => (
                    <button
                      key={profile.id}
                      className={`rounded-xl border p-4 text-left transition ${selectedProfileId === profile.id ? 'border-[#70283f] bg-[#fffdfa] shadow-sm' : 'border-[#e6ddd3] bg-white hover:border-[#c5a46d]'}`}
                      type="button"
                      aria-current={selectedProfileId === profile.id ? 'page' : undefined}
                      onClick={() => setSelectedProfileId(profile.id)}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <strong className="min-w-0 break-words text-base">{profile.revision?.displayName || `Profile ${index + 1}`}</strong>
                        <span className="rounded-full bg-[#f9f3e8] px-2 py-1 text-xs text-[#625d5e]">{profile.completion.percent}%</span>
                      </span>
                      <span className="mt-2 block text-xs text-[#625d5e]">{profile.status === 'DRAFT' ? 'Private draft' : profile.status.replaceAll('_', ' ').toLowerCase()}</span>
                    </button>
                  ))}
                </nav>
                {selectedProfile && <ProfileDraftForm key={selectedProfile.id} profile={selectedProfile} onSave={(fields) => saveDraft(selectedProfile.id, fields)} />}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
