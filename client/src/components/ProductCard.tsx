import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/lib/types';
import { useMoney } from '@/lib/queries';
import { useWishlist } from '@/context/Wishlist';
import { cn } from '@/lib/format';
import { SafeImage } from './SafeImage';
import { QuickAdd } from './QuickAdd';
import { useToast } from './ui';

export function ProductCard({ product, onRemoveFromWishlist, actionLabel = 'Quick add' }: { product: Product; onRemoveFromWishlist?: () => void; actionLabel?: string }) {
  const [open, setOpen] = useState(false);
  const money = useMoney();
  const wish = useWishlist();
  const toast = useToast();
  const wished = wish.has(product.id);
  const second = product.images[1];
  return (
    <article className="group">
      <div className="relative">
        <Link to={`/product/${product.slug}`} aria-label={product.name} className="block">
          <div className="relative">
            <SafeImage image={product.images[0]} ratio="3/4" alt={product.name} sizes="(min-width:1024px) 25vw, 50vw" />
            {second && <SafeImage image={second} ratio="3/4" alt="" sizes="(min-width:1024px) 25vw, 50vw" className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
          </div>
        </Link>
        <button
          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={wished}
          onClick={() => { const added = wish.toggle(product.id); toast(added ? 'Saved to your wishlist' : 'Removed from your wishlist'); if (!added) onRemoveFromWishlist?.(); }}
          className={cn('absolute right-3 top-3 flex h-9 w-9 items-center justify-center bg-white/90 text-lg transition-colors hover:text-accent', wished && 'text-accent')}
        >
          {wished ? '♥' : '♡'}
        </button>
        {!product.inStock && <span className="absolute left-3 top-3 bg-white px-2 py-1 text-[10px] uppercase tracking-nav">Sold out</span>}
      </div>
      <div className="mt-4 flex items-start justify-between gap-4 text-sm">
        <Link to={`/product/${product.slug}`} className="font-normal hover:text-accent">{product.name}</Link>
        <span className="whitespace-nowrap text-muted">
          {product.salePrice != null && <span className="mr-2 line-through">{money(product.price)}</span>}
          {money(product.effectivePrice)}
        </span>
      </div>
      <div className="mt-2 flex gap-1.5" aria-label="Available colors">
        {product.colors.map((c) => <span key={c.name} title={c.name} className="h-2.5 w-2.5 rounded-full border border-line" style={{ background: c.hex }} />)}
      </div>
      <div className="mt-3 flex gap-5">
        <button onClick={() => setOpen(true)} disabled={!product.inStock} className="border-b border-line pb-0.5 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-ink disabled:opacity-40">{actionLabel}</button>
      </div>
      {open && <QuickAdd product={product} onClose={() => setOpen(false)} />}
    </article>
  );
}
