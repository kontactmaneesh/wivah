import { Link, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useMemo } from 'react';
import { useMemberContext } from './MemberLayout';
import { profileCompletion, requiredProfileFields } from '../profiles/profile-completion';
import type { ProfileDraftFields } from '../profiles/profile.types';
import { usePublicProfileSearch } from '../landing/hooks/usePublicProfileSearch';
import { INITIAL_GUEST_FILTERS } from '../landing/landing.constants';
import { PublicProfileCard } from '../landing/components/PublicProfileCard';
import { AuthApiError, checkMemberSession } from '../auth/auth.api';
import { ActionButton } from '../../components/ui/ActionButton';
import { useShortlist } from '../shortlists/ShortlistContext';

const emptyFields: ProfileDraftFields = { displayName: null, gender: null, genderDescription: null, dateOfBirth: null, heightCm: null, preferredHeightMinCm: null, preferredHeightMaxCm: null, maritalStatus: null, maritalStatusDetails: null, headline: null, aboutMe: null, countryCode: null, state: null, city: null, highestQualification: null, profession: null };

export function MemberDashboardPage() {
  const { profile } = useMemberContext();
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
  const { profiles, meta, isLoading, error, retry } = usePublicProfileSearch(INITIAL_GUEST_FILTERS, 1, checkSession);
  const shortlist = useShortlist();
  const previewIds = useMemo(() => profiles.slice(0, 3).map((candidate) => candidate.id).join(','), [profiles]);
  useEffect(() => { const controller = new AbortController(); void shortlist.load(previewIds ? previewIds.split(',') : [], controller.signal); return () => controller.abort(); }, [previewIds, shortlist.load]);

  const nonEditable = Boolean(profile && (profile.status !== 'DRAFT' || !revision || revision.status !== 'DRAFT'));
  const action = !profile ? { label: 'My Profile', to: '/member/profiles' }
    : profile.status === 'PENDING_APPROVAL' ? { label: 'View submission', to: '/member/profiles' }
      : nonEditable ? { label: 'View My Profile', to: '/member/profiles' }
      : completion && completion.completed === completion.required ? { label: 'Explore Profiles', to: '/member/discover' }
        : { label: 'Continue My Profile', to: '/member/profiles' };
  const displayName = revision?.displayName?.trim().split(/\s+/)[0];
  const returnTo = '/dashboard';

  return <div className="member-dashboard-content">
    <section className="member-welcome welcome-banner" aria-labelledby="member-welcome-title"><div className="welcome-copy"><span className="eyebrow">Your Wivah dashboard</span><h1 id="member-welcome-title">{displayName ? `Welcome back, ${displayName}!` : 'Welcome to Wivah'}</h1><p>Your profile, progress and a thoughtful place to begin exploring.</p></div><div className="welcome-art" aria-hidden="true"><div className="art-orbit art-orbit-one"/><div className="art-orbit art-orbit-two"/><div className="art-flower">✿</div><div className="art-vase"/><div className="art-spark art-spark-one">✦</div><div className="art-spark art-spark-two">✧</div></div></section>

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

    <section className="member-preview" aria-labelledby="member-preview-title">
      <div className="public-section-heading"><div><h2 id="member-preview-title">Explore approved profiles</h2><p>Public Bride summaries to help you begin. Private details stay private.</p></div><Link className="text-link" to="/member/discover?category=BRIDE">View all profiles <span aria-hidden="true">→</span></Link></div>
      {isLoading ? <div className="public-empty-state" role="status"><span className="loading-indicator" aria-hidden="true"/><strong>Loading public profiles…</strong></div>
        : error ? <div className="public-empty-state public-error-state" role="alert"><strong>Profiles are temporarily unavailable</strong><span>{error}</span><ActionButton variant="outline" type="button" onClick={retry}>Try again</ActionButton></div>
          : profiles.length ? <>{shortlist.error && <div className="shortlist-feedback" role="alert">{shortlist.error}<button type="button" onClick={() => void shortlist.load(previewIds.split(','))}>Try again</button></div>}<p className="member-result-count">Showing {Math.min(3, meta.totalItems)} of {meta.totalItems} public Bride profiles</p><div className="public-profile-grid">{profiles.slice(0, 3).map((candidate) => <PublicProfileCard key={candidate.id} profile={candidate} viewer="member" to={`/member/discover/${candidate.id}?returnTo=${encodeURIComponent(returnTo)}`} actionLabel="View summary" shortlist={{ saved: shortlist.savedIds.has(candidate.id), disabled: !shortlist.loadedIds.has(candidate.id) || shortlist.busyIds.has(candidate.id), onToggle: () => void shortlist.toggle(candidate.id) }} />)}</div></>
            : <div className="public-empty-state" role="status"><strong>No approved public Bride profiles are available yet</strong><span>Discover Matches remains available while you work on your own profile.</span><Link className="button button-outline" to="/member/discover?category=BRIDE">Open Discover Matches</Link></div>}
    </section>
  </div>;
}
