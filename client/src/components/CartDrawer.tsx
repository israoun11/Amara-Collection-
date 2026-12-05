import { useNavigate } from 'react-router-dom';
import { useCart } from '@/context/Cart';
import { useMoney, useSettings } from '@/lib/queries';
import { Button, Modal, Spinner } from './ui';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const cart = useCart();
  const money = useMoney();
  const { settings } = useSettings();
  const nav = useNavigate();
  const threshold = settings.freeShippingThreshold;
  return (
    <Modal open={cart.isOpen} onClose={cart.close} title="Shopping bag" side>
      {cart.items.length === 0 ? (
        <p className="py-10 text-sm text-muted">Your bag is empty.</p>
      ) : cart.loading && !cart.lines.length ? (
        <Spinner />
      ) : (
        <>
          <ul className="flex-1">
            {cart.lines.map((l) => (
              <li key={l.key} className="grid grid-cols-[88px_1fr] gap-4 border-t border-line py-5">
                <SafeImage image={l.image} ratio="3/4" alt={l.name} sizes="88px" widths={[200, 400]} />
                <div className="text-sm">
                  <div className="flex justify-between gap-3"><span className="font-normal">{l.name}</span><span>{money(l.unitPrice * l.quantity)}</span></div>
                  <p className="text-muted">{l.color} · {l.size}</p>
                  {l.issue && (
                    <p role="alert" className="mt-1 text-xs text-accent">
                      {l.issue === 'low_stock' ? `Only ${l.stock} available` : l.issue === 'out_of_stock' ? 'Currently sold out' : 'No longer available'}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-4">
                    <div className="inline-flex items-center border border-line">
                      <button aria-label="Decrease quantity" className="h-8 w-8" onClick={() => cart.setQty(l.key, l.quantity - 1)}>−</button>
                      <span className="w-8 text-center" aria-live="polite">{l.quantity}</span>
                      <button aria-label="Increase quantity" className="h-8 w-8" onClick={() => cart.setQty(l.key, l.quantity + 1)}>+</button>
                    </div>
                    <button className="text-xs text-muted underline hover:text-accent" onClick={() => cart.remove(l.key)}>Remove</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-line pt-5 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(cart.subtotal)}</span></div>
            <p className="mt-1 text-xs text-muted">
              {threshold > 0 ? (cart.subtotal >= threshold ? 'Complimentary shipping applied.' : `Complimentary shipping from ${money(threshold)}.`) : 'Shipping is calculated at checkout.'}
            </p>
            {cart.hasIssues && <Button variant="outline" full className="mt-4" onClick={cart.fixBag}>Update my bag</Button>}
            <Button full className="mt-4" disabled={cart.hasIssues} onClick={() => { cart.close(); nav('/checkout'); }}>Checkout</Button>
          </div>
        </>
      )}
    </Modal>
  );
}
