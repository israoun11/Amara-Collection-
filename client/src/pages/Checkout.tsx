import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { useCart } from '@/context/Cart';
import { useAuth } from '@/context/Auth';
import { useMoney, useSettings } from '@/lib/queries';
import { SafeImage } from '@/components/SafeImage';
import { Button, EmptyState, errMsg, Field, Input, Spinner } from '@/components/ui';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  phone: z.string().trim().min(5, 'Enter a phone number').max(30),
  firstName: z.string().trim().min(1, 'Required'),
  lastName: z.string().trim().min(1, 'Required'),
  line1: z.string().trim().min(1, 'Required'),
  line2: z.string().optional(),
  city: z.string().trim().min(1, 'Required'),
  postalCode: z.string().trim().min(1, 'Required'),
  country: z.string().trim().min(1, 'Required'),
  shippingMethodId: z.string().min(1, 'Choose a delivery method'),
  paymentMethod: z.enum(['pay_on_delivery', 'card'], { errorMap: () => ({ message: 'Choose a payment method' }) }),
  note: z.string().max(500).optional(),
});
type Form = z.infer<typeof schema>;

export default function Checkout() {
  const cart = useCart();
  const { user } = useAuth();
  const { settings, loaded } = useSettings();
  const money = useMoney();
  const nav = useNavigate();
  const [error, setError] = useState('');
  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { country: '', shippingMethodId: '' } });
  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isSubmitting } } = form;

  useEffect(() => {
    if (!user) return;
    const a = user.addresses.find((x) => x.isDefault) ?? user.addresses[0];
    reset({ email: user.email, phone: user.phone || a?.phone || '', firstName: a?.firstName ?? user.firstName, lastName: a?.lastName ?? user.lastName, line1: a?.line1 ?? '', line2: a?.line2 ?? '', city: a?.city ?? '', postalCode: a?.postalCode ?? '', country: a?.country ?? '', shippingMethodId: '', paymentMethod: undefined, note: '' });
  }, [user, reset]);
  useEffect(() => { if (settings.shippingMethods.length && !watch('shippingMethodId')) setValue('shippingMethodId', settings.shippingMethods[0].id); }, [settings.shippingMethods, setValue, watch]);

  const methodId = watch('shippingMethodId');
  const method = settings.shippingMethods.find((m) => m.id === methodId);
  const shipping = useMemo(() => (!method ? 0 : settings.freeShippingThreshold > 0 && cart.subtotal >= settings.freeShippingThreshold ? 0 : method.fee), [method, settings.freeShippingThreshold, cart.subtotal]);
  const total = cart.subtotal + shipping;
  const payOptions = [settings.payments.payOnDelivery && { id: 'pay_on_delivery', label: 'Pay on delivery' }, settings.payments.card && { id: 'card', label: 'Card (secure payment page)' }].filter(Boolean) as { id: string; label: string }[];

  if (!loaded) return <Spinner />;
  if (!cart.items.length) return <EmptyState title="Your bag is empty" action={<Link to="/collections/all" className="link-line">Continue shopping</Link>} />;

  const onSubmit = handleSubmit(async (v) => {
    setError('');
    try {
      const r = await api<{ order: Order; accessToken: string; checkoutUrl?: string }>('/orders', {
        method: 'POST',
        body: {
          items: cart.items.map(({ productId, color, size, quantity }) => ({ productId, color, size, quantity })),
          contact: { email: v.email, phone: v.phone }, shippingMethodId: v.shippingMethodId, paymentMethod: v.paymentMethod, note: v.note ?? '',
          shippingAddress: { firstName: v.firstName, lastName: v.lastName, line1: v.line1, line2: v.line2 ?? '', city: v.city, postalCode: v.postalCode, country: v.country, phone: v.phone },
        },
      });
      cart.clear();
      if (r.checkoutUrl) window.location.href = r.checkoutUrl;
      else nav(`/order-confirmation/${r.order.orderNumber}?t=${r.accessToken}`, { replace: true });
    } catch (e) {
      setError(errMsg(e));
    }
  });

  return (
    <div className="container-x py-12 md:py-20">
      <h1 className="mb-10 text-[clamp(34px,4vw,56px)]">Checkout</h1>
      <form onSubmit={onSubmit} noValidate className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-24">
        <div className="space-y-10">
          {!user && <p className="text-sm text-muted">Have an account? <Link to="/login?next=/checkout" className="underline hover:text-accent">Sign in</Link> to use your saved addresses.</p>}
          <fieldset className="space-y-5"><legend className="mb-4 text-2xl">Contact</legend>
            <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" {...register('email')} /></Field>
            <Field label="Phone" error={errors.phone?.message}><Input type="tel" autoComplete="tel" {...register('phone')} /></Field>
          </fieldset>
          <fieldset className="grid gap-5 sm:grid-cols-2"><legend className="mb-4 text-2xl">Shipping address</legend>
            <Field label="First name" error={errors.firstName?.message}><Input autoComplete="given-name" {...register('firstName')} /></Field>
            <Field label="Last name" error={errors.lastName?.message}><Input autoComplete="family-name" {...register('lastName')} /></Field>
            <Field label="Address" error={errors.line1?.message} className="sm:col-span-2"><Input autoComplete="address-line1" {...register('line1')} /></Field>
            <Field label="Apartment, suite (optional)" className="sm:col-span-2"><Input autoComplete="address-line2" {...register('line2')} /></Field>
            <Field label="City" error={errors.city?.message}><Input autoComplete="address-level2" {...register('city')} /></Field>
            <Field label="Postal code" error={errors.postalCode?.message}><Input autoComplete="postal-code" {...register('postalCode')} /></Field>
            <Field label="Country" error={errors.country?.message} className="sm:col-span-2"><Input autoComplete="country-name" {...register('country')} /></Field>
          </fieldset>
          <fieldset><legend className="mb-4 text-2xl">Delivery</legend>
            {settings.shippingMethods.length === 0 && <p className="text-sm text-accent">Delivery methods have not been configured yet.</p>}
            {settings.shippingMethods.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center justify-between border border-line p-4 text-sm has-[:checked]:border-ink">
                <span className="flex items-center gap-3"><input type="radio" value={m.id} {...register('shippingMethodId')} /> {m.label}{m.eta && <span className="text-muted">· {m.eta}</span>}</span>
                <span>{settings.freeShippingThreshold > 0 && cart.subtotal >= settings.freeShippingThreshold ? 'Complimentary' : m.fee ? money(m.fee) : 'Complimentary'}</span>
              </label>
            ))}
          </fieldset>
          <fieldset><legend className="mb-4 text-2xl">Payment</legend>
            {payOptions.length === 0 ? <p role="alert" className="border border-line p-4 text-sm text-accent">No payment method is available yet. The store owner needs to enable one in the admin settings.</p> : payOptions.map((o) => (
              <label key={o.id} className="flex cursor-pointer items-center gap-3 border border-line p-4 text-sm has-[:checked]:border-ink"><input type="radio" value={o.id} {...register('paymentMethod')} /> {o.label}</label>
            ))}
            {errors.paymentMethod && <p role="alert" className="mt-2 text-xs text-accent">{errors.paymentMethod.message}</p>}
            <p className="mt-3 text-xs text-muted">Card details are never collected on this site.</p>
          </fieldset>
          <Field label="Order note (optional)"><Input {...register('note')} /></Field>
        </div>

        <aside className="h-fit border border-line p-6 lg:sticky lg:top-24" aria-label="Order summary">
          <h2 className="mb-5 text-2xl">Order summary</h2>
          <ul>{cart.lines.map((l) => (
            <li key={l.key} className="grid grid-cols-[64px_1fr_auto] gap-4 border-b border-line py-4 text-sm"><SafeImage image={l.image} ratio="3/4" sizes="64px" widths={[160, 320]} alt={l.name} /><div><p className="font-normal">{l.name}</p><p className="text-muted">{l.color} · {l.size} · Qty {l.quantity}</p>{l.issue && <p className="text-xs text-accent">{l.issue === 'low_stock' ? `Only ${l.stock} available` : 'Unavailable'}</p>}</div><span>{money(l.unitPrice * l.quantity)}</span></li>
          ))}</ul>
          <div className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(cart.subtotal)}</span></div>
            <div className="flex justify-between"><span>Shipping</span><span>{shipping ? money(shipping) : 'Complimentary'}</span></div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-normal"><span>Total</span><span>{money(total)}</span></div>
          </div>
          {cart.hasIssues && <Button type="button" variant="outline" full className="mt-5" onClick={cart.fixBag}>Update my bag</Button>}
          {error && <p role="alert" className="mt-4 text-sm text-accent">{error}</p>}
          <Button type="submit" full className="mt-5" disabled={isSubmitting || cart.hasIssues || payOptions.length === 0 || settings.shippingMethods.length === 0}>{isSubmitting ? 'Placing order…' : 'Place order'}</Button>
        </aside>
      </form>
    </div>
  );
}
