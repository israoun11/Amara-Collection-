import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Order, Paged } from '@/lib/types';
import { useMoney } from '@/lib/queries';
import { formatDate } from '@/lib/format';
import { Button, errMsg, Input, Spinner, useToast } from '@/components/ui';
import { Badge, Card, PageHeader, Pagination, Table } from '@/components/admin/common';

type Customer = { id: string; email: string; firstName: string; lastName: string; phone: string; role: string; isActive: boolean; createdAt: string; orders?: number; spent?: number; addresses?: any[] };

export function CustomersList() {
  const money = useMoney();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: ['admin-customers', page, search], queryFn: () => api<Paged<Customer>>('/admin/customers', { query: { page, search } }) });
  return (
    <>
      <PageHeader title="Customers" />
      <div className="mb-6 max-w-md"><Input placeholder="Search by name or email" aria-label="Search customers" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      {q.isLoading ? <Spinner /> : !q.data?.items.length ? <p className="text-sm text-muted">No customers found.</p> : (
        <Table head={['Name', 'Email', 'Joined', 'Orders', 'Spent', 'Status']}>
          {q.data.items.map((c) => <tr key={c.id}><td><Link className="underline hover:text-accent" to={`/admin/customers/${c.id}`}>{c.firstName} {c.lastName}</Link>{c.role === 'admin' && <span className="ml-2 text-xs text-accent">admin</span>}</td><td>{c.email}</td><td>{formatDate(c.createdAt)}</td><td>{c.orders}</td><td>{money(c.spent ?? 0)}</td><td><Badge value={c.isActive ? 'active' : 'inactive'} /></td></tr>)}
        </Table>
      )}
      <Pagination page={page} pages={q.data?.pages ?? 1} onPage={setPage} />
    </>
  );
}

export function CustomerDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const money = useMoney();
  const q = useQuery({ queryKey: ['admin-customer', id], queryFn: () => api<{ customer: Customer; orders: Order[] }>(`/admin/customers/${id}`) });
  const toggle = useMutation({ mutationFn: (isActive: boolean) => api(`/admin/customers/${id}`, { method: 'PATCH', body: { isActive } }), onSuccess: () => { toast('Customer updated'); void qc.invalidateQueries({ queryKey: ['admin-customer', id] }); void qc.invalidateQueries({ queryKey: ['admin-customers'] }); }, onError: (e) => toast(errMsg(e), 'error') });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <p className="text-sm text-accent">{(q.error as Error)?.message ?? 'Customer not found'}</p>;
  const c = q.data.customer;
  return (
    <>
      <PageHeader title={`${c.firstName} ${c.lastName}`}><Link to="/admin/customers"><Button variant="outline">Back</Button></Link></PageHeader>
      <div className="grid gap-6 xl:grid-cols-[1fr_2fr]">
        <Card title="Account"><p className="text-sm">{c.email}<br />{c.phone || 'No phone'}<br />Joined {formatDate(c.createdAt)}</p><p className="mt-4"><Badge value={c.isActive ? 'active' : 'inactive'} /></p>
          {c.role !== 'admin' && <Button variant="outline" className="mt-5" disabled={toggle.isPending} onClick={() => window.confirm(c.isActive ? 'Deactivate this account? They will no longer be able to sign in.' : 'Reactivate this account?') && toggle.mutate(!c.isActive)}>{c.isActive ? 'Deactivate account' : 'Reactivate account'}</Button>}</Card>
        <Card title="Order history">{q.data.orders.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : <Table head={['Order', 'Date', 'Status', 'Total']}>{q.data.orders.map((o) => <tr key={o.id}><td><Link className="underline hover:text-accent" to={`/admin/orders/${o.id}`}>{o.orderNumber}</Link></td><td>{formatDate(o.createdAt)}</td><td><Badge value={o.status} /></td><td>{money(o.total)}</td></tr>)}</Table>}</Card>
      </div>
    </>
  );
}
