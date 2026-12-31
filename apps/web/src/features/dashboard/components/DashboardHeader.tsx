import { Icon } from './Icon';
import type { PreviewAction } from '../dashboard.types';
import { Link } from 'react-router-dom';

interface DashboardHeaderProps {
  displayName?: string;
  isDemoPreview: boolean;
  passwordPilot?: boolean;
  onSignOut?: (allDevices: boolean) => void;
  signingOut?: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  onMenuToggle: () => void;
  onScrollToNotifications: () => void;
  onPreviewAction: PreviewAction;
  menuOpen: boolean;
}

export function DashboardHeader({ displayName, isDemoPreview, passwordPilot, onSignOut, signingOut, query, onQueryChange, onMenuToggle, onScrollToNotifications, onPreviewAction, menuOpen }: DashboardHeaderProps) {
  const accountName = displayName?.trim() || 'Member';
  const initials = accountName.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase();
  const accountLabel = (
    <>
      <span className="avatar-initials" aria-hidden="true">{initials}</span>
      <span className="account-copy"><strong>{accountName}</strong><small>{isDemoPreview ? 'Sample member' : 'Member account'}</small></span>
      <span className="account-chevron" aria-hidden="true">⌄</span>
    </>
  );
  return (
    <header className={passwordPilot ? 'topbar topbar-pilot' : 'topbar'}>
      <Link className="brand" to="/" aria-label="Wivaah public homepage">
        <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
        <span className="brand-copy"><strong>Wivaah</strong><small>Curated Matrimony</small></span>
      </Link>
      {!passwordPilot && <label className="global-search">
        <Icon name="search" size={17} />
        <input type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search sample matches by name, city or profession…" aria-label="Search sample matches by name, city or profession" />
        <span className="search-enter"><Icon name="arrow" size={15} /></span>
      </label>}
      <div className="topbar-actions">
        {!passwordPilot && <>
          <button className="icon-button notification-button" type="button" aria-label="Notifications" onClick={onScrollToNotifications}>
          <Icon name="bell" /><span className="notification-dot" />
          </button>
          <button className="icon-button help-button" type="button" aria-label="Help and support" onClick={() => onPreviewAction('Help and support will be connected in a later step.')}><Icon name="help" /></button>
        </>}
        {onSignOut ? (
          <details className="dashboard-account-menu">
            <summary className="account-button" title={accountName}>{accountLabel}</summary>
            <div className="dashboard-account-actions">
              <button type="button" disabled={signingOut} onClick={() => onSignOut(false)}>Sign out</button>
              <button type="button" disabled={signingOut} onClick={() => onSignOut(true)}>Sign out on all devices</button>
            </div>
          </details>
        ) : <button className="account-button" type="button" title={accountName} onClick={() => onPreviewAction('Account settings are coming later.')}>{accountLabel}</button>}
        <button className="icon-button mobile-menu-button" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={onMenuToggle}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
      </div>
    </header>
  );
}
