import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { ORDER_STATUSES, PAYMENT_STATUSES, type Order } from '@/lib/types';
import type { Paged } from '@/lib/types';
import { useMoney } from '@/lib/queries';
import { formatDate } from '@/lib/format';
import { OrderView } from '@/components/OrderView';
import { Button, errMsg, Field, Input, Select, Spinner, useToast } from '@/components/ui';
import { Badge, Card, PageHeader, Pagination, Table } from '@/components/admin/common';

export function OrdersList() {
  const money = useMoney();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPayment] = useState('');
  const q = useQuery({ queryKey: ['admin-orders', page, search, status, paymentStatus], queryFn: () => api<Paged<Order>>('/admin/orders', { query: { page, search, status, paymentStatus } }) });
  return (
    <>
      <PageHeader title="Orders" />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Input placeholder="Order number, name or email" aria-label="Search orders" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Select aria-label="Order status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
        <Select aria-label="Payment status" value={paymentStatus} onChange={(e) => { setPayment(e.target.value); setPage(1); }}><option value="">All payments</option>{PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
      </div>
      {q.isLoading ? <Spinner /> : !q.data?.items.length ? <p className="text-sm text-muted">No orders found.</p> : (
        <Table head={['Order', 'Date', 'Customer', 'Status', 'Payment', 'Total']}>
          {q.data.items.map((o) => (
            <tr key={o.id}><td><Link className="underline hover:text-accent" to={`/admin/orders/${o.id}`}>{o.orderNumber}</Link></td><td>{formatDate(o.createdAt)}</td><td>{o.shippingAddress.firstName} {o.shippingAddress.lastName}<br /><span className="text-xs text-muted">{o.contact.email}</span></td><td><Badge value={o.status} /></td><td><Badge value={o.paymentStatus} /></td><td>{money(o.total)}</td></tr>
          ))}
        </Table>
      )}
      <Pagination page={page} pages={q.data?.pages ?? 1} onPage={setPage} />
    </>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['admin-order', id], queryFn: () => api<{ order: Order; customer: { id: string; firstName: string; lastName: string; email: string } | null }>(`/admin/orders/${id}`) });
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [note, setNote] = useState('');
  const [carrier, setCarrier] = useState('');
  const [number, setNumber] = useState('');
  useEffect(() => { const o = q.data?.order; if (o) { setStatus(o.status); setPayment(o.paymentStatus); setCarrier(o.tracking?.carrier ?? ''); setNumber(o.tracking?.number ?? ''); } }, [q.data]);
  const save = useMutation({
    mutationFn: () => api(`/admin/orders/${id}`, { method: 'PATCH', body: { status, paymentStatus: payment, note: note || undefined, tracking: { carrier, number } } }),
    onSuccess: () => { toast('Order updated'); setNote(''); void qc.invalidateQueries({ queryKey: ['admin-order', id] }); void qc.invalidateQueries({ queryKey: ['admin-orders'] }); void qc.invalidateQueries({ queryKey: ['admin-dashboard'] }); },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <p className="text-sm text-accent">{(q.error as Error)?.message ?? 'Order not found'}</p>;
  const o = q.data.order;
  return (
    <>
      <PageHeader title={`Order ${o.orderNumber}`}><Link to="/admin/orders"><Button variant="outline">Back</Button></Link></PageHeader>
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card><OrderView order={o} /></Card>
        <div className="space-y-6">
          <Card title="Manage">
            <div className="space-y-5">
              <Field label="Order status"><Select value={status} onChange={(e) => setStatus(e.target.value)} disabled={o.status === 'cancelled'}>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
              <Field label="Payment status"><Select value={payment} onChange={(e) => setPayment(e.target.value)}>{PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
              <Field label="Carrier"><Input value={carrier} onChange={(e) => setCarrier(e.target.value)} /></Field>
              <Field label="Tracking number"><Input value={number} onChange={(e) => setNumber(e.target.value)} /></Field>
              <Field label="Note for history (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <Button full onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save changes'}</Button>
              {status === 'cancelled' && o.status !== 'cancelled' && <p className="text-xs text-muted">Cancelling returns the pieces to stock and cannot be undone.</p>}
            </div>
          </Card>
          <Card title="Customer"><p className="text-sm">{o.shippingAddress.firstName} {o.shippingAddress.lastName}<br />{o.contact.email}<br />{o.contact.phone}</p>{q.data.customer ? <Link className="link-line mt-4 inline-block" to={`/admin/customers/${q.data.customer.id}`}>View customer</Link> : <p className="mt-3 text-xs text-muted">Guest checkout</p>}{o.note && <p className="mt-4 text-sm text-muted">Note: {o.note}</p>}</Card>
        </div>
      </div>
    </>
  );
}
