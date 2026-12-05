import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { Product } from '@/lib/types';
import { useMoney, useSettings } from '@/lib/queries';
import { useCart } from '@/context/Cart';
import { useWishlist } from '@/context/Wishlist';
import { cn } from '@/lib/format';
import { SafeImage } from '@/components/SafeImage';
import { ProductCard } from '@/components/ProductCard';
import { stockFor } from '@/components/QuickAdd';
import { Button, EmptyState, ErrorState, Modal, Spinner, useToast } from '@/components/ui';

function Zoomable({ image, alt, ratio, eager }: { image: Product['images'][number] | null; alt: string; ratio: string; eager?: boolean }) {
  const [zoom, setZoom] = useState(false);
  const [pos, setPos] = useState('50% 50%');
  return (
    <div
      style={{ ['--o' as any]: pos }}
      className={cn('overflow-hidden [&_img]:origin-[var(--o)]', image && (zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'))}
      onClick={() => image && setZoom((z) => !z)}
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPos(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`); }}
      onMouseLeave={() => setZoom(false)}
    >
      <SafeImage image={image} ratio={ratio} alt={alt} eager={eager} sizes="(min-width:1024px) 40vw, 100vw" widths={[600, 1000, 1600, 2200]} imgClassName={cn('transition-transform duration-300', zoom && 'scale-[2]')} />
    </div>
  );
}

export default function ProductPage() {
  const { slug = '' } = useParams();
  const { settings } = useSettings();
  const money = useMoney();
  const cart = useCart();
  const wish = useWishlist();
  const toast = useToast();
  const q = useQuery({ queryKey: ['product', slug], queryFn: () => api<{ product: Product; related: Product[] }>(`/products/${slug}`), retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2 });
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [guide, setGuide] = useState(false);
  const p = q.data?.product;
  useEffect(() => { if (p) { setColor(p.colors[0]?.name ?? ''); setSize(''); setQty(1); } }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isLoading) return <Spinner />;
  if (q.error instanceof ApiError && q.error.status === 404) return <EmptyState title="Piece not found" text="It may no longer be available." action={<Link to="/collections/all" className="link-line">Continue shopping</Link>} />;
  if (q.error || !p) return <ErrorState message={(q.error as Error)?.message ?? 'Unable to load this piece.'} retry={() => void q.refetch()} />;

  const stock = size ? stockFor(p, color, size) : 0;
  const wished = wish.has(p.id);
  const gallery = p.images.length ? p.images : [null, null];
  const add = () => {
    if (!size) return toast('Please select a size', 'error');
    if (stock < 1) return toast('This size is sold out', 'error');
    cart.add({ productId: p.id, slug: p.slug, color, size, quantity: Math.min(qty, stock) });
    toast('Added to your bag');
  };
  const acc = 'border-t border-line py-4 [&_summary]:cursor-pointer [&_summary]:text-[11px] [&_summary]:uppercase [&_summary]:tracking-nav';

  return (
    <div className="container-x py-8 md:py-14">
      <nav aria-label="Breadcrumb" className="eyebrow mb-8"><Link to="/collections/all" className="hover:text-ink">Women</Link> / <Link to={`/collections/${p.category.slug}`} className="hover:text-ink">{p.category.name}</Link></nav>
      <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-20">
        <div className="grid grid-cols-2 gap-2.5">
          {gallery.map((img, i) => (
            <div key={img?.mediaId ?? i} className={i === 0 ? 'col-span-2' : ''}>
              <Zoomable image={img} ratio={i === 0 ? '4/5' : '3/4'} alt={`${p.name}, view ${i + 1}`} eager={i === 0} />
            </div>
          ))}
        </div>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow">{p.category.name}</p>
          <h1 className="mt-2 text-[clamp(30px,3vw,44px)] leading-tight">{p.name}</h1>
          <p className="mt-3 text-lg">{p.salePrice != null && <span className="mr-3 text-muted line-through">{money(p.price)}</span>}{money(p.effectivePrice)}</p>
          {settings.taxRatePercent > 0 && <p className="text-xs text-muted">Includes {settings.taxRatePercent}% tax</p>}
          {p.description && <p className="mt-6 whitespace-pre-line text-sm text-muted">{p.description}</p>}

          <p className="eyebrow mb-3 mt-8">Color · {color}</p>
          <div className="flex gap-3">{p.colors.map((c) => <button key={c.name} aria-label={c.name} aria-pressed={c.name === color} onClick={() => { setColor(c.name); setSize(''); }} className={cn('h-8 w-8 rounded-full border border-line', c.name === color && 'outline outline-1 outline-offset-2 outline-ink')} style={{ background: c.hex }} />)}</div>

          <div className="mb-3 mt-8 flex items-center justify-between"><span className="eyebrow">Size</span><button className="text-xs underline hover:text-accent" onClick={() => setGuide(true)}>Size guide</button></div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Size">
            {p.sizes.map((s) => { const out = stockFor(p, color, s) === 0; return <button key={s} disabled={out} aria-pressed={s === size} onClick={() => setSize(s)} className={cn('min-w-[48px] border px-3 py-3 text-xs', s === size ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink', out && 'text-muted/40 line-through')}>{s}</button>; })}
          </div>
          {size && stock > 0 && stock <= 3 && <p className="mt-2 text-xs text-accent">Only {stock} left</p>}

          <div className="mt-8 flex items-center gap-4">
            <div className="inline-flex items-center border border-line"><button aria-label="Decrease quantity" className="h-12 w-11" onClick={() => setQty(Math.max(1, qty - 1))}>−</button><span className="w-8 text-center" aria-live="polite">{qty}</span><button aria-label="Increase quantity" className="h-12 w-11" onClick={() => setQty(Math.min(size ? Math.max(1, stock) : 10, qty + 1))}>+</button></div>
            <Button full disabled={!p.inStock} onClick={add}>{p.inStock ? 'Add to bag' : 'Sold out'}</Button>
          </div>
          <Button variant="outline" full className="mt-3" onClick={() => toast(wish.toggle(p.id) ? 'Saved to your wishlist' : 'Removed from your wishlist')}>{wished ? '♥ In your wishlist' : '♡ Add to wishlist'}</Button>

          <div className="mt-10">
            <details open className={acc}><summary>Composition &amp; care</summary><p className="mt-3 whitespace-pre-line text-sm text-muted">{[p.composition, p.care].filter(Boolean).join('\n') || 'Composition details will be published soon.'}</p></details>
            <details className={acc}><summary>Delivery</summary><p className="mt-3 text-sm text-muted">{settings.shippingMethods.length ? settings.shippingMethods.map((m) => `${m.label}${m.eta ? ` (${m.eta})` : ''}: ${m.fee ? money(m.fee) : 'complimentary'}`).join('. ') + '.' : 'Delivery options are shown at checkout.'}{settings.freeShippingThreshold > 0 && ` Complimentary shipping from ${money(settings.freeShippingThreshold)}.`}</p></details>
            <details className={cn(acc, 'border-b')}><summary>Returns</summary><p className="mt-3 whitespace-pre-line text-sm text-muted">{settings.policies.shippingReturns || 'Our returns policy will be published soon.'}</p></details>
          </div>
        </div>
      </div>

      {!!q.data?.related.length && (
        <section className="mt-28"><h2 className="mb-8 text-3xl">You may also like</h2><div className="grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">{q.data.related.map((r) => <ProductCard key={r.id} product={r} />)}</div></section>
      )}
      <Modal open={guide} onClose={() => setGuide(false)} title="Size guide"><p className="whitespace-pre-line text-sm text-muted">{settings.sizeGuide || 'The size guide has not been published yet. Please contact us if you need help choosing your size.'}</p></Modal>
    </div>
  );
}
