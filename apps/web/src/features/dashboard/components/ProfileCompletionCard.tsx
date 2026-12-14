import type { PreviewAction } from '../dashboard.types';

export function ProfileCompletionCard({ onEditProfile }: { onEditProfile: PreviewAction }) {
  return (
    <section id="profile-completion" className="completion-card panel" aria-labelledby="completion-title">
      <div className="completion-ring" aria-label="Profile 80 percent complete"><span>80%</span></div>
      <div className="completion-copy">
        <div className="completion-heading-row">
          <h2 id="completion-title">Profile completion</h2>
          <span className="status-badge"><span className="status-dot" /> Approved</span>
        </div>
        <p>Your approved profile stays visible while you update your draft.</p>
      </div>
      <button className="button button-outline completion-action" type="button" onClick={() => onEditProfile('Profile editing will be connected in a later step.')}>Complete profile</button>
    </section>
  );
}
