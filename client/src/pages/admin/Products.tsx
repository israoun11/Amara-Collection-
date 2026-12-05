import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Category, Paged, Product } from '@/lib/types';
import { useMoney } from '@/lib/queries';
import { Button, errMsg, Input, Select, Spinner, useToast } from '@/components/ui';
import { SafeImage } from '@/components/SafeImage';
import { Badge, PageHeader, Pagination, Table } from '@/components/admin/common';

export default function Products() {
  const qc = useQueryClient();
  const toast = useToast();
  const money = useMoney();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const cats = useQuery({ queryKey: ['admin-categories'], queryFn: () => api<{ items: Category[] }>('/admin/categories') });
  const q = useQuery({ queryKey: ['admin-products', page, search, category, status], queryFn: () => api<Paged<Product>>('/admin/products', { query: { page, search, category, status } }) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['admin-products'] }); void qc.invalidateQueries({ queryKey: ['products'] }); };
  const patch = useMutation({ mutationFn: (v: { id: string; body: Record<string, unknown> }) => api(`/admin/products/${v.id}`, { method: 'PATCH', body: v.body }), onSuccess: refresh, onError: (e) => toast(errMsg(e), 'error') });
  const del = useMutation({ mutationFn: (id: string) => api(`/admin/products/${id}`, { method: 'DELETE' }), onSuccess: () => { toast('Product deleted'); refresh(); }, onError: (e) => toast(errMsg(e), 'error') });

  return (
    <>
      <PageHeader title="Products"><Link to="/admin/products/new"><Button>New product</Button></Link></PageHeader>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Input placeholder="Search by name" aria-label="Search products" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option value="">All categories</option>{cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></Select>
      </div>
      {q.isLoading ? <Spinner /> : !q.data?.items.length ? <p className="text-sm text-muted">No products found.</p> : (
        <Table head={['', 'Product', 'Category', 'Price', 'Stock', 'Status', 'Featured', '']}>
          {q.data.items.map((p) => (
            <tr key={p.id}>
              <td className="w-16"><div className="w-12"><SafeImage image={p.images[0]} ratio="3/4" widths={[120, 240]} sizes="48px" /></div></td>
              <td><Link className="font-normal underline hover:text-accent" to={`/admin/products/${p.id}`}>{p.name}</Link>{p.isDemo && <span className="ml-2 text-xs text-muted">demo</span>}</td>
              <td>{p.category.name}</td>
              <td>{p.salePrice != null && <span className="mr-1 text-muted line-through">{money(p.price)}</span>}{money(p.effectivePrice)}</td>
              <td>{p.totalStock}</td>
              <td><button onClick={() => patch.mutate({ id: p.id, body: { isPublished: !p.isPublished } })} aria-label={p.isPublished ? 'Unpublish' : 'Publish'}><Badge value={p.isPublished ? 'published' : 'draft'} /></button></td>
              <td><input type="checkbox" aria-label={`Feature ${p.name}`} checked={p.isFeatured} onChange={() => patch.mutate({ id: p.id, body: { isFeatured: !p.isFeatured } })} /></td>
              <td><button className="underline hover:text-accent" onClick={() => window.confirm(`Delete “${p.name}”? This cannot be undone.`) && del.mutate(p.id)}>Delete</button></td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination page={page} pages={q.data?.pages ?? 1} onPage={setPage} />
    </>
  );
}
