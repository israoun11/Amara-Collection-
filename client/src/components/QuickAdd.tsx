import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/lib/types';
import { cn } from '@/lib/format';
import { useCart } from '@/context/Cart';
import { useMoney } from '@/lib/queries';
import { Button, Modal, useToast } from './ui';
import { SafeImage } from './SafeImage';

export function stockFor(p: Product, color: string, size: string) {
  return p.variants.find((v) => v.color === color && v.size === size)?.stock ?? 0;
}

/** Colour + size picker shared by Quick Add, Quick View and "Move to bag". */
export function QuickAdd({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const cart = useCart();
  const money = useMoney();
  const toast = useToast();
  useEffect(() => {
    setColor(product?.colors[0]?.name ?? '');
    setSize('');
  }, [product]);
  if (!product) return null;
  const stock = size ? stockFor(product, color, size) : 0;
  const submit = () => {
    if (!size) return toast('Please select a size', 'error');
    cart.add({ productId: product.id, slug: product.slug, color, size, quantity: 1 });
    toast('Added to your bag');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={product.name} wide>
      <div className="grid gap-8 md:grid-cols-2">
        <SafeImage image={product.images[0]} ratio="3/4" sizes="(min-width:768px) 400px, 90vw" alt={product.name} />
        <div>
          <p className="mb-6 text-lg">
            {product.salePrice != null && <span className="mr-3 text-muted line-through">{money(product.price)}</span>}
            {money(product.effectivePrice)}
          </p>
          <p className="eyebrow mb-3">Color · {color}</p>
          <div className="mb-6 flex gap-2">
            {product.colors.map((c) => (
              <button key={c.name} aria-label={c.name} aria-pressed={c.name === color} onClick={() => { setColor(c.name); setSize(''); }} className={cn('h-7 w-7 rounded-full border border-line', c.name === color && 'outline outline-1 outline-offset-2 outline-ink')} style={{ background: c.hex }} />
            ))}
          </div>
          <p className="eyebrow mb-3">Size</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {product.sizes.map((s) => {
              const out = stockFor(product, color, s) === 0;
              return (
                <button key={s} disabled={out} aria-pressed={s === size} onClick={() => setSize(s)} className={cn('min-w-[44px] border px-3 py-2 text-xs', s === size ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink', out && 'text-muted/40 line-through')}>
                  {s}
                </button>
              );
            })}
          </div>
          {size && stock > 0 && stock <= 3 && <p className="text-xs text-accent">Only {stock} left</p>}
          <Button full className="mt-6" onClick={submit}>Add to bag</Button>
          <Link to={`/product/${product.slug}`} onClick={onClose} className="link-line mt-6 inline-block">Full details</Link>
        </div>
      </div>
    </Modal>
  );
}
