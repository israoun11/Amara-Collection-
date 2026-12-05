import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from './Auth';

const KEY = 'amara.wishlist';
const load = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

type Ctx = { ids: string[]; has: (id: string) => boolean; toggle: (id: string) => boolean; remove: (id: string) => void };
const WishCtx = createContext<Ctx | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<string[]>(load);
  const [syncedId, setSyncedId] = useState<string | null>(null);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage unavailable */ }
  }, [ids]);

  useEffect(() => {
    if (!user) { setSyncedId(null); return; }
    let live = true;
    api<{ ids: string[] }>('/wishlist')
      .then((r) => live && setIds((cur) => [...new Set([...cur, ...r.ids])]))
      .catch(() => undefined)
      .finally(() => live && setSyncedId(user.id));
    return () => { live = false; };
  }, [user]);

  useEffect(() => {
    if (!user || syncedId !== user.id) return;
    const t = setTimeout(() => api('/wishlist', { method: 'PUT', body: { ids } }).catch(() => undefined), 600);
    return () => clearTimeout(t);
  }, [ids, user, syncedId]);

  const toggle = useCallback(
    (id: string) => {
      const added = !ids.includes(id);
      setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
      return added;
    },
    [ids],
  );
  const remove = useCallback((id: string) => setIds((cur) => cur.filter((x) => x !== id)), []);
  const value = useMemo(() => ({ ids, has: (id: string) => ids.includes(id), toggle, remove }), [ids, toggle, remove]);
  return <WishCtx.Provider value={value}>{children}</WishCtx.Provider>;
}

export function useWishlist() {
  const c = useContext(WishCtx);
  if (!c) throw new Error('useWishlist must be used inside WishlistProvider');
  return c;
}
