import { quickActions } from '../data/mockDashboardData';
import type { PreviewAction } from '../dashboard.types';
import { Icon } from './Icon';

export function DashboardAside({ onPreviewAction, onEditProfile }: { onPreviewAction: PreviewAction; onEditProfile: () => void }) {
  return (
    <aside className="right-column" aria-label="Dashboard updates and actions">
      <section id="notifications" className="side-panel panel" aria-labelledby="updates-title">
        <div className="side-panel-heading"><h2 id="updates-title">Recent updates</h2><span className="unread-indicator" aria-label="New update" /></div>
        <div className="update-list">
          <article className="update-item"><span className="update-icon"><Icon name="mail" size={16} /></span><div><p>You received a new interest.</p><time>2 hours ago</time></div></article>
          <article className="update-item"><span className="update-icon update-icon-soft"><Icon name="check" size={16} /></span><div><p>Your interest was accepted.</p><time>Yesterday</time></div></article>
          <article className="update-item"><span className="update-icon"><Icon name="heart" size={16} /></span><div><p>A profile was added to your shortlist.</p><time>2 days ago</time></div></article>
        </div>
        <button className="side-panel-link" type="button" onClick={() => onPreviewAction('Your notifications will be connected in a later step.')}>View notifications <Icon name="arrow" size={14} /></button>
      </section>

      <section className="side-panel quick-actions-panel panel" aria-labelledby="quick-actions-title">
        <h2 id="quick-actions-title">Quick actions</h2>
        <div className="quick-action-list">
          {quickActions.map((action) => (
            <button key={action.label} className="quick-action" type="button" onClick={action.label === 'Edit profile' ? onEditProfile : () => onPreviewAction(action.message)}>
              <Icon name={action.icon} size={16} /><span>{action.label}</span><Icon name="arrow" size={14} />
            </button>
          ))}
        </div>
      </section>

      <div className="privacy-note"><span className="privacy-note-icon"><Icon name="heart" size={15} /></span><p>Your contact details stay private on this dashboard.</p></div>
    </aside>
  );
}
