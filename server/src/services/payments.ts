import Stripe from 'stripe';
import { Request, Response } from 'express';
import { clientOrigins, env, stripeConfigured } from '../config/env';
import { Order } from '../models/Order';
import { restoreStock } from './stock';
import { logActivity } from '../utils/helpers';

let client: Stripe | null = null;
const stripe = () => (client ??= new Stripe(env.STRIPE_SECRET_KEY as string));

/** Creates a hosted Stripe Checkout session. Card details never touch this server. */
export async function createCheckoutSession(order: any, currency: string, accessToken: string) {
  if (!stripeConfigured) throw new Error('Stripe is not configured');
  const origin = clientOrigins[0];
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    customer_email: order.contact.email,
    client_reference_id: order.orderNumber,
    metadata: { orderNumber: order.orderNumber },
    line_items: [
      ...order.items.map((i: any) => ({ quantity: i.quantity, price_data: { currency: currency.toLowerCase(), unit_amount: i.unitPrice, product_data: { name: `${i.name} (${i.color}, ${i.size})` } } })),
      ...(order.shippingTotal > 0 ? [{ quantity: 1, price_data: { currency: currency.toLowerCase(), unit_amount: order.shippingTotal, product_data: { name: 'Shipping' } } }] : []),
    ],
    success_url: `${origin}/order-confirmation/${order.orderNumber}?t=${accessToken}`,
    cancel_url: `${origin}/order-confirmation/${order.orderNumber}?t=${accessToken}&cancelled=1`,
  });
  order.paymentRef = session.id;
  await order.save();
  return session.url as string;
}

export async function stripeWebhook(req: Request, res: Response) {
  if (!stripeConfigured || !env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ message: 'Stripe webhook is not configured' });
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(req.body, req.headers['stripe-signature'] as string, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return res.status(400).json({ message: 'Invalid signature' });
  }
  const session = event.data.object as Stripe.Checkout.Session;
  const orderNumber = session.metadata?.orderNumber;
  const order = orderNumber ? await Order.findOne({ orderNumber }) : null;
  if (order) {
    if (event.type === 'checkout.session.completed' && order.paymentStatus !== 'paid') {
      order.paymentStatus = 'paid';
      if (order.status === 'pending') {
        order.status = 'confirmed';
        order.statusHistory.push({ status: 'confirmed', note: 'Payment received', by: 'stripe' } as any);
      }
      await order.save();
      await logActivity(`Payment received for ${order.orderNumber}`);
    }
    if (event.type === 'checkout.session.expired' && order.paymentStatus === 'pending') {
      order.paymentStatus = 'failed';
      order.status = 'cancelled';
      order.statusHistory.push({ status: 'cancelled', note: 'Payment session expired', by: 'stripe' } as any);
      if (!order.stockRestored) {
        await restoreStock(order.items as any);
        order.stockRestored = true;
      }
      await order.save();
    }
  }
  res.json({ received: true });
}
