import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { ProductList } from '@/lib/types';
import { useCategories, useMoney, useSettings } from '@/lib/queries';
import { cn, toMinor } from '@/lib/format';
import { ProductCard } from '@/components/ProductCard';
import { Button, EmptyState, ErrorState, Modal, Select, Spinner } from '@/components/ui';

const SORTS = [['featured', 'Featured'], ['newest', 'Newest'], ['price_asc', 'Price: Low to High'], ['price_desc', 'Price: High to Low']] as const;

export default function Collection({ mode = 'collection' }: { mode?: 'collection' | 'search' }) {
  const { slug = 'all' } = useParams();
  const [sp, setSp] = useSearchParams();
  const [filters, setFilters] = useState(false);
  const { data: cats = [] } = useCategories();
  const { settings } = useSettings();
  const money = useMoney();
  const category = mode === 'search' ? 'all' : slug;
  const q = mode === 'search' ? sp.get('q') ?? '' : undefined;

  const params = {
    category, q, sort: sp.get('sort') ?? 'featured', sizes: sp.get('sizes') ?? undefined, colors: sp.get('colors') ?? undefined,
    availability: sp.get('availability') ?? undefined,
    minPrice: sp.get('min') ? toMinor(sp.get('min')!, settings.currency.decimals) : undefined,
    maxPrice: sp.get('max') ? toMinor(sp.get('max')!, settings.currency.decimals) : undefined,
  };
  const query = useInfiniteQuery({
    queryKey: ['products', params],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<ProductList>('/products', { query: { ...params, page: pageParam, limit: 12 } }),
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  });

  const first = query.data?.pages[0];
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const set = (k: string, v?: string) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); };
  const toggleCsv = (k: string, v: string) => { const cur = (sp.get(k) ?? '').split(',').filter(Boolean); set(k, (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(',')); };
  const active = ['sizes', 'colors', 'availability', 'min', 'max'].filter((k) => sp.get(k)).length;
  const title = mode === 'search' ? `Results for “${q}”` : category === 'all' ? 'All pieces' : first?.category?.name ?? cats.find((c) => c.slug === category)?.name ?? '';

  if (query.error instanceof ApiError && query.error.status === 404) return <EmptyState title="Collection not found" action={<Link to="/collections/all" className="link-line">View all pieces</Link>} />;

  return (
    <div className="container-x py-12 md:py-20">
      <header className="mb-10">
        <h1 className="text-[clamp(34px,4vw,60px)]">{title}</h1>
        {first?.category?.description && <p className="mt-3 max-w-xl text-muted">{first.category.description}</p>}
        {mode === 'collection' && (
          <nav aria-label="Categories" className="mt-8 flex flex-wrap gap-x-7 gap-y-2">
            {[{ slug: 'all', name: 'All' }, ...cats].map((c) => (
              <Link key={c.slug} to={`/collections/${c.slug}`} className={cn('nav-link border-b pb-0.5', c.slug === category ? 'border-ink' : 'border-transparent text-muted hover:text-ink')}>{c.name}</Link>
            ))}
          </nav>
        )}
      </header>

      <div className="flex items-center justify-between border-y border-line py-4">
        <button className="nav-link" onClick={() => setFilters(true)}>Filter{active ? ` (${active})` : ''}</button>
        <span className="text-sm text-muted" aria-live="polite">{first ? `${first.total} ${first.total === 1 ? 'piece' : 'pieces'}` : ''}</span>
        <label className="flex items-center gap-3"><span className="sr-only">Sort by</span><Select value={sp.get('sort') ?? 'featured'} onChange={(e) => set('sort', e.target.value === 'featured' ? undefined : e.target.value)} className="w-auto border-0 py-0 text-xs uppercase tracking-nav">{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></label>
      </div>

      <div className="mt-10">
        {query.isLoading ? <Spinner /> : query.error ? <ErrorState message={(query.error as Error).message} retry={() => void query.refetch()} /> : items.length === 0 ? (
          <EmptyState title={active || q ? 'No pieces match' : 'This collection is being prepared'} text={active ? 'Try removing some filters.' : 'New pieces will appear here soon.'} action={active ? <Button variant="outline" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Clear filters</Button> : undefined} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">{items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
            {query.hasNextPage && <div className="mt-16 text-center"><Button variant="outline" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button></div>}
          </>
        )}
      </div>

      <Modal open={filters} onClose={() => setFilters(false)} title="Filter" side>
        <div className="flex-1 space-y-8">
          <div><p className="eyebrow mb-3">Size</p><div className="flex flex-wrap gap-2">{(first?.facets.sizes ?? []).map((s) => { const on = (sp.get('sizes') ?? '').split(',').includes(s); return <button key={s} aria-pressed={on} onClick={() => toggleCsv('sizes', s)} className={cn('min-w-[44px] border px-3 py-2 text-xs', on ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink')}>{s}</button>; })}</div></div>
          <div><p className="eyebrow mb-3">Color</p><div className="flex flex-wrap gap-3">{(first?.facets.colors ?? []).map((c) => { const on = (sp.get('colors') ?? '').split(',').includes(c.name); return <button key={c.name} aria-label={c.name} aria-pressed={on} title={c.name} onClick={() => toggleCsv('colors', c.name)} className={cn('h-7 w-7 rounded-full border border-line', on && 'outline outline-1 outline-offset-2 outline-ink')} style={{ background: c.hex }} />; })}</div></div>
          <div>
            <p className="eyebrow mb-3">Price ({settings.currency.code})</p>
            <div className="flex items-center gap-3">
              <input aria-label="Minimum price" inputMode="decimal" placeholder={first && first.facets.maxPrice ? String(first.facets.minPrice / 10 ** settings.currency.decimals) : 'Min'} defaultValue={sp.get('min') ?? ''} onBlur={(e) => set('min', e.target.value.trim() || undefined)} className="w-full border-b border-ink/60 py-2 text-sm outline-none focus:border-accent" />
              <span>–</span>
              <input aria-label="Maximum price" inputMode="decimal" placeholder={first && first.facets.maxPrice ? money(first.facets.maxPrice) : 'Max'} defaultValue={sp.get('max') ?? ''} onBlur={(e) => set('max', e.target.value.trim() || undefined)} className="w-full border-b border-ink/60 py-2 text-sm outline-none focus:border-accent" />
            </div>
          </div>
          <div>
            <p className="eyebrow mb-3">Availability</p>
            {[['', 'All'], ['in_stock', 'In stock'], ['out_of_stock', 'Sold out']].map(([v, l]) => (
              <label key={v} className="flex items-center gap-3 py-1.5 text-sm"><input type="radio" name="availability" checked={(sp.get('availability') ?? '') === v} onChange={() => set('availability', v || undefined)} /> {l}</label>
            ))}
          </div>
        </div>
        <div className="mt-8 flex gap-3">
          <Button variant="outline" full onClick={() => { const n = new URLSearchParams(); if (sp.get('sort')) n.set('sort', sp.get('sort')!); setSp(n, { replace: true }); }}>Clear</Button>
          <Button full onClick={() => setFilters(false)}>Show {first?.total ?? ''} pieces</Button>
        </div>
      </Modal>
    </div>
  );
}
