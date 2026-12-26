import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardAside } from './components/DashboardAside';
import { ActivitySummary } from './components/ActivitySummary';
import { DashboardHeader } from './components/DashboardHeader';
import { DashboardSidebar } from './components/DashboardSidebar';
import { ProfileCompletionCard } from './components/ProfileCompletionCard';
import { RecommendedMatches } from './components/RecommendedMatches';
import { MatchProfileDialog } from './components/MatchProfileDialog';
import { WelcomeBanner } from './components/WelcomeBanner';
import { sampleMatches } from './data/mockDashboardData';
import type { MatchProfile } from './dashboard.types';
import { getPrimaryProfile, ProfileApiError } from '../profiles/profile.api';
import type { MemberProfileDraft } from '../profiles/profile.types';
import { getMockRequiredCompletion, rahulSampleProfile, type MockProfileFields } from '../profiles/mockProfileData';
import { loadLocalMockProfile } from '../profiles/mockProfile.api';
import { AuthApiError, signOut } from '../auth/auth.api';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';

export function DashboardPage({ isDemoPreview = false }: { isDemoPreview?: boolean }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [savedProfileIds, setSavedProfileIds] = useState<string[]>([]);
  const [toast, setToast] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<MatchProfile | null>(null);
  const [memberProfile, setMemberProfile] = useState<MemberProfileDraft | null>(null);
  const [passwordPilot, setPasswordPilot] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [mockProfileFields, setMockProfileFields] = useState<MockProfileFields>(rahulSampleProfile);
  const [profileLoading, setProfileLoading] = useState(!isDemoPreview);
  const [profileStatusError, setProfileStatusError] = useState(false);
  const [profileLoadAttempt, setProfileLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    if (isDemoPreview) {
      loadLocalMockProfile(controller.signal)
        .then((fields) => {
          if (fields) setMockProfileFields({ ...rahulSampleProfile, ...fields });
        })
        .catch(() => {
          // Keep the visible sample defaults if the local database is unavailable.
        });
      return () => controller.abort();
    }

    getPrimaryProfile(controller.signal)
      .then(({ profile, passwordPilot }) => {
        if (controller.signal.aborted) return;
        setMemberProfile(profile);
        setPasswordPilot(passwordPilot);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ProfileApiError && error.status === 401) {
          navigate('/login', { replace: true });
        } else {
          setProfileStatusError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setProfileLoading(false);
      });
    return () => controller.abort();
  }, [isDemoPreview, navigate, profileLoadAttempt]);

  const visibleProfiles = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return sampleMatches;
    return sampleMatches.filter((profile) =>
      [profile.name, profile.city, profile.profession, profile.education]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [query]);

  function showPreviewMessage(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(''), 2800);
  }

  function toggleSavedProfile(profileId: string) {
    setSavedProfileIds((current) => current.includes(profileId)
      ? current.filter((id) => id !== profileId)
      : [...current, profileId]);
  }

  const profilePath = isDemoPreview ? '/demo/profiles' : '/member/profiles';
  const displayName = isDemoPreview ? mockProfileFields.displayName : memberProfile?.revision?.displayName;

  function openProfileManagement() {
    navigate(profilePath);
  }

  async function handleSignOut(allDevices: boolean) {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut(allDevices);
      navigate('/login', { replace: true });
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) navigate('/login', { replace: true });
      else showPreviewMessage('Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  if (!isDemoPreview && profileLoading) {
    return <main className="public-message-page"><p role="status">Loading your dashboard…</p></main>;
  }
  if (!isDemoPreview && profileStatusError) {
    return <main className="public-message-page" aria-labelledby="dashboard-load-error-title">
      <h1 id="dashboard-load-error-title">Dashboard unavailable</h1>
      <FeedbackMessage tone="error">Could not load your dashboard. Try again.</FeedbackMessage>
      <ActionButton className="mt-4" type="button" onClick={() => {
        setProfileStatusError(false);
        setProfileLoading(true);
        setProfileLoadAttempt((attempt) => attempt + 1);
      }}>Try again</ActionButton>
    </main>;
  }

  return (
    <div id="dashboard" className="app-shell min-h-screen bg-canvas text-ink">
      <DashboardHeader
        displayName={displayName || undefined}
        isDemoPreview={isDemoPreview}
        passwordPilot={passwordPilot}
        onSignOut={isDemoPreview ? undefined : handleSignOut}
        signingOut={signingOut}
        query={query}
        onQueryChange={setQuery}
        onMenuToggle={() => setMenuOpen((open) => !open)}
        onScrollToNotifications={() => document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth' })}
        onPreviewAction={showPreviewMessage}
        menuOpen={menuOpen}
      />
      <div className="app-body">
        <DashboardSidebar isOpen={menuOpen} profilePath={profilePath} passwordPilot={passwordPilot} onNavigate={() => setMenuOpen(false)} onPreviewAction={showPreviewMessage} />
        <main className="dashboard-main">
          {isDemoPreview && (
            <aside className="dashboard-demo-banner" role="note">
              <strong>Local demo preview</strong>
              <span>This sample dashboard is for development only. No email was verified and no account is signed in.</span>
            </aside>
          )}
          {passwordPilot && <aside className="dashboard-demo-banner" role="note"><strong>Local test account</strong><span>You can edit your private draft from My Profile.</span></aside>}
          <div className={passwordPilot ? 'dashboard-grid dashboard-grid-pilot' : 'dashboard-grid'}>
            <div className="main-column">
              <WelcomeBanner displayName={displayName || undefined} passwordPilot={passwordPilot} />
              <ProfileCompletionCard
                onEditProfile={openProfileManagement}
                completionPercent={isDemoPreview ? getMockRequiredCompletion(mockProfileFields).percent : memberProfile?.completion.percent ?? 0}
                profileStatus={isDemoPreview ? 'DRAFT' : memberProfile?.status ?? 'NOT_STARTED'}
                description={isDemoPreview
                  ? 'Local Rahul sample draft. Edit your sample profile to try the documented sections.'
                  : memberProfile
                    ? 'Your draft is private while you complete it.'
                    : 'Create your private profile draft to get started.'}
                isLoading={profileLoading}
              />
              {!passwordPilot && <>
                <ActivitySummary savedCount={8 + savedProfileIds.length} />
                <RecommendedMatches profiles={visibleProfiles} savedProfileIds={savedProfileIds} onToggleSaved={toggleSavedProfile} onViewProfile={setSelectedProfile} />
              </>}
            </div>
            {!passwordPilot && <DashboardAside onPreviewAction={showPreviewMessage} onEditProfile={openProfileManagement} />}
          </div>
          <footer className="dashboard-footer">A thoughtful start to meaningful connections.</footer>
        </main>
      </div>
      {toast && <div className="toast-message" role="status">{toast}</div>}
      {selectedProfile && <MatchProfileDialog profile={selectedProfile} onClose={() => setSelectedProfile(null)} />}
    </div>
  );
}
