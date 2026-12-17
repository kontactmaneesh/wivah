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

export function DashboardPage({ isDemoPreview = false }: { isDemoPreview?: boolean }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [savedProfileIds, setSavedProfileIds] = useState<string[]>([]);
  const [toast, setToast] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<MatchProfile | null>(null);
  const [memberProfile, setMemberProfile] = useState<MemberProfileDraft | null>(null);
  const [mockProfileFields, setMockProfileFields] = useState<MockProfileFields>(rahulSampleProfile);
  const [profileLoading, setProfileLoading] = useState(!isDemoPreview);
  const [profileStatusError, setProfileStatusError] = useState(false);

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
      .then(setMemberProfile)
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
  }, [isDemoPreview, navigate]);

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

  return (
    <div id="dashboard" className="app-shell min-h-screen bg-canvas text-ink">
      <DashboardHeader
        displayName={displayName || undefined}
        isDemoPreview={isDemoPreview}
        query={query}
        onQueryChange={setQuery}
        onMenuToggle={() => setMenuOpen((open) => !open)}
        onScrollToNotifications={() => document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth' })}
        onPreviewAction={showPreviewMessage}
        menuOpen={menuOpen}
      />
      <div className="app-body">
        <DashboardSidebar isOpen={menuOpen} profilePath={profilePath} onNavigate={() => setMenuOpen(false)} onPreviewAction={showPreviewMessage} />
        <main className="dashboard-main">
          {isDemoPreview && (
            <aside className="dashboard-demo-banner" role="note">
              <strong>Local demo preview</strong>
              <span>This sample dashboard is for development only. No email was verified and no account is signed in.</span>
            </aside>
          )}
          <div className="dashboard-grid">
            <div className="main-column">
              <WelcomeBanner displayName={displayName || undefined} />
              <ProfileCompletionCard
                onEditProfile={openProfileManagement}
                completionPercent={isDemoPreview ? getMockRequiredCompletion(mockProfileFields).percent : profileStatusError ? 0 : memberProfile?.completion.percent ?? 0}
                profileStatus={isDemoPreview ? 'DRAFT' : profileStatusError ? 'UNAVAILABLE' : memberProfile?.status ?? 'NOT_STARTED'}
                description={isDemoPreview
                  ? 'Local Rahul sample draft. Edit your sample profile to try the documented sections.'
                  : profileStatusError
                    ? 'We could not load profile status. Open your profile page to try again.'
                    : memberProfile
                      ? 'Your draft is private while you complete it.'
                      : 'Create your private profile draft to get started.'}
                isLoading={profileLoading}
              />
              <ActivitySummary savedCount={8 + savedProfileIds.length} />
              <RecommendedMatches profiles={visibleProfiles} savedProfileIds={savedProfileIds} onToggleSaved={toggleSavedProfile} onViewProfile={setSelectedProfile} />
            </div>
            <DashboardAside onPreviewAction={showPreviewMessage} onEditProfile={openProfileManagement} />
          </div>
          <footer className="dashboard-footer">A thoughtful start to meaningful connections.</footer>
        </main>
      </div>
      {toast && <div className="toast-message" role="status">{toast}</div>}
      {selectedProfile && <MatchProfileDialog profile={selectedProfile} onClose={() => setSelectedProfile(null)} />}
    </div>
  );
}
