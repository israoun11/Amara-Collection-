import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import { Login } from '@/pages/AuthPages';
import { AdminGuard } from '@/pages/admin/AdminLayout';
import { ToastProvider } from '@/components/ui';
import { AuthProvider } from '@/context/Auth';
import * as apiModule from '@/lib/api';

function wrap(ui: React.ReactNode, path = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider>{ui}</AuthProvider></ToastProvider></MemoryRouter></QueryClientProvider>,
  );
}
const unauthenticated = () => vi.spyOn(apiModule, 'api').mockImplementation(async (p: string) => { if (p === '/auth/me') throw new apiModule.ApiError(401, 'Authentication required'); return {} as any; });

describe('forms and guards', () => {
  afterEach(() => vi.restoreAllMocks());

  it('validates the login form before submitting', async () => {
    unauthenticated();
    wrap(<Routes><Route path="/login" element={<Login />} /></Routes>, '/login');
    await userEvent.click(await screen.findByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();
  });

  it('redirects anonymous visitors from /admin to the login page', async () => {
    unauthenticated();
    wrap(<Routes><Route path="/admin" element={<AdminGuard />} /><Route path="/login" element={<div>Login page</div>} /></Routes>, '/admin');
    await waitFor(() => expect(screen.getByText('Login page')).toBeInTheDocument());
  });

  it('shows access denied to signed-in customers', async () => {
    vi.spyOn(apiModule, 'api').mockImplementation(async (p: string) => (p === '/auth/me' ? { user: { id: '1', email: 'c@x.com', firstName: 'C', lastName: 'X', phone: '', role: 'customer', addresses: [] } } : ({} as any)));
    wrap(<Routes><Route path="/admin" element={<AdminGuard />} /></Routes>, '/admin');
    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
  });
});
