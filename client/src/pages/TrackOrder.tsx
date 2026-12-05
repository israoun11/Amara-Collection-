import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { OrderView } from '@/components/OrderView';
import { Button, errMsg, Field, Input } from '@/components/ui';

const schema = z.object({ orderNumber: z.string().trim().min(5, 'Enter your order number'), email: z.string().email('Enter a valid email') });

export default function TrackOrder() {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const submit = handleSubmit(async (v) => {
    setError(''); setOrder(null);
    try { setOrder((await api<{ order: Order }>('/orders/track', { method: 'POST', body: v })).order); } catch (e) { setError(errMsg(e)); }
  });
  return (
    <div className="container-x max-w-3xl py-14 md:py-24">
      <h1 className="text-[clamp(34px,4vw,56px)]">Track an order</h1>
      <form onSubmit={submit} noValidate className="mt-10 grid gap-6 sm:grid-cols-2">
        <Field label="Order number" error={errors.orderNumber?.message}><Input placeholder="AM-000000-XXXXX" {...register('orderNumber')} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" {...register('email')} /></Field>
        <div className="sm:col-span-2"><Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Searching…' : 'Track'}</Button></div>
      </form>
      {error && <p role="alert" className="mt-6 text-sm text-accent">{error}</p>}
      {order && <div className="mt-12"><OrderView order={order} /></div>}
    </div>
  );
}
