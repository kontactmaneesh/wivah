import { Link, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMemberContext } from './MemberLayout';
import { profileCompletion, requiredProfileFields } from '../profiles/profile-completion';
import type { ProfileDraftFields } from '../profiles/profile.types';
import { usePublicProfileSearch } from '../landing/hooks/usePublicProfileSearch';
import { INITIAL_GUEST_FILTERS } from '../landing/landing.constants';
import { PublicProfileCard } from '../landing/components/PublicProfileCard';
import { searchMemberProfiles } from '../landing/api/publicProfilesApi';
import { AuthApiError, checkMemberSession } from '../auth/auth.api';
import { ActionButton } from '../../components/ui/ActionButton';
import { useShortlist } from '../shortlists/ShortlistContext';
import { PartnerPreferencesEditor } from '../profiles/PartnerPreferencesEditor';
import { getPartnerPreferences } from '../profiles/partner-preferences.api';
import { getRecommendations, RecommendationsApiError, type RecommendationEntry } from '../recommendations/recommendations.api';

const emptyFields: ProfileDraftFields = { displayName: null, gender: null, genderDescription: null, dateOfBirth: null, heightCm: null, preferredHeightMinCm: null, preferredHeightMaxCm: null, maritalStatus: null, maritalStatusDetails: null, headline: null, aboutMe: null, countryCode: null, state: null, city: null, highestQualification: null, profession: null };

export function MemberDashboardPage() {
  const { profile } = useMemberContext();
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [hasPreferences, setHasPreferences] = useState(false);
  const [lookingFor, setLookingFor] = useState<'BRIDE' | 'GROOM' | null>(null);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [recommendations, setRecommendations] = useState<RecommendationEntry[]>([]);
  const [recommendationCount, setRecommendationCount] = useState(0);
  const [recommendationLoading, setRecommendationLoading] = useState(false);
  const [recommendationError, setRecommendationError] = useState(false);
  const [recommendationAttempt, setRecommendationAttempt] = useState(0);
  const preferencesDialog = useRef<HTMLDialogElement>(null);
  const preferencesTrigger = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const revision = profile?.revision;
  const fields = useMemo<ProfileDraftFields>(() => revision ? { ...emptyFields, ...revision } : emptyFields, [revision]);
  const completion = profile?.revision ? profileCompletion(fields) : null;
  const missing = completion ? requiredProfileFields(fields).filter((field) => !field.complete).map((field) => field.label) : [];
  const suggestions = [!fields.highestQualification?.trim() && 'Add your education', !fields.profession?.trim() && 'Add your profession', !fields.aboutMe?.trim() && 'Write an About Me'].filter((item): item is string => Boolean(item));
  const checkSession = useCallback(async (signal: AbortSignal) => {
    try { await checkMemberSession(signal); }
    catch (sessionError) {
      if (sessionError instanceof AuthApiError && [401, 403].includes(sessionError.status ?? -1)) navigate('/login', { replace: true });
      throw sessionError;
    }
  }, [navigate]);
  const previewFilters = useMemo(() => ({ ...INITIAL_GUEST_FILTERS, category: lookingFor ?? INITIAL_GUEST_FILTERS.category }), [lookingFor]);
  const { profiles, meta, isLoading, error, retry } = usePublicProfileSearch(previewFilters, 1, checkSession, searchMemberProfiles, preferencesLoaded && Boolean(lookingFor));
  const shortlist = useShortlist();
  const previewIds = useMemo(() => [...profiles.slice(0, 3).map((candidate) => candidate.id), ...recommendations.map(({ profile: candidate }) => candidate.id)].join(','), [profiles, recommendations]);
  useEffect(() => { const controller = new AbortController(); void shortlist.load(previewIds ? previewIds.split(',') : [], controller.signal); return () => controller.abort(); }, [previewIds, shortlist.load]);

  const nonEditable = Boolean(profile && (profile.status !== 'DRAFT' || !revision || revision.status !== 'DRAFT'));
  const action = !profile ? { label: 'My Profile', to: '/member/profiles' }
    : profile.status === 'PENDING_APPROVAL' ? { label: 'View submission', to: '/member/profiles' }
      : nonEditable ? { label: 'View My Profile', to: '/member/profiles' }
      : completion && completion.completed === completion.required ? { label: 'Explore Profiles', to: '/member/discover' }
        : { label: 'Continue My Profile', to: '/member/profiles' };
  const displayName = revision?.displayName?.trim().split(/\s+/)[0];
  const returnTo = '/dashboard';
  const isPublished = profile?.status === 'APPROVED' && profile.revision?.status === 'APPROVED';
  const recommendationsEnabled = Boolean(profile && hasPreferences && lookingFor && isPublished);

  useEffect(() => {
    if (!profile) { setHasPreferences(false); setLookingFor(null); setPreferencesLoaded(true); return; }
    setPreferencesLoaded(false);
    const controller = new AbortController();
    getPartnerPreferences(profile.id, controller.signal).then((settings) => {
      const active = Object.keys(settings.values).some((key) => settings.modes[key] && settings.values[key] !== undefined && settings.values[key] !== null);
      if (!controller.signal.aborted) { setHasPreferences(active); setLookingFor(settings.lookingFor); setPreferencesLoaded(true); }
    }).catch(() => { if (!controller.signal.aborted) setHasPreferences(false); setLookingFor(null); setPreferencesLoaded(true); });
    return () => controller.abort();
  }, [profile?.id, recommendationAttempt]);

  useEffect(() => {
    if (!recommendationsEnabled) { setRecommendations([]); return; }
    const controller = new AbortController();
    setRecommendationLoading(true); setRecommendationError(false);
    getRecommendations(1, 3, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setRecommendations(result.data); setRecommendationCount(result.meta.totalItems);
    }).catch((requestError) => {
      if (controller.signal.aborted) return;
      if (requestError instanceof RecommendationsApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setRecommendationError(true);
    }).finally(() => { if (!controller.signal.aborted) setRecommendationLoading(false); });
    return () => controller.abort();
  }, [recommendationsEnabled, recommendationAttempt, navigate]);

  useEffect(() => {
    const dialog = preferencesDialog.current;
    if (!dialog) return;
    if (preferencesOpen && !dialog.open) dialog.showModal();
    else if (!preferencesOpen && dialog.open) dialog.close();
  }, [preferencesOpen]);

  return <div className="member-dashboard-content">
    <section className="member-welcome welcome-banner" aria-labelledby="member-welcome-title"><div className="welcome-copy"><span className="eyebrow">Your Wivaah dashboard</span><h1 id="member-welcome-title">{displayName ? `Welcome back, ${displayName}!` : 'Welcome to Wivaah'}</h1><p>Your profile, progress and a thoughtful place to begin exploring.</p></div><div className="welcome-art" aria-hidden="true"><div className="art-orbit art-orbit-one"/><div className="art-orbit art-orbit-two"/><div className="art-flower">✿</div><div className="art-vase"/><div className="art-spark art-spark-one">✦</div><div className="art-spark art-spark-two">✧</div></div></section>

    <section className="member-progress panel" aria-labelledby="member-progress-title">
      <div className="member-progress-main">
        {completion ? <div className="completion-ring" role="img" aria-label={`${completion.percent}% complete; ${completion.completed} of ${completion.required} required fields`}><span aria-hidden="true">{completion.percent}%</span></div> : <div className="completion-ring completion-ring-unavailable" aria-hidden="true">—</div>}
        <div className="member-progress-copy"><div className="completion-heading-row"><h2 id="member-progress-title">Profile completion</h2><span className={`status-badge ${profile?.status === 'DRAFT' || !profile ? 'status-badge-draft' : ''}`}><span className="status-dot"/>{profile?.status ? profile.status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Not started'}</span></div>
          {profile?.status === 'PENDING_APPROVAL' ? <p>Your saved profile was submitted for review on {profile.submittedAt ? new Date(profile.submittedAt).toLocaleDateString() : 'a recent date'}. It remains private and read-only while pending.</p>
            : completion ? <><p>{completion.completed} of {completion.required} required fields complete. Your draft stays private while you complete it.</p>{missing.length > 0 && <p className="member-missing-fields"><strong>Still needed:</strong> {missing.join(' · ')}</p>}</> : <p>{profile && nonEditable ? 'Draft progress unavailable for this profile status.' : 'Start your private profile when you are ready.'}</p>}
          {profile?.status !== 'PENDING_APPROVAL' && suggestions.length > 0 && profile?.revision && <p className="member-optional-fields"><strong>Optional improvements:</strong> {suggestions.join(' · ')}</p>}
        </div>
      </div>
      <Link className="button button-primary member-progress-action" to={action.to}>{action.label}</Link>
    </section>

    {recommendationsEnabled ? <section id="recommendations" className="member-recommendations panel" aria-labelledby="member-recommendations-title">
      <div className="public-section-heading"><div><span className="eyebrow">Based on your private settings</span><h2 id="member-recommendations-title">Recommended matches</h2><p>Preference alignment explains how profiles fit the criteria you chose. It does not predict relationship success.</p></div><div className="recommendation-heading-actions"><button ref={preferencesTrigger} className="button button-outline" type="button" onClick={() => setPreferencesOpen(true)}>Edit preferences</button>{recommendationCount > 0 && <Link className="text-link" to="/member/recommendations">View all matches <span aria-hidden="true">→</span></Link>}</div></div>
      {recommendationLoading ? <div className="public-empty-state" role="status">Loading your recommendations…</div> : recommendationError ? <div className="public-empty-state public-error-state" role="alert"><strong>Recommendations are temporarily unavailable</strong><span>Your public profile browsing is still available.</span><ActionButton variant="outline" type="button" onClick={() => setRecommendationAttempt((attempt) => attempt + 1)}>Try again</ActionButton></div> : recommendations.length ? <div className="public-profile-grid">{recommendations.map(({ profile: candidate, preferenceAlignment }) => <article className="recommendation-card" key={candidate.id}><PublicProfileCard profile={candidate} viewer="member" to={`/member/discover/${candidate.id}?returnTo=${encodeURIComponent(returnTo)}`} actionLabel="View summary" shortlist={{ saved: shortlist.savedIds.has(candidate.id), disabled: !shortlist.loadedIds.has(candidate.id) || shortlist.busyIds.has(candidate.id), onToggle: () => void shortlist.toggle(candidate.id) }} /><div className="recommendation-explanation"><strong>{preferenceAlignment.limitedInformation ? 'Limited information' : preferenceAlignment.score === null ? 'More information needed' : `${preferenceAlignment.score}% preference alignment`}</strong><span>{preferenceAlignment.compared} of {preferenceAlignment.configured} criteria compared{preferenceAlignment.coveragePercent === null ? '' : ` · ${preferenceAlignment.coveragePercent}% coverage`}</span>{preferenceAlignment.reasons.map((reason) => <span key={reason}>{reason}</span>)}</div></article>)}</div> : <div className="public-empty-state" role="status"><strong>No fresh recommendations right now</strong><p>Profiles you have viewed recently, shortlisted, or exchanged an interest with are kept out of this list.</p><div className="empty-state-actions"><Link className="button button-outline" to="/member/discover">Discover Matches</Link><Link className="button button-outline" to="/member/shortlisted">Shortlisted</Link></div></div>}
    </section> : <section className="member-preferences-prompt panel" aria-labelledby="member-preferences-prompt-title">
      <div><span className="eyebrow">A more personal discovery</span><h2 id="member-preferences-prompt-title">{profile && hasPreferences && !isPublished ? 'Complete profile review to see recommendations' : !lookingFor ? 'Choose who you are looking for' : 'Complete Partner Preferences'}</h2><p>{profile && hasPreferences && !isPublished ? 'Recommendations become available after your profile is approved and published. Your saved private settings remain ready.' : !lookingFor ? 'Confirm Bride or Groom in Partner Preferences to set your discovery category and become eligible for personalized recommendations.' : 'Choose Required criteria to filter recommendations and Preferred criteria to guide their order. Leave anything open when it is not a priority. You can change these private settings at any time.'}</p></div>
      {(!hasPreferences || !lookingFor) && <button ref={preferencesTrigger} className="button button-primary" type="button" onClick={() => setPreferencesOpen(true)}>Set preferences</button>}
    </section>}

    <dialog ref={preferencesDialog} className="partner-preferences-dialog" aria-labelledby="dashboard-preferences-title" onCancel={(event) => { event.preventDefault(); preferencesDialog.current?.close(); }} onClose={() => { setPreferencesOpen(false); preferencesTrigger.current?.focus(); }}>
      <div className="partner-preferences-dialog-heading"><div><span className="eyebrow">Private settings</span><h2 id="dashboard-preferences-title">Partner preferences</h2></div><button className="icon-button" type="button" aria-label="Close partner preferences" onClick={() => preferencesDialog.current?.close()}>×</button></div>
      <p className="partner-preferences-dialog-intro">Required criteria can narrow recommendations. Preferred criteria affect ordering. Your profile draft and review status are unchanged.</p>
      {profile ? <PartnerPreferencesEditor profileId={profile.id} onSaved={() => { setRecommendationAttempt((attempt) => attempt + 1); preferencesDialog.current?.close(); }} onLookingForSaved={() => setRecommendationAttempt((attempt) => attempt + 1)} /> : <div role="status">Create a profile in My Profile before saving partner preferences.</div>}
      <div className="partner-preferences-dialog-footer"><button className="button button-outline" type="button" onClick={() => preferencesDialog.current?.close()}>Cancel</button></div>
    </dialog>

    <section className="member-preview" aria-labelledby="member-preview-title">
      <div className="public-section-heading"><div><h2 id="member-preview-title">Explore approved profiles</h2><p>{lookingFor ? `Public ${lookingFor === 'BRIDE' ? 'Bride' : 'Groom'} summaries to help you begin.` : 'Confirm Bride or Groom in Partner Preferences to personalize public discovery.'} Private details stay private.</p></div><Link className="text-link" to={lookingFor ? `/member/discover?category=${lookingFor}` : '/member/discover'}>View all profiles <span aria-hidden="true">→</span></Link></div>
      {isLoading ? <div className="public-empty-state" role="status"><span className="loading-indicator" aria-hidden="true"/><strong>Loading public profiles…</strong></div>
        : error ? <div className="public-empty-state public-error-state" role="alert"><strong>Profiles are temporarily unavailable</strong><span>{error}</span><ActionButton variant="outline" type="button" onClick={retry}>Try again</ActionButton></div>
          : profiles.length ? <>{shortlist.error && <div className="shortlist-feedback" role="alert">{shortlist.error}<button type="button" onClick={() => void shortlist.load(previewIds.split(','))}>Try again</button></div>}<p className="member-result-count">Showing {Math.min(3, meta.totalItems)} of {meta.totalItems} public {lookingFor === 'BRIDE' ? 'Bride' : 'Groom'} profiles</p><div className="public-profile-grid">{profiles.slice(0, 3).map((candidate) => <PublicProfileCard key={candidate.id} profile={candidate} viewer="member" to={`/member/discover/${candidate.id}?returnTo=${encodeURIComponent(returnTo)}`} actionLabel="View summary" shortlist={{ saved: shortlist.savedIds.has(candidate.id), disabled: !shortlist.loadedIds.has(candidate.id) || shortlist.busyIds.has(candidate.id), onToggle: () => void shortlist.toggle(candidate.id) }} />)}</div></>
            : <div className="public-empty-state" role="status"><strong>No approved public {lookingFor === 'BRIDE' ? 'Bride' : 'Groom'} profiles are available yet</strong><span>Discover Matches remains available while you work on your own profile.</span><Link className="button button-outline" to={lookingFor ? `/member/discover?category=${lookingFor}` : '/member/discover'}>Open Discover Matches</Link></div>}
    </section>
  </div>;
}
