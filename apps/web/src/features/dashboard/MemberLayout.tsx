import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ActionButton } from '../../components/ui/ActionButton';
import { AuthApiError, checkMemberSession, signOut } from '../auth/auth.api';
import { Icon } from './components/Icon';
import { getMyProfiles, ProfileApiError } from '../profiles/profile.api';
import type { MemberProfileDraft } from '../profiles/profile.types';
import { ShortlistProvider } from '../shortlists/ShortlistContext';
import { getInterests } from '../landing/api/interestsApi';
import { NotificationBell, NotificationProvider } from '../notifications/NotificationsPage';

type MemberContextValue = { profile: MemberProfileDraft | null; refreshProfile: () => void; updateProfile: (profile: MemberProfileDraft) => void; passwordPilot: boolean };
const MemberContext = createContext<MemberContextValue | null>(null);
export function useMemberContext() {
  const context = useContext(MemberContext);
  if (!context) throw new Error('Member routes must render inside MemberLayout');
  return context;
}

type GateState = 'checking' | 'ready' | 'error';
export function MemberLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [gate, setGate] = useState<GateState>('checking');
  const [passwordPilot, setPasswordPilot] = useState(false);
  const [profile, setProfile] = useState<MemberProfileDraft | null>(null);
  const [primaryProfileId, setPrimaryProfileId] = useState<string | null>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const [pendingInterestCount, setPendingInterestCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setGate('checking');
    setError('');
    setProfile(null);
    setPrimaryProfileId(null);
    checkMemberSession(controller.signal)
      .then(({ passwordPilot: pilot }) => {
        setPasswordPilot(pilot);
        return getMyProfiles(controller.signal);
      })
      .then(({ data, meta }) => {
        if (!controller.signal.aborted) {
          const primaryId = meta.primaryProfileId ?? data[0]?.id ?? null;
          setPrimaryProfileId(primaryId);
          setProfile(data.find((item) => item.id === primaryId) ?? null);
          setGate('ready');
        }
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        if ((requestError instanceof AuthApiError || requestError instanceof ProfileApiError) && [401, 403].includes(requestError.status ?? -1)) {
          setProfile(null);
          navigate('/login', { replace: true, state: { from: `${location.pathname}${location.search}` } });
          return;
        }
        setError('We could not verify your member session. Check that the API is running, then retry.');
        setGate('error');
      });
    return () => controller.abort();
  }, [location.pathname, navigate, profileAttempt]);

  useEffect(() => {
    if (gate !== 'ready') return;
    const controller = new AbortController();
    const refreshCount = () => {
      void getInterests('received', controller.signal).then((result) => setPendingInterestCount(result.meta.pendingReceivedCount)).catch(() => {});
    };
    refreshCount();
    window.addEventListener('wivah:interests-updated', refreshCount);
    const timer = window.setInterval(refreshCount, 60_000);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener('wivah:interests-updated', refreshCount); };
  }, [gate, location.pathname]);

  async function handleSignOut(allDevices: boolean) {
    setSigningOut(true);
    try { await signOut(allDevices); setProfile(null); navigate('/login', { replace: true }); }
    catch (requestError) {
      if (requestError instanceof AuthApiError && requestError.status === 401) { setProfile(null); navigate('/login', { replace: true }); }
      else { setError('Could not sign out. Please try again.'); }
    } finally { setSigningOut(false); }
  }



  const value = useMemo(() => ({ profile, passwordPilot, refreshProfile: () => setProfileAttempt((value) => value + 1), updateProfile: (next: MemberProfileDraft) => { if (next.id === primaryProfileId) setProfile(next); } }), [profile, passwordPilot, primaryProfileId]);
  const name = profile?.revision?.displayName?.trim() || 'Member';
  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase();

  return <MemberContext.Provider value={value}><ShortlistProvider><NotificationProvider key={gate} active={gate === 'ready'}>
    <div className="app-shell min-h-screen bg-canvas text-ink">
      <header className="topbar topbar-pilot member-topbar">
        <Link className="brand" to="/" aria-label="Wivaah public homepage"><span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span><span className="brand-copy"><strong>Wivaah</strong><small>Curated Matrimony</small></span></Link>
        <div className="topbar-actions">
          {gate === 'ready' && <NotificationBell />}
          <details className="dashboard-account-menu"><summary className="account-button" aria-label={`Account menu for ${name}`}><span className="avatar-initials" aria-hidden="true">{initials || 'M'}</span><span className="account-copy"><strong>{name}</strong><small>Member account</small></span><span className="account-chevron" aria-hidden="true">⌄</span></summary><div className="dashboard-account-actions"><button type="button" disabled={signingOut} onClick={() => void handleSignOut(false)}>Sign out</button><button type="button" disabled={signingOut} onClick={() => void handleSignOut(true)}>Sign out on all devices</button></div></details>
          <button className="icon-button mobile-menu-button" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="member-navigation" onClick={() => setMenuOpen((open) => !open)}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
        </div>
      </header>
      <div className="app-body member-app-body">
        <aside id="member-navigation" className={`sidebar member-sidebar ${menuOpen ? 'sidebar-open' : ''}`} aria-label="Member area">
          <nav className="primary-nav">
            <NavLink to="/dashboard" end onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="grid" size={19} /><span>Dashboard</span></NavLink>
            <NavLink to="/member/discover" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="search" size={19} /><span>Discover Matches</span></NavLink>
            <NavLink to="/member/shortlisted" end onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="heart" size={19} /><span>Shortlisted</span></NavLink>
            <NavLink to="/member/interests" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="heart" size={19} /><span>Interests</span>{pendingInterestCount > 0 && <span className="nav-count" aria-label={`${pendingInterestCount} pending received interests`}>{pendingInterestCount}</span>}</NavLink>
            <NavLink to="/member/notifications" onClick={event => {
              if (document.querySelector('[data-unsaved-profile=true]') && !window.confirm('Discard unsaved profile edits? Cancel to save your changes.')) event.preventDefault();
              else setMenuOpen(false);
            }} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="bell" size={19} /><span>Notifications</span></NavLink>
            <NavLink to="/member/profiles" end onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="user" size={19} /><span>My Profile</span></NavLink>
            <NavLink to="/member/partner-preferences" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="sliders" size={19} /><span>Partner Preferences</span></NavLink>
            <NavLink to="/member/account/email" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}><Icon name="user" size={19} /><span>Verify email</span></NavLink>
          </nav>
        </aside>
        <main className="dashboard-main member-main">
          {passwordPilot && <aside className="dashboard-demo-banner" role="note"><strong>Local test account</strong><span>Your profile remains private while you explore approved public summaries.</span></aside>}
          {gate === 'checking' ? <div className="member-route-state" role="status">Checking your member session…</div> : gate === 'error' ? <section className="member-route-state" role="alert"><p>{error}</p><ActionButton type="button" variant="outline" onClick={() => setProfileAttempt((count) => count + 1)}>Try again</ActionButton></section> : <Outlet />}
          {error && gate === 'ready' && <p className="member-signout-error" role="alert">{error}</p>}
        </main>
      </div>
    </div>
  </NotificationProvider></ShortlistProvider></MemberContext.Provider>;
}
