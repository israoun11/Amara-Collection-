import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { User } from '@/lib/types';
import { useToast } from '@/components/ui';

type AuthCtx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (b: { email: string; password: string; firstName: string; lastName: string; phone?: string }) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
};
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({
    queryKey: ['me'],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      try {
        return (await api<{ user: User }>('/auth/me')).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
  });
  const setUser = useCallback((u: User | null) => qc.setQueryData(['me'], u), [qc]);

  useEffect(() => {
    const h = () => {
      if (qc.getQueryData(['me'])) toast('Your session has expired. Please sign in again.', 'error');
      setUser(null);
    };
    window.addEventListener('amara:unauthorized', h);
    return () => window.removeEventListener('amara:unauthorized', h);
  }, [qc, setUser, toast]);

  const value = useMemo<AuthCtx>(
    () => ({
      user: q.data ?? null,
      loading: q.isLoading,
      login: async (email, password) => {
        const r = await api<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } });
        setUser(r.user);
        return r.user;
      },
      register: async (b) => {
        const r = await api<{ user: User }>('/auth/register', { method: 'POST', body: b });
        setUser(r.user);
        return r.user;
      },
      logout: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        setUser(null);
        qc.removeQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('admin') });
      },
      setUser,
    }),
    [q.data, q.isLoading, qc, setUser],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}
