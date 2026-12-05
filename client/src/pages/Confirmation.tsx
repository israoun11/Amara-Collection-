import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { OrderView } from '@/components/OrderView';
import { EmptyState, ErrorState, Spinner } from '@/components/ui';

export default function Confirmation() {
  const { orderNumber = '' } = useParams();
  const [sp] = useSearchParams();
  const token = sp.get('t') ?? '';
  const q = useQuery({
    queryKey: ['order-confirmation', orderNumber],
    queryFn: () => (token ? api<{ order: Order }>('/orders/lookup', { query: { orderNumber, token } }) : api<{ order: Order }>(`/orders/mine/${orderNumber}`)),
    retry: false,
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <EmptyState title="Order not found" text="Use “Track an order” with your order number and email." action={<Link to="/track-order" className="link-line">Track an order</Link>} />;
  const o = q.data.order;
  const cancelled = sp.get('cancelled') === '1';
  return (
    <div className="container-x max-w-3xl py-14 md:py-24">
      <p className="eyebrow">Order confirmation</p>
      <h1 className="mt-3 text-[clamp(34px,4vw,56px)]">{cancelled || o.paymentStatus === 'failed' ? 'Payment not completed' : 'Thank you.'}</h1>
      <p className="mb-10 mt-4 text-sm text-muted">
        {cancelled ? 'Your payment was not completed. Your pieces are held for a short time; contact us to finish your order.'
          : o.paymentStatus === 'pending' ? 'We are waiting for your payment to be confirmed. This page will show the final status once received.'
          : `A confirmation will be sent to ${o.contact.email}. Keep your order number to track your delivery.`}
      </p>
      <OrderView order={o} />
      <div className="mt-12 flex gap-8"><Link to="/collections/all" className="link-line">Continue shopping</Link><Link to="/track-order" className="link-line">Track an order</Link></div>
    </div>
  );
}
