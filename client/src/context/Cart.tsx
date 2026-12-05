import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CartLine } from '@/lib/types';
import { useAuth } from './Auth';

export type CartItem = { productId: string; slug: string; color: string; size: string; quantity: number };
const KEY = 'amara.cart';
const keyOf = (i: Pick<CartItem, 'productId' | 'color' | 'size'>) => `${i.productId}|${i.color}|${i.size}`;

function load(): CartItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((i) => i && i.productId && i.size && i.quantity > 0) : [];
  } catch {
    return [];
  }
}
export function mergeItems(a: CartItem[], b: CartItem[]) {
  const m = new Map<string, CartItem>();
  [...a, ...b].forEach((i) => {
    const cur = m.get(keyOf(i));
    m.set(keyOf(i), cur ? { ...cur, quantity: Math.min(10, Math.max(cur.quantity, i.quantity)) } : i);
  });
  return [...m.values()];
}

type CartCtx = {
  items: CartItem[]; lines: CartLine[]; subtotal: number; hasIssues: boolean; count: number; loading: boolean;
  isOpen: boolean; open: () => void; close: () => void;
  add: (i: CartItem) => void; setQty: (key: string, q: number) => void; remove: (key: string) => void; clear: () => void; fixBag: () => void;
};
const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>(load);
  const [isOpen, setOpen] = useState(false);
  const [syncedId, setSyncedId] = useState<string | null>(null);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage unavailable */ }
  }, [items]);

  // Merge the saved server bag with the local bag once per login, then keep the server copy in sync.
  useEffect(() => {
    if (!user) { setSyncedId(null); return; }
    let live = true;
    api<{ items: CartItem[] }>('/cart')
      .then((r) => live && setItems((cur) => mergeItems(cur, r.items)))
      .catch(() => undefined)
      .finally(() => live && setSyncedId(user.id));
    return () => { live = false; };
  }, [user]);

  useEffect(() => {
    if (!user || syncedId !== user.id) return;
    const t = setTimeout(() => {
      api('/cart', { method: 'PUT', body: { items: items.map(({ productId, color, size, quantity }) => ({ productId, color, size, quantity })) } }).catch(() => undefined);
    }, 600);
    return () => clearTimeout(t);
  }, [items, user, syncedId]);

  const validate = useQuery({
    queryKey: ['cart', items],
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
    queryFn: () => api<{ lines: CartLine[]; subtotal: number; hasIssues: boolean }>('/cart/validate', { method: 'POST', body: { items: items.map(({ productId, color, size, quantity }) => ({ productId, color, size, quantity })) } }),
  });
  const lines = items.length ? validate.data?.lines ?? [] : [];

  const add = useCallback((i: CartItem) => {
    setItems((cur) => {
      const k = keyOf(i);
      const f = cur.find((c) => keyOf(c) === k);
      return f ? cur.map((c) => (keyOf(c) === k ? { ...c, quantity: Math.min(10, c.quantity + i.quantity) } : c)) : [...cur, i];
    });
    setOpen(true);
  }, []);
  const setQty = useCallback((k: string, q: number) => setItems((cur) => (q < 1 ? cur.filter((c) => keyOf(c) !== k) : cur.map((c) => (keyOf(c) === k ? { ...c, quantity: Math.min(10, q) } : c)))), []);
  const remove = useCallback((k: string) => setItems((cur) => cur.filter((c) => keyOf(c) !== k)), []);
  const clear = useCallback(() => setItems([]), []);
  const fixBag = useCallback(() => {
    setItems((cur) =>
      cur.flatMap((c) => {
        const l = lines.find((x) => x.key === keyOf(c));
        if (!l?.issue) return [c];
        if (l.issue === 'low_stock') return [{ ...c, quantity: l.stock }];
        return [];
      }),
    );
  }, [lines]);

  const value = useMemo<CartCtx>(
    () => ({
      items, lines, subtotal: items.length ? validate.data?.subtotal ?? 0 : 0, hasIssues: items.length ? validate.data?.hasIssues ?? false : false,
      count: items.reduce((n, i) => n + i.quantity, 0), loading: validate.isFetching && !validate.data,
      isOpen, open: () => setOpen(true), close: () => setOpen(false), add, setQty, remove, clear, fixBag,
    }),
    [items, lines, validate.data, validate.isFetching, isOpen, add, setQty, remove, clear, fixBag],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart must be used inside CartProvider');
  return c;
}
