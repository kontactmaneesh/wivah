import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { PaginationControls } from '../../components/ui/PaginationControls';
import { AdminApiError, adminApi, type AdminDetail, type AdminProfile } from './admin.api';

const REVIEW_FIELDS = [
  ['displayName', 'Display name'],
  ['gender', 'Gender'],
  ['genderDescription', 'Gender details'],
  ['dateOfBirth', 'Date of birth'],
  ['heightCm', 'Height (cm)'],
  ['maritalStatus', 'Marital status'],
  ['maritalStatusDetails', 'Marital status details'],
  ['city', 'City'],
  ['state', 'State / province'],
  ['countryCode', 'Country'],
  ['highestQualification', 'Highest qualification'],
  ['profession', 'Profession'],
  ['headline', 'Profile headline'],
  ['aboutMe', 'About me'],
] as const;

function AdminFrame({ children, authenticated = false }: { children: React.ReactNode; authenticated?: boolean }) {
  return (
    <main className="min-h-screen bg-page px-4 py-8 text-ink sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex items-center justify-between border-b border-outline pb-5">
          <Link to={authenticated ? '/admin/reviews' : '/admin/login'} className="font-serif text-section-title font-semibold text-primary">
            Wivaah · Admin review
          </Link>
          {authenticated && <div className="flex gap-2"><Link className="button button-outline" to="/admin/photos">Photo queue</Link><button className="button button-outline" onClick={() => void adminApi.logout().finally(() => { window.location.href = '/admin/login'; })}>Sign out</button></div>}
        </header>
        {children}
      </div>
    </main>
  );
}

export function AdminPhotoReviewPage() {
  const [items, setItems] = useState<Array<{id:string;revision:{displayName:string|null}}>>([]);
  const [urls, setUrls] = useState<Record<string,string>>({});
  const [reasons, setReasons] = useState<Record<string,string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);
  async function refresh() { const rows = await adminApi.photos(); setItems(rows); const entries = await Promise.all(rows.map(async (row) => [row.id,(await adminApi.photo(row.id)).url] as const)); setUrls(Object.fromEntries(entries)); }
  useEffect(() => { let active = true; void adminApi.session().then(() => refresh()).catch((cause:unknown) => { if (active) { setError(cause instanceof Error ? cause.message : 'Could not load photo queue.'); if (cause instanceof AdminApiError && cause.status === 401) window.location.replace('/admin/login'); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  async function decide(id:string, decision:'APPROVED'|'REJECTED') { setBusy(id); setError(''); try { await adminApi.decidePhoto(id,decision,reasons[id]); await refresh(); } catch(cause) { setError(cause instanceof Error ? cause.message : 'Could not save photo decision. Refresh the queue.'); } finally { setBusy(''); } }
  return <AdminFrame authenticated><header className="mb-6"><p className="eyebrow">Image moderation</p><h1 className="mt-2 font-serif text-page-title font-semibold">Photo review queue</h1><p className="mt-2 text-body text-muted">Review photos from other profiles. Rejection requires feedback for the owner.</p></header>
    {error && <FeedbackMessage tone="error" className="mb-4">{error}</FeedbackMessage>}
    {loading ? <p role="status">Loading photo queue…</p> : !items.length ? <p role="status" className="rounded-xl border border-outline bg-surface p-6">No photos are waiting for review.</p> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <article key={item.id} className="rounded-xl border border-outline bg-surface p-4"><img className="aspect-square w-full rounded-lg object-cover" src={urls[item.id]} alt={`Photo submitted by ${item.revision.displayName || 'a member'}`} /><h2 className="mt-3 font-semibold">{item.revision.displayName || 'Member photo'}</h2><label className="mt-3 block text-sm">Rejection feedback<textarea className="form-input mt-1 w-full" value={reasons[item.id] ?? ''} maxLength={500} rows={3} onChange={(event) => setReasons({...reasons,[item.id]:event.target.value})} /></label><div className="mt-3 flex gap-2"><ActionButton disabled={busy===item.id} onClick={() => void decide(item.id,'APPROVED')}>Approve</ActionButton><ActionButton variant="outline" disabled={busy===item.id || !reasons[item.id]?.trim()} onClick={() => void decide(item.id,'REJECTED')}>Reject</ActionButton></div></article>)}</div>}
  </AdminFrame>;
}

function reviewValue(revision: AdminDetail['revisions'][number] | undefined, key: string) {
  if (key === 'genderDescription' && revision?.gender && revision.gender !== 'SELF_DESCRIBED') {
    return 'Not applicable';
  }
  return displayValue(revision?.[key]);
}

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === '') return 'Not provided';
  if (typeof value === 'string' && value.includes('T') && /^\d{4}-\d\d-\d\dT/.test(value)) return value.slice(0, 10);
  return String(value);
}

function RevisionComparison({ detail }: { detail: AdminDetail }) {
  const current = detail.revisions[0];
  const previous = detail.revisions[1];
  const comparisons = useMemo(() => REVIEW_FIELDS.map(([key, label]) => {
    const oldValue = reviewValue(previous, key);
    const currentValue = reviewValue(current, key);
    return { key, label, oldValue, currentValue, changed: oldValue !== currentValue };
  }), [current, previous]);
  const changedCount = comparisons.filter((item) => item.changed).length;

  if (!previous) return null;

  return (
    <section className="mt-7" aria-labelledby="revision-comparison-title">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 id="revision-comparison-title" className="font-serif text-section-title font-semibold">Revision comparison</h3>
          <p className="mt-1 text-caption text-muted">
            Previous revision {previous.revisionNumber} compared with current revision {current.revisionNumber}.
          </p>
        </div>
        <p className="text-caption font-medium text-primary" aria-live="polite">
          {changedCount} of {comparisons.length} review fields changed
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {comparisons.map((item) => (
          <article key={item.key} className={`rounded-xl border p-4 ${item.changed ? 'border-champagne bg-surface-soft' : 'border-outline bg-surface'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold">{item.label}</h4>
              <span className={`status-badge ${item.changed ? 'text-primary' : 'text-muted'}`}>{item.changed ? 'Changed' : 'Unchanged'}</span>
            </div>
            <dl className="mt-3 grid gap-3">
              <div>
                <dt className="text-caption text-muted">Previous · revision {previous.revisionNumber}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-body">{item.oldValue}</dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Current · revision {current.revisionNumber}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-body">{item.currentValue}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void adminApi.session().then(() => navigate('/admin/reviews', { replace: true })).catch(() => {});
  }, [navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi.login(email, password);
      navigate('/admin/reviews', { replace: true });
    } catch (e) {
      setError(e instanceof AdminApiError ? 'Could not sign in with those details.' : 'The admin service is unavailable. Check that the API is running.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminFrame>
      <section className="mx-auto max-w-lg rounded-2xl border border-outline bg-surface p-6 shadow-sm sm:p-9">
        <p className="eyebrow">Local administrator</p>
        <h1 className="mt-2 font-serif text-page-title font-semibold">Sign in to review profiles</h1>
        <p className="mt-3 text-body text-muted">This pilot is available only from the local development environment.</p>
        <form className="mt-7 grid gap-5" onSubmit={submit}>
          <label className="form-label">Email<input className="form-input mt-2 w-full" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="form-label">Password<input className="form-input mt-2 w-full" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {error && <FeedbackMessage tone="error">{error}</FeedbackMessage>}
          <ActionButton type="submit" disabled={busy} busy={busy}>{busy ? 'Signing in…' : 'Sign in'}</ActionButton>
        </form>
        <p className="mt-5 text-caption text-muted">Local pilot exception: password only. Do not enable this flow in a deployed environment; production administrator MFA is still required.</p>
      </section>
    </AdminFrame>
  );
}

export function AdminReviewPage() {
  const { profileId } = useParams();
  const [query, setQuery] = useSearchParams();
  const page = Math.max(1, Number(query.get('page') || 1));
  const status = query.get('status');
  const [items, setItems] = useState<AdminProfile[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [detail, setDetail] = useState<AdminDetail | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [decision, setDecision] = useState('');
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void adminApi.session().catch(() => { if (active) window.location.replace('/admin/login'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void adminApi.profiles(status, page).then((result) => {
      if (active) {
        setItems(result.data);
        setTotalPages(Math.max(1, result.meta.totalPages));
      }
    }).catch((e) => {
      if (active) setError(e instanceof Error ? e.message : 'Could not load review queue.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status, page]);

  useEffect(() => {
    let active = true;
    setDetail(null);
    if (profileId) void adminApi.detail(profileId).then((result) => {
      if (active) setDetail(result.data);
    }).catch((e) => {
      if (active) setError(e instanceof Error ? e.message : 'Could not load submitted profile.');
    });
    return () => { active = false; };
  }, [profileId]);

  async function decide() {
    if (!profileId || !detail?.revisions[0]) return;
    setBusy(true);
    setError('');
    try {
      await adminApi.decide(profileId, detail.revisions[0].id, decision, reason);
      setConfirm(false);
      setDecision('');
      setReason('');
      if (status) setQuery({ status, page: '1' });
      else setQuery({});
      window.location.href = '/admin/reviews';
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save decision.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminFrame authenticated>
      <div className="mb-6">
        <p className="eyebrow">Member profile moderation</p>
        <h1 className="mt-2 font-serif text-page-title font-semibold">{profileId ? 'Review submitted profile' : 'Review queue'}</h1>
        <p className="mt-2 text-body text-muted">Review the submitted revision, then approve, request changes, or reject with a reason.</p>
      </div>
      {error && <div className="mb-5"><FeedbackMessage tone="error">{error}</FeedbackMessage><ActionButton className="mt-2" variant="outline" onClick={() => window.location.reload()}>Try again</ActionButton></div>}

      {profileId ? (
        !detail ? <p role="status">Loading submitted revision…</p> : (
          <section className="rounded-2xl border border-outline bg-surface p-5 sm:p-8">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-section-title font-semibold">{String(detail.revisions[0]?.displayName || 'Profile')}</h2>
                <p className="mt-1 text-body text-muted">{detail.createdBy.email || 'No email'} · Submitted revision {detail.revisions[0]?.revisionNumber}</p>
              </div>
              <span className="status-badge">Pending review</span>
            </div>

            {detail.isResubmission && detail.previousDecision && (
              <FeedbackMessage tone="info" className="mb-5">
                <strong>Resubmission after requested changes.</strong>{' '}
                Previous review · revision {detail.previousDecision.revision?.revisionNumber ?? detail.revisions[1]?.revisionNumber} · {new Date(detail.previousDecision.createdAt).toLocaleString()}.
                {detail.previousDecision.reason ? ` Feedback: ${detail.previousDecision.reason}` : ' The previous reviewer did not provide a reason.'}
              </FeedbackMessage>
            )}

            <h3 className="font-semibold">Current submitted revision · {detail.revisions[0]?.revisionNumber}</h3>
            <dl className="mt-3 grid gap-4 border-y border-outline py-5 sm:grid-cols-2">
              {REVIEW_FIELDS.map(([key, label]) => (
                <div key={key}>
                  <dt className="text-caption text-muted">{label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-body">{reviewValue(detail.revisions[0], key)}</dd>
                </div>
              ))}
            </dl>

            {detail.isResubmission && <RevisionComparison detail={detail} />}

            <h3 className="mt-8 font-semibold">Decision</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {([['APPROVED', 'Approve'], ['CHANGES_REQUESTED', 'Request changes'], ['REJECTED', 'Reject']] as const).map(([value, label]) => (
                <button key={value} className={`button ${decision === value ? 'button-primary' : 'button-outline'}`} aria-pressed={decision === value} onClick={() => { setDecision(value); setConfirm(false); }}>
                  {label}
                </button>
              ))}
            </div>
            {decision && <div className="mt-4 grid gap-3">
              {decision !== 'APPROVED' && <label className="form-label">Reason (required)<textarea className="form-input mt-2 w-full" rows={4} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
              {confirm ? (
                <div className="rounded-xl border border-champagne bg-surface-soft p-4" role="group" aria-label="Confirm profile decision">
                  <p>Confirm {decision === 'APPROVED' ? 'approval' : decision === 'REJECTED' ? 'rejection' : 'request for changes'} for revision {detail.revisions[0]?.revisionNumber}?</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ActionButton disabled={busy || (decision !== 'APPROVED' && !reason.trim())} busy={busy} onClick={() => void decide()}>Confirm decision</ActionButton>
                    <ActionButton variant="outline" onClick={() => setConfirm(false)}>Cancel</ActionButton>
                  </div>
                </div>
              ) : <ActionButton disabled={decision !== 'APPROVED' && !reason.trim()} onClick={() => setConfirm(true)}>Continue to confirmation</ActionButton>}
            </div>}

            <h3 className="mt-8 font-semibold">Decision history</h3>
            {detail.adminDecisions.length ? (
              <ol className="mt-2 grid gap-2">
                {detail.adminDecisions.map((item) => (
                  <li key={item.id} className="rounded-lg bg-surface-soft p-3">
                    <p>{item.decision.replaceAll('_', ' ')} · revision {item.revision.revisionNumber} · {new Date(item.createdAt).toLocaleString()}</p>
                    {item.reason && <p className="mt-1 text-muted">{item.reason}</p>}
                  </li>
                ))}
              </ol>
            ) : <p className="mt-2 text-muted">No previous decisions.</p>}
          </section>
        )
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2" aria-label="Filter profiles by status">
            {([['', 'Pending review'], ['DRAFT', 'Draft'], ['APPROVED', 'Approved'], ['CHANGES_REQUESTED', 'Changes requested'], ['REJECTED', 'Rejected']] as const).map(([value, label]) => (
              <button key={value} className={`button ${status === (value || null) ? 'button-primary' : 'button-outline'}`} aria-pressed={status === (value || null)} onClick={() => setQuery(value ? { status: value } : {})}>{label}</button>
            ))}
          </div>
          {loading ? <p role="status">Loading profiles…</p> : items.length ? (
            <>
              <ul className="grid gap-3">
                {items.map((item) => (
                  <li key={item.id} className="rounded-xl border border-outline bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-semibold">{item.revisions[0]?.displayName || 'Profile'}</h2>
                          {item.isResubmission && <span className="status-badge border border-champagne bg-surface-soft text-primary">Resubmission</span>}
                        </div>
                        <p className="text-caption text-muted">{item.createdBy.email || 'No email'} · {item.status.replaceAll('_', ' ')}{item.revisions[0]?.city ? ` · ${item.revisions[0].city}` : ''}</p>
                      </div>
                      {item.status === 'PENDING_APPROVAL' && <Link className="button button-primary" to={`/admin/reviews/${item.id}`}>{item.isResubmission ? 'Review resubmission' : 'Review submission'}</Link>}
                    </div>
                  </li>
                ))}
              </ul>
              <PaginationControls page={page} totalPages={totalPages} label="Admin review queue pages" onPageChange={(next) => setQuery({ ...(status ? { status } : {}), page: String(next) })} />
            </>
          ) : (
            <section className="rounded-xl border border-outline bg-surface p-8 text-center">
              <h2 className="font-serif text-section-title">No profiles in this view</h2>
              <p className="mt-2 text-muted">When profiles are submitted, they will appear here.</p>
            </section>
          )}
        </>
      )}
    </AdminFrame>
  );
}
