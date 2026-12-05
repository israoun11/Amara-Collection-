import { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '@/lib/api';
import type { Address, Order, User } from '@/lib/types';
import { useAuth } from '@/context/Auth';
import { useMoney } from '@/lib/queries';
import { formatDate, cn } from '@/lib/format';
import { OrderView } from '@/components/OrderView';
import { Button, EmptyState, errMsg, Field, Input, Spinner, useToast } from '@/components/ui';

export default function Account() {
  const { user, loading, logout } = useAuth();
  const nav = useNavigate();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login?next=/account" replace />;
  const tab = ({ isActive }: { isActive: boolean }) => cn('nav-link block border-b py-3', isActive ? 'border-ink' : 'border-line text-muted hover:text-ink');
  return (
    <div className="container-x py-12 md:py-20">
      <h1 className="text-[clamp(34px,4vw,56px)]">My account</h1>
      <p className="mt-2 text-sm text-muted">{user.firstName} {user.lastName} · {user.email}</p>
      <div className="mt-10 grid gap-10 md:grid-cols-[220px_1fr] md:gap-20">
        <nav aria-label="Account">
          <NavLink to="/account" end className={tab}>Profile</NavLink>
          <NavLink to="/account/addresses" className={tab}>Addresses</NavLink>
          <NavLink to="/account/orders" className={tab}>Orders</NavLink>
          {user.role === 'admin' && <Link to="/admin" className="nav-link block border-b border-line py-3 text-accent">Admin dashboard</Link>}
          <button className="nav-link mt-4 text-muted hover:text-ink" onClick={async () => { await logout(); nav('/'); }}>Sign out</button>
        </nav>
        <Routes>
          <Route index element={<Profile user={user} />} />
          <Route path="addresses" element={<Addresses user={user} />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:orderNumber" element={<OrderDetail />} />
        </Routes>
      </div>
    </div>
  );
}

const profileSchema = z.object({ firstName: z.string().trim().min(1, 'Required'), lastName: z.string().trim().min(1, 'Required'), phone: z.string().max(30).optional() });
const pwSchema = z.object({ currentPassword: z.string().min(1, 'Required'), newPassword: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number') });

function Profile({ user }: { user: User }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const p = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: { firstName: user.firstName, lastName: user.lastName, phone: user.phone } });
  const w = useForm<z.infer<typeof pwSchema>>({ resolver: zodResolver(pwSchema) });
  return (
    <div className="max-w-lg space-y-14">
      <form onSubmit={p.handleSubmit(async (v) => { try { setUser((await api<{ user: User }>('/auth/me', { method: 'PATCH', body: { ...v, phone: v.phone ?? '' } })).user); toast('Profile updated'); } catch (e) { toast(errMsg(e), 'error'); } })} className="space-y-6" noValidate>
        <h2 className="text-2xl">Profile</h2>
        <div className="grid grid-cols-2 gap-5"><Field label="First name" error={p.formState.errors.firstName?.message}><Input {...p.register('firstName')} /></Field><Field label="Last name" error={p.formState.errors.lastName?.message}><Input {...p.register('lastName')} /></Field></div>
        <Field label="Phone"><Input type="tel" {...p.register('phone')} /></Field>
        <Button type="submit" disabled={p.formState.isSubmitting}>Save changes</Button>
      </form>
      <form onSubmit={w.handleSubmit(async (v) => { try { await api('/auth/password', { method: 'PATCH', body: v }); w.reset(); toast('Password changed'); } catch (e) { toast(errMsg(e), 'error'); } })} className="space-y-6" noValidate>
        <h2 className="text-2xl">Change password</h2>
        <Field label="Current password" error={w.formState.errors.currentPassword?.message}><Input type="password" autoComplete="current-password" {...w.register('currentPassword')} /></Field>
        <Field label="New password" error={w.formState.errors.newPassword?.message}><Input type="password" autoComplete="new-password" {...w.register('newPassword')} /></Field>
        <Button type="submit" variant="outline" disabled={w.formState.isSubmitting}>Update password</Button>
      </form>
    </div>
  );
}

const addrSchema = z.object({
  label: z.string().max(40).optional(), firstName: z.string().trim().min(1, 'Required'), lastName: z.string().trim().min(1, 'Required'),
  line1: z.string().trim().min(1, 'Required'), line2: z.string().optional(), city: z.string().trim().min(1, 'Required'),
  postalCode: z.string().trim().min(1, 'Required'), country: z.string().trim().min(1, 'Required'), phone: z.string().optional(), isDefault: z.boolean().optional(),
});

function Addresses({ user }: { user: User }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const f = useForm<z.infer<typeof addrSchema>>({ resolver: zodResolver(addrSchema) });
  const open = (a: Address | 'new') => { setEditing(a); f.reset(a === 'new' ? { isDefault: user.addresses.length === 0 } : { ...a }); };
  const save = f.handleSubmit(async (v) => {
    try {
      const r = editing === 'new' ? await api<{ user: User }>('/auth/addresses', { method: 'POST', body: v }) : await api<{ user: User }>(`/auth/addresses/${(editing as Address).id}`, { method: 'PUT', body: v });
      setUser(r.user); setEditing(null); toast('Address saved');
    } catch (e) { toast(errMsg(e), 'error'); }
  });
  const del = async (id: string) => {
    if (!window.confirm('Delete this address?')) return;
    try { setUser((await api<{ user: User }>(`/auth/addresses/${id}`, { method: 'DELETE' })).user); } catch (e) { toast(errMsg(e), 'error'); }
  };
  return (
    <div className="max-w-2xl">
      <div className="mb-6 flex items-center justify-between"><h2 className="text-2xl">Addresses</h2>{!editing && <Button variant="outline" onClick={() => open('new')}>Add address</Button>}</div>
      {editing ? (
        <form onSubmit={save} noValidate className="grid gap-5 sm:grid-cols-2">
          <Field label="Label (e.g. Home)" className="sm:col-span-2"><Input {...f.register('label')} /></Field>
          <Field label="First name" error={f.formState.errors.firstName?.message}><Input {...f.register('firstName')} /></Field>
          <Field label="Last name" error={f.formState.errors.lastName?.message}><Input {...f.register('lastName')} /></Field>
          <Field label="Address" error={f.formState.errors.line1?.message} className="sm:col-span-2"><Input {...f.register('line1')} /></Field>
          <Field label="Apartment, suite" className="sm:col-span-2"><Input {...f.register('line2')} /></Field>
          <Field label="City" error={f.formState.errors.city?.message}><Input {...f.register('city')} /></Field>
          <Field label="Postal code" error={f.formState.errors.postalCode?.message}><Input {...f.register('postalCode')} /></Field>
          <Field label="Country" error={f.formState.errors.country?.message}><Input {...f.register('country')} /></Field>
          <Field label="Phone"><Input type="tel" {...f.register('phone')} /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" {...f.register('isDefault')} /> Use as my default address</label>
          <div className="flex gap-3 sm:col-span-2"><Button type="submit" disabled={f.formState.isSubmitting}>Save</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
        </form>
      ) : user.addresses.length === 0 ? <p className="text-sm text-muted">No saved addresses yet.</p> : (
        <ul className="grid gap-4 sm:grid-cols-2">{user.addresses.map((a) => (
          <li key={a.id} className="border border-line p-5 text-sm">
            <p className="font-normal">{a.label || 'Address'}{a.isDefault && <span className="ml-2 text-xs text-accent">Default</span>}</p>
            <p className="mt-2 text-muted">{a.firstName} {a.lastName}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.postalCode} {a.city}<br />{a.country}</p>
            <div className="mt-4 flex gap-5"><button className="underline hover:text-accent" onClick={() => open(a)}>Edit</button><button className="underline hover:text-accent" onClick={() => void del(a.id)}>Delete</button></div>
          </li>
        ))}</ul>
      )}
    </div>
  );
}

function Orders() {
  const money = useMoney();
  const q = useQuery({ queryKey: ['my-orders'], queryFn: () => api<{ items: Order[] }>('/orders/mine') });
  if (q.isLoading) return <Spinner />;
  if (!q.data?.items.length) return <EmptyState title="No orders yet" action={<Link to="/collections/all" className="link-line">Discover the collection</Link>} />;
  return (
    <div><h2 className="mb-6 text-2xl">Orders</h2>
      <ul>{q.data.items.map((o) => (
        <li key={o.id}><Link to={`/account/orders/${o.orderNumber}`} className="grid grid-cols-[1fr_auto] gap-2 border-t border-line py-5 text-sm hover:text-accent sm:grid-cols-4">
          <span className="font-normal">{o.orderNumber}</span><span className="text-muted">{formatDate(o.createdAt)}</span><span className="capitalize">{o.status}</span><span className="text-right">{money(o.total)}</span>
        </Link></li>
      ))}</ul>
    </div>
  );
}

function OrderDetail() {
  const { orderNumber = '' } = useParams();
  const q = useQuery({ queryKey: ['my-order', orderNumber], queryFn: () => api<{ order: Order }>(`/orders/mine/${orderNumber}`), retry: false });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <EmptyState title="Order not found" action={<Link to="/account/orders" className="link-line">Back to orders</Link>} />;
  return <div><Link to="/account/orders" className="link-line mb-8 inline-block">← All orders</Link><OrderView order={q.data.order} /></div>;
}
