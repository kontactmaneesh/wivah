import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSavedIds, removeShortlist, saveShortlist, ShortlistApiError } from './shortlists.api';

type ShortlistValue = {
  savedIds: ReadonlySet<string>;
  loadedIds: ReadonlySet<string>;
  busyIds: ReadonlySet<string>;
  error: string | null;
  load: (ids: string[], signal?: AbortSignal) => Promise<void>;
  toggle: (id: string) => Promise<boolean>;
  clearError: () => void;
};
const Context = createContext<ShortlistValue | null>(null);

export function ShortlistProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [savedIds, setSavedIds] = useState<ReadonlySet<string>>(new Set());
  const [loadedIds, setLoadedIds] = useState<ReadonlySet<string>>(new Set());
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (ids: string[], signal?: AbortSignal) => {
    if (!ids.length) return;
    setLoadedIds((current) => { const next = new Set(current); ids.forEach((id) => next.delete(id)); return next; });
    try {
      const result = await getSavedIds(ids, signal);
      if (signal?.aborted) return;
      setSavedIds((current) => {
        const next = new Set(current);
        ids.forEach((id) => next.delete(id));
        result.data.savedProfileIds.forEach((id) => next.add(id));
        return next;
      });
      setLoadedIds((current) => new Set([...current, ...ids]));
      setError(null);
    } catch (requestError) {
      if (signal?.aborted) return;
      if (requestError instanceof ShortlistApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError('Saved profiles could not be loaded. Try again.');
    }
  }, [navigate]);

  const toggle = useCallback(async (id: string) => {
    if (busyIds.has(id) || !loadedIds.has(id)) return false;
    setBusyIds((current) => new Set([...current, id]));
    try {
      if (savedIds.has(id)) await removeShortlist(id); else await saveShortlist(id);
      setSavedIds((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
      });
      setError(null);
      return true;
    } catch (requestError) {
      if (requestError instanceof ShortlistApiError && [401, 403].includes(requestError.status)) navigate('/login', { replace: true });
      else setError('Could not update your shortlist. Try again.');
      return false;
    } finally { setBusyIds((current) => { const next = new Set(current); next.delete(id); return next; }); }
  }, [busyIds, loadedIds, savedIds, navigate]);

  const value = useMemo(() => ({ savedIds, loadedIds, busyIds, error, load, toggle, clearError: () => setError(null) }), [savedIds, loadedIds, busyIds, error, load, toggle]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useShortlist() {
  const context = useContext(Context);
  if (!context) throw new Error('Shortlist controls need ShortlistProvider');
  return context;
}
