import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { getNotifications, markAllNotificationsRead, markNotificationRead, resolveNotificationTarget, type Notice } from './notifications.api';

type Filter = 'all' | 'unread';
type Inbox = {
  items: Notice[];
  count: number;
  loading: boolean;
  error: string;
  pending: boolean;
  cursor?: string | null;
};
const initial: Inbox = { items: [], count: 0, loading: true, error: '', pending: false };
const InboxContext = createContext<ReturnType<typeof useInboxState> | null>(null);

function useInboxState(active: boolean) {
  const full = useLocation().pathname === '/member/notifications';
  const [filter, setFilter] = useState<Filter>('all');
  const [state, setState] = useState(initial);
  const [failure, setFailure] = useState<string | null>(null);
  const version = useRef(0);
  const inFlight = useRef<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async (cursor = '') => {
    if (!active) return;
    const key = [filter, full, cursor].join('|');
    if (inFlight.current === key) return;
    inFlight.current = key;
    const current = ++version.current;
    setState(old => ({ ...old, loading: true, error: '' }));
    try {
      const { data, meta } = await getNotifications(filter, cursor, full ? 20 : 5);
      if (current !== version.current) return;
      setState(old => ({
        items: cursor ? [...old.items, ...data] : data,
        count: meta.unreadCount, cursor: meta.nextCursor, pending: meta.catchUpPending,
        loading: false, error: '',
      }));
    } catch {
      if (current === version.current) setState(old => ({ ...old, loading: false, error: 'Could not refresh notifications.' }));
    } finally {
      if (current === version.current) inFlight.current = null;
    }
  }, [active, filter, full]);

  useEffect(() => {
    const refresh = () => {
      inFlight.current = null;
      void load();
    };
    // The session gate can remount this provider during navigation or StrictMode replay.
    const generation = version.current;
    queueMicrotask(() => {
      if (version.current === generation) void load();
    });
    const visible = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('focus', visible);
    window.addEventListener('wivah:notifications-updated', refresh);
    return () => {
      version.current++;
      inFlight.current = null;
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('focus', visible);
      window.removeEventListener('wivah:notifications-updated', refresh);
    };
  }, [load]);

  async function read(id: string) {
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    try {
      if (id) await markNotificationRead(id);
      else await markAllNotificationsRead();
    } catch {
      setFailure(id);
    } finally {
      inFlight.current = null;
      await load();
      busy.current = false;
      heading.current?.focus();
    }
  }
  return { ...state, filter, setFilter, load, read, failure, heading };
}

export function NotificationProvider({ children, active }: { children: ReactNode; active: boolean }) {
  const inbox = useInboxState(active);
  return <InboxContext.Provider value={inbox}>{children}</InboxContext.Provider>;
}

function guardEdits(event: React.MouseEvent) {
  if (document.querySelector('[data-unsaved-profile=true]') &&
      !window.confirm('Discard unsaved profile edits and continue? Cancel to return and save.')) event.preventDefault();
}

function Rows({ preview = false }: { preview?: boolean }) {
  const inbox = useContext(InboxContext)!;
  const navigate = useNavigate();
  const [targetError, setTargetError] = useState(false);
  const Heading = preview ? 'h2' : 'h1';
  const items = preview ? inbox.items.slice(0, 5) : inbox.items;
  const empty = inbox.filter === 'unread' ? 'You are all caught up.' : 'No notifications yet.';
  async function openNotice(event: React.MouseEvent, id: string) {
    guardEdits(event);
    if (event.defaultPrevented) return;
    event.preventDefault(); setTargetError(false);
    try {
      const target = (await resolveNotificationTarget(id)).data;
      navigate(target.kind === 'interest' ? `/member/interests?tab=${target.tab}&notice=${encodeURIComponent(id)}` : `/member/profiles?notice=${encodeURIComponent(id)}`);
    } catch { setTargetError(true); }
  }
  return <>
    <div className="notification-heading">
      <Heading ref={inbox.heading} tabIndex={-1}>Notifications</Heading>
      <span role="status" aria-live="polite" aria-atomic="true">{inbox.count} unread</span>
    </div>
    <div className="notification-toolbar">
      {!preview && <div className="notification-tabs">
        {(['all', 'unread'] as const).map(value =>
          <button key={value} aria-pressed={value === inbox.filter} onClick={() => inbox.setFilter(value)}>
            {value === 'all' ? 'All' : 'Unread'}
          </button>)}
      </div>}
      {inbox.count > 0 && <button className="text-link" onClick={() => void inbox.read('')}>Mark all as read</button>}
    </div>
    {inbox.failure !== null && <p role="alert">Could not mark as read. <button onClick={() => void inbox.read(inbox.failure!)}>Retry</button></p>}
    {targetError && <p role="alert">That update is no longer available. Refresh notifications and try another.</p>}
    {(inbox.error || inbox.pending) && <p role="alert">{inbox.error || 'Some updates are still arriving.'} <button onClick={() => void inbox.load()}>Retry</button></p>}
    {inbox.loading && <p role="status">Loading notifications…</p>}
    {!items.length && !inbox.error && !inbox.loading && !inbox.pending && <p>{empty}</p>}
    <div className="notification-list">
      {items.map(item => <article key={item.id} className={item.readAt ? 'notification-row' : 'notification-row notification-unread'}>
        <div>
          <strong>{!item.readAt && <span className="notice-dot" aria-label="Unread" role="img">● </span>}{item.title}</strong>
          <p>{item.summary}</p>
          <time dateTime={item.occurredAt}>{new Date(item.occurredAt).toLocaleString()}</time>
        </div>
        <div className="notification-actions">
          <Link className="button button-primary" onClick={(event) => void openNotice(event, item.id)} to={'/member/profiles?notice=' + encodeURIComponent(item.id)}>{item.action} →</Link>
          {!item.readAt && <button className="text-link" onClick={() => void inbox.read(item.id)}>Mark as read</button>}
        </div>
      </article>)}
    </div>
    {!preview && inbox.cursor && <button className="button button-outline" disabled={inbox.loading} onClick={() => void inbox.load(inbox.cursor!)}>Load more</button>}
  </>;
}

export function NotificationBell() {
  const inbox = useContext(InboxContext)!;
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => setOpen(false), [location.key]);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);
  function toggle(event: React.MouseEvent) {
    if (window.matchMedia('(max-width: 640px)').matches || location.pathname === '/member/notifications') {
      guardEdits(event);
      if (!event.defaultPrevented) {
        inbox.setFilter('all');
        navigate('/member/notifications');
      }
      return;
    }
    if (!open) void inbox.load();
    setOpen(!open);
  }
  return <div ref={menu} className="notification-menu" onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      bell.current?.focus();
    }
  }}>
    <button ref={bell} className="icon-button notification-bell" aria-expanded={open} aria-label={`Notifications, ${inbox.count} unread`} onClick={toggle}>
      <Icon name="bell" />
      {inbox.count > 0 && <span className="notification-count">{inbox.count > 99 ? '99+' : inbox.count}</span>}
    </button>
    <span className="sr-only" aria-live="polite" aria-atomic="true">{!open && !inbox.loading && !inbox.error && location.pathname !== '/member/notifications' ? inbox.count + ' unread notifications' : ''}</span>
    {open && <section className="notification-dropdown" aria-label="Recent notifications">
      <Rows preview />
      <Link className="notification-dropdown-footer" onClick={guardEdits} to="/member/notifications">View all notifications</Link>
    </section>}
  </div>;
}

export function NotificationsPage() {
  return <section className="panel notification-page">
    <Link className="text-link" to="/dashboard">← Back to dashboard</Link>
    <Rows />
  </section>;
}
