import { useCallback, useEffect, useRef, useState } from 'react';
import { listPhotos, managePhoto, ownerPhotoUrl, reservePhoto, confirmPhoto, type ProfilePhoto } from './profile-photos.api';

const allowed = ['image/jpeg', 'image/png', 'image/webp'];
export function ProfilePhotos({ profileId }: { profileId: string }) {
  const [photos, setPhotos] = useState<ProfilePhoto[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [urls, setUrls] = useState<Record<string,string>>({});
  const [guest, setGuest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [canCancel, setCanCancel] = useState(false);
  const uploadController = useRef<AbortController | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    const rows = await listPhotos(profileId); setPhotos(rows); setLoaded(true);
    const ready = rows.filter((photo) => photo.processing === 'READY');
    const pairs = await Promise.all(ready.map(async (photo) => [photo.id, (await ownerPhotoUrl(photo.id)).url] as const));
    setUrls(Object.fromEntries(pairs));
  }, [profileId]);
  useEffect(() => { void refresh().catch((cause: unknown) => { setLoaded(true); setError(cause instanceof Error ? cause.message : 'Could not load photos.'); }); }, [refresh]);
  useEffect(() => { if (!file) { setPreview(''); return; } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);
  useEffect(() => {
    if (!photos.some((photo) => ['UPLOADING','PROCESSING'].includes(photo.processing))) return;
    const timer = window.setInterval(() => { void refresh().catch(() => undefined); }, 3000); return () => window.clearInterval(timer);
  }, [photos, refresh]);
  async function submit() {
    if (!file) return;
    const controller = new AbortController();
    uploadController.current = controller;
    setCanCancel(false);
    setBusy(true); setError(''); setMessage('Uploading your photo…');
    let reservedId: string | undefined;
    try { const reservation = await reservePhoto(profileId, file, guest); reservedId = reservation.id; setCanCancel(true); await confirmPhoto(reservation.id, file, reservation.url, setProgress, controller.signal); setFile(null); setMessage('Photo uploaded. It is being checked for review.'); await refresh(); }
    catch (cause) {
      let released = true;
      if (reservedId) { try { await managePhoto(profileId,reservedId,'remove'); } catch { released = false; } }
      await refresh().catch(() => undefined);
      setMessage('');
      const cancelled = cause instanceof Error && cause.name === 'AbortError';
      setError(cancelled
        ? released ? 'Upload cancelled. The reserved photo slot was released.' : 'Upload cancelled, but its reservation could not be released. Remove the photo from your list to free the slot.'
        : cause instanceof Error ? cause.message : 'Upload failed. Choose another photo or retry.');
    }
    finally { uploadController.current = null; setCanCancel(false); setBusy(false); }
  }
  async function remove(id: string) { setBusy(true); setError(''); try { await managePhoto(profileId,id,'remove'); setMessage('Photo removed.'); await refresh(); } catch(cause) { setError(cause instanceof Error ? cause.message : 'Could not remove photo.'); } finally { setBusy(false); } }
  async function manage(id:string, action:string) { setBusy(true); setError(''); try { await managePhoto(profileId,id,action); setMessage(action==='guest'?'Guest preview enabled after approval.':action==='private'?'Guest preview disabled.':'Photo order updated.'); await refresh(); } catch(cause) { setError(cause instanceof Error ? cause.message : 'Could not update photo.'); } finally { setBusy(false); } }
  const activeCount = photos.filter((photo) => !['REMOVED','FAILED','EXPIRED'].includes(photo.processing) && photo.moderation !== 'REJECTED').length;
  return <section className="mt-6 rounded-2xl border border-outline bg-surface p-5" aria-labelledby="profile-photos-title">
    <h2 id="profile-photos-title" className="font-serif text-section-title font-semibold">Profile photos</h2>
    <p className="mt-2 text-body text-muted">Choose up to five photos, including uploads awaiting review. Approved photos are visible to signed-in members; guest preview stays off unless you enable it for a photo.</p>
    {!loaded && <p className="mt-3 text-sm text-muted" role="status">Loading your photos…</p>}
    <p className="mt-1 text-caption text-muted">{activeCount} of 5 photo slots used</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{photos.filter((photo) => photo.processing !== 'REMOVED').map((photo) => <article key={photo.id} className="rounded-xl border border-outline p-3">
      {urls[photo.id] && <img className="aspect-square w-full rounded-lg object-cover" src={urls[photo.id]} alt="Your private profile photo" />}
      <p className="mt-2 text-body font-medium">{photo.processing === 'READY' ? (photo.moderation === 'APPROVED' ? 'Approved' : photo.moderation === 'REJECTED' ? 'Rejected' : 'Pending review') : photo.processing === 'FAILED' ? 'Upload needs attention' : photo.processing === 'EXPIRED' ? 'Upload expired' : 'Checking photo…'}</p>
      {photo.reason && <p className="mt-1 text-caption text-muted">{photo.reason}</p>}
      {photo.moderation === 'APPROVED' && <p className="mt-1 text-caption text-muted">{photo.guest ? 'Guest preview on' : 'Members only'}</p>}
      {photo.moderation === 'APPROVED' && <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void manage(photo.id,photo.guest?'private':'guest')} className="rounded-lg border border-outline px-3 py-2 text-sm">{photo.guest?'Disable guest preview':'Allow guest preview'}</button><button type="button" disabled={busy || photo.position===0} onClick={() => void manage(photo.id,'primary')} className="rounded-lg border border-outline px-3 py-2 text-sm">Set primary</button><button type="button" disabled={busy || photo.position===0} onClick={() => void manage(photo.id,'earlier')} className="rounded-lg border border-outline px-3 py-2 text-sm">Move earlier</button></div>}
      <button type="button" disabled={busy} onClick={() => void remove(photo.id)} className="mt-2 rounded-lg border border-outline px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary">Remove photo</button>
    </article>)}</div>
    {activeCount < 5 && <div className="mt-5 grid gap-3 rounded-xl bg-surface-soft p-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <div><p id="profile-photo-help" className="block text-sm font-semibold">Choose a JPEG, PNG or WebP (up to 5 MB)</p><div className="mt-2 flex flex-wrap items-center gap-3"><input id="profile-photo-file" className="peer sr-only" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="profile-photo-help profile-photo-filename" disabled={busy} onChange={(event) => { const next = event.target.files?.[0] ?? null; setError(next && (!allowed.includes(next.type) || next.size > 5_000_000) ? 'Choose a JPEG, PNG or WebP photo up to 5 MB.' : ''); setFile(next && allowed.includes(next.type) && next.size <= 5_000_000 ? next : null); }} /><label htmlFor="profile-photo-file" className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-primary bg-surface px-4 py-2 font-semibold text-primary transition-colors hover:bg-surface-soft peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:cursor-not-allowed peer-disabled:opacity-60"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5"><path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M3.5 11.5v4A1.5 1.5 0 005 17h10a1.5 1.5 0 001.5-1.5v-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>Choose photo</label><span id="profile-photo-filename" className="min-w-0 break-all text-sm text-muted">{file?.name ?? 'No photo selected'}</span></div>
        {preview && <img className="mt-3 size-28 rounded-lg object-cover" src={preview} alt="Private preview of the photo you selected" />}
        <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={guest} onChange={(event) => setGuest(event.target.checked)} />Allow guest preview after approval</label>
      </div><div>{busy && <p className="mb-2 text-sm" role="status">Uploading: {progress}%</p>}{canCancel && <button type="button" onClick={() => { setMessage('Cancelling upload…'); uploadController.current?.abort(); }} className="mb-2 block min-h-11 w-full rounded-lg border border-outline bg-surface px-4 py-2 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Cancel upload</button>}<button type="button" disabled={!file || busy} onClick={() => void submit()} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{busy ? 'Uploading…' : 'Submit for review'}</button></div>
    </div>}
    {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}{message && <p className="mt-3 text-sm text-primary" role="status" aria-live="polite">{message}</p>}
  </section>;
}
