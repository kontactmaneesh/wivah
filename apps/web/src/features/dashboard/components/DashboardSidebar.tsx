import { dashboardNavigation } from '../data/mockDashboardData';
import type { PreviewAction } from '../dashboard.types';
import { Icon } from './Icon';
import { Link } from 'react-router-dom';

interface DashboardSidebarProps {
  isOpen: boolean;
  profilePath: string;
  onNavigate: () => void;
  onPreviewAction: PreviewAction;
}

export function DashboardSidebar({ isOpen, profilePath, onNavigate, onPreviewAction }: DashboardSidebarProps) {
  return (
    <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`} aria-label="Main navigation">
      <nav className="primary-nav">
        {dashboardNavigation.map((item, index) => (
          item.label === 'My Profile' ? (
            <Link key={item.label} className="nav-link" to={profilePath} onClick={onNavigate}>
              <Icon name={item.icon} size={17} /><span>{item.label}</span>
            </Link>
          ) : (
            <a key={item.label} className={`nav-link ${index === 0 ? 'nav-link-active' : ''}`} href={item.target} aria-current={index === 0 ? 'page' : undefined} onClick={onNavigate}>
              <Icon name={item.icon} size={17} /><span>{item.label}</span>
              {item.label === 'Interests' && <span className="nav-count">12</span>}
            </a>
          )
        ))}
      </nav>
      <div className="sidebar-divider" />
      <nav className="secondary-nav" aria-label="Support and settings">
        <button className="nav-link" type="button" onClick={() => onPreviewAction('Settings will be connected in a later step.')}><Icon name="settings" size={17} /><span>Settings</span></button>
        <button className="nav-link" type="button" onClick={() => onPreviewAction('Help and support will be connected in a later step.')}><Icon name="support" size={17} /><span>Help &amp; Support</span></button>
      </nav>
    </aside>
  );
}
