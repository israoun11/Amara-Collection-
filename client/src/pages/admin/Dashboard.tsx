import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { useMoney } from '@/lib/queries';
import { formatDate } from '@/lib/format';
import { Badge, Card, PageHeader, Table } from '@/components/admin/common';
import { ErrorState, Spinner } from '@/components/ui';

type Dash = {
  stats: { orders: number; products: number; customers: number; subscribers: number; pendingOrders: number; revenue: number };
  recentOrders: Order[]; lowStock: { id: string; name: string; lowVariants: { color: string; size: string; stock: number }[] }[];
  activity: { id: string; message: string; actor?: string; createdAt: string }[];
};

export default function Dashboard() {
  const money = useMoney();
  const q = useQuery({ queryKey: ['admin-dashboard'], queryFn: () => api<Dash>('/admin/dashboard') });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState message={(q.error as Error)?.message ?? 'Failed to load'} retry={() => void q.refetch()} />;
  const { stats: s } = q.data;
  const cards: [string, string][] = [['Revenue (paid)', money(s.revenue)], ['Orders', String(s.orders)], ['Pending orders', String(s.pendingOrders)], ['Products', String(s.products)], ['Customers', String(s.customers)], ['Subscribers', String(s.subscribers)]];
  return (
    <>
      <PageHeader title="Overview" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">{cards.map(([l, v]) => <div key={l} className="border border-line p-5"><p className="eyebrow">{l}</p><p className="mt-2 font-serif text-2xl">{v}</p></div>)}</div>
      <div className="mt-8 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card title="Recent orders">
          {q.data.recentOrders.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : (
            <Table head={['Order', 'Date', 'Status', 'Total']}>{q.data.recentOrders.map((o) => (
              <tr key={o.id}><td><Link className="underline hover:text-accent" to={`/admin/orders/${o.id}`}>{o.orderNumber}</Link></td><td>{formatDate(o.createdAt)}</td><td><Badge value={o.status} /></td><td>{money(o.total)}</td></tr>
            ))}</Table>
          )}
        </Card>
        <Card title="Low stock">
          {q.data.lowStock.length === 0 ? <p className="text-sm text-muted">All products are well stocked.</p> : (
            <ul className="space-y-3 text-sm">{q.data.lowStock.map((p) => <li key={p.id}><Link className="underline hover:text-accent" to={`/admin/products/${p.id}`}>{p.name}</Link><p className="text-xs text-muted">{p.lowVariants.map((v) => `${v.color} ${v.size}: ${v.stock}`).join(' · ')}</p></li>)}</ul>
          )}
        </Card>
      </div>
      <Card title="Recent activity" className="mt-6">
        {q.data.activity.length === 0 ? <p className="text-sm text-muted">No activity yet.</p> : <ul className="space-y-2 text-sm">{q.data.activity.map((a) => <li key={a.id} className="flex justify-between gap-4"><span>{a.message}</span><span className="whitespace-nowrap text-muted">{formatDate(a.createdAt)}</span></li>)}</ul>}
      </Card>
    </>
  );
}
