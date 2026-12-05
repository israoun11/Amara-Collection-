import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Product, ProductList } from '@/lib/types';
import { useWishlist } from '@/context/Wishlist';
import { useMoney } from '@/lib/queries';
import { SafeImage } from '@/components/SafeImage';
import { QuickAdd } from '@/components/QuickAdd';
import { Button, EmptyState, ErrorState, Spinner } from '@/components/ui';

export default function Wishlist() {
  const wish = useWishlist();
  const money = useMoney();
  const [pick, setPick] = useState<Product | null>(null);
  const q = useQuery({ queryKey: ['wishlist-products', wish.ids], enabled: wish.ids.length > 0, queryFn: () => api<ProductList>('/products', { query: { ids: wish.ids, limit: 48 } }) });
  return (
    <div className="container-x py-12 md:py-20">
      <h1 className="text-[clamp(34px,4vw,60px)]">Wishlist</h1>
      {wish.ids.length === 0 ? (
        <EmptyState title="Your wishlist is empty" text="Save pieces you love and find them here." action={<Link to="/collections/all" className="link-line">Discover the collection</Link>} />
      ) : q.isLoading ? <Spinner /> : q.error ? <ErrorState message={(q.error as Error).message} retry={() => void q.refetch()} /> : (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">
          {q.data?.items.map((p) => (
            <article key={p.id}>
              <Link to={`/product/${p.slug}`}><SafeImage image={p.images[0]} ratio="3/4" alt={p.name} sizes="(min-width:1024px) 25vw, 50vw" /></Link>
              <div className="mt-4 flex justify-between text-sm"><span className="font-normal">{p.name}</span><span className="text-muted">{money(p.effectivePrice)}</span></div>
              <div className="mt-3 flex items-center gap-5"><Button variant="link" disabled={!p.inStock} onClick={() => setPick(p)}>{p.inStock ? 'Move to bag' : 'Sold out'}</Button><button className="text-xs text-muted underline hover:text-accent" onClick={() => wish.remove(p.id)}>Remove</button></div>
            </article>
          ))}
        </div>
      )}
      {pick && <QuickAdd product={pick} onClose={() => { setPick(null); }} />}
    </div>
  );
}
