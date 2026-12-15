import { Icon } from './Icon';
import type { PreviewAction } from '../dashboard.types';
import { Link } from 'react-router-dom';

interface DashboardHeaderProps {
  query: string;
  onQueryChange: (query: string) => void;
  onMenuToggle: () => void;
  onScrollToNotifications: () => void;
  onPreviewAction: PreviewAction;
  menuOpen: boolean;
}

export function DashboardHeader({ query, onQueryChange, onMenuToggle, onScrollToNotifications, onPreviewAction, menuOpen }: DashboardHeaderProps) {
  return (
    <header className="topbar">
      <Link className="brand" to="/" aria-label="Wivah public homepage">
        <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
        <span className="brand-copy"><strong>Wivah</strong><small>Curated Matrimony</small></span>
      </Link>
      <label className="global-search">
        <Icon name="search" size={17} />
        <input type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search sample matches by name, city or profession…" aria-label="Search sample matches by name, city or profession" />
        <span className="search-enter"><Icon name="arrow" size={15} /></span>
      </label>
      <div className="topbar-actions">
        <button className="icon-button notification-button" type="button" aria-label="Notifications" onClick={onScrollToNotifications}>
          <Icon name="bell" /><span className="notification-dot" />
        </button>
        <button className="icon-button help-button" type="button" aria-label="Help and support" onClick={() => onPreviewAction('Help and support will be connected in a later step.')}><Icon name="help" /></button>
        <button className="account-button" type="button" onClick={() => onPreviewAction('Account settings will be connected after authentication is added.')}>
          <span className="avatar-initials">RS</span>
          <span className="account-copy"><strong>Rahul Sharma</strong><small>Sample member</small></span>
          <span className="account-chevron">⌄</span>
        </button>
        <button className="icon-button mobile-menu-button" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={onMenuToggle}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
      </div>
    </header>
  );
}
