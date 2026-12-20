export function ProfileCompletionCard({
  onEditProfile,
  completionPercent = 80,
  profileStatus = 'APPROVED',
  description = 'Your approved profile stays visible while you update your draft.',
  isLoading = false,
}: {
  onEditProfile: () => void;
  completionPercent?: number;
  profileStatus?: string;
  description?: string;
  isLoading?: boolean;
}) {
  const percent = Math.max(0, Math.min(100, completionPercent));
  const statusLabel = profileStatus.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <section id="profile-completion" className="completion-card panel" aria-labelledby="completion-title" aria-busy={isLoading}>
      <div className="completion-ring" role="img" aria-label={`Profile ${percent} percent complete`} style={{ background: `conic-gradient(var(--color-primary) 0deg ${percent * 3.6}deg, var(--color-outline) ${percent * 3.6}deg 360deg)` }}><span aria-hidden="true">{percent}%</span></div>
      <div className="completion-copy">
        <div className="completion-heading-row">
          <h2 id="completion-title">Profile completion</h2>
          <span className={`status-badge ${profileStatus === 'DRAFT' || profileStatus === 'NOT_STARTED' ? 'status-badge-draft' : ''}`}><span className="status-dot" /> {isLoading ? 'Loading' : statusLabel}</span>
        </div>
        <p>{isLoading ? 'Loading your profile status…' : description}</p>
      </div>
      <button className="button button-outline completion-action" type="button" onClick={onEditProfile} disabled={isLoading}>{profileStatus === 'NOT_STARTED' ? 'Create profile' : 'Complete profile'}</button>
    </section>
  );
}
