import { useMemo, useState } from 'react';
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

export function DashboardPage({ isDemoPreview = false }: { isDemoPreview?: boolean }) {
  const [query, setQuery] = useState('');
  const [savedProfileIds, setSavedProfileIds] = useState<string[]>([]);
  const [toast, setToast] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<MatchProfile | null>(null);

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

  return (
    <div id="dashboard" className="app-shell min-h-screen bg-canvas text-ink">
      <DashboardHeader
        query={query}
        onQueryChange={setQuery}
        onMenuToggle={() => setMenuOpen((open) => !open)}
        onScrollToNotifications={() => document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth' })}
        onPreviewAction={showPreviewMessage}
        menuOpen={menuOpen}
      />
      <div className="app-body">
        <DashboardSidebar isOpen={menuOpen} onNavigate={() => setMenuOpen(false)} onPreviewAction={showPreviewMessage} />
        <main className="dashboard-main">
          {isDemoPreview && (
            <aside className="dashboard-demo-banner" role="note">
              <strong>Local demo preview</strong>
              <span>This sample dashboard is for development only. No email was verified and no account is signed in.</span>
            </aside>
          )}
          <div className="dashboard-grid">
            <div className="main-column">
              <WelcomeBanner />
              <ProfileCompletionCard onEditProfile={showPreviewMessage} />
              <ActivitySummary savedCount={8 + savedProfileIds.length} />
              <RecommendedMatches profiles={visibleProfiles} savedProfileIds={savedProfileIds} onToggleSaved={toggleSavedProfile} onViewProfile={setSelectedProfile} />
            </div>
            <DashboardAside onPreviewAction={showPreviewMessage} />
          </div>
          <footer className="dashboard-footer">A thoughtful start to meaningful connections.</footer>
        </main>
      </div>
      {toast && <div className="toast-message" role="status">{toast}</div>}
      {selectedProfile && <MatchProfileDialog profile={selectedProfile} onClose={() => setSelectedProfile(null)} />}
    </div>
  );
}
