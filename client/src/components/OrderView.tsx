import type { Order } from '@/lib/types';
import { formatDate } from '@/lib/format';
import { useMoney } from '@/lib/queries';
import { SafeImage } from './SafeImage';

const label = (s: string) => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function OrderView({ order }: { order: Order }) {
  const money = useMoney();
  const a = order.shippingAddress;
  return (
    <div className="text-sm">
      <div className="grid gap-6 md:grid-cols-3">
        <div><p className="eyebrow">Order</p><p className="mt-1 font-normal">{order.orderNumber}</p><p className="text-muted">{formatDate(order.createdAt)}</p></div>
        <div><p className="eyebrow">Status</p><p className="mt-1 font-normal">{label(order.status)}</p>{order.tracking?.number && <p className="text-muted">{order.tracking.carrier} · {order.tracking.number}</p>}</div>
        <div><p className="eyebrow">Payment</p><p className="mt-1 font-normal">{label(order.paymentStatus)}</p><p className="text-muted">{order.paymentMethod === 'card' ? 'Card' : 'Pay on delivery'}</p></div>
      </div>
      <ul className="mt-8 border-t border-line">
        {order.items.map((i) => (
          <li key={i.id ?? i.sku} className="grid grid-cols-[72px_1fr_auto] items-center gap-4 border-b border-line py-4">
            <SafeImage image={i.image ? { url: i.image } : null} ratio="3/4" sizes="72px" widths={[160, 320]} alt={i.name} />
            <div><p className="font-normal">{i.name}</p><p className="text-muted">{i.color} · {i.size} · Qty {i.quantity}</p></div>
            <span>{money(i.unitPrice * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="ml-auto mt-6 max-w-xs space-y-1">
        <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
        <div className="flex justify-between"><span>Shipping ({order.shippingMethod?.label})</span><span>{order.shippingTotal ? money(order.shippingTotal) : 'Complimentary'}</span></div>
        <div className="flex justify-between border-t border-line pt-2 text-base font-normal"><span>Total</span><span>{money(order.total)}</span></div>
        {order.taxIncluded > 0 && <p className="text-xs text-muted">Includes {money(order.taxIncluded)} tax</p>}
      </div>
      <div className="mt-8"><p className="eyebrow">Shipping to</p><p className="mt-1 text-muted">{a.firstName} {a.lastName}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.postalCode} {a.city}, {a.country}</p></div>
      {!!order.statusHistory?.length && (
        <div className="mt-8"><p className="eyebrow mb-2">History</p><ol className="space-y-1 text-muted">{order.statusHistory.map((h, i) => <li key={i}>{formatDate(h.at)} · {label(h.status)}{h.note ? ` · ${h.note}` : ''}</li>)}</ol></div>
      )}
    </div>
  );
}
