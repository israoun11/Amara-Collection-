import { Router } from 'express';
import { z } from 'zod';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Cart } from '../models/Cart';
import { getSettings } from '../models/Content';
import { AppError, asyncHandler, calcShipping, logActivity, newOrderNumber, randomToken, taxIncluded } from '../utils/helpers';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { trackLimiter } from '../middleware/limits';
import { addressSchemaZ } from './auth';
import { publicBase } from './catalog';
import { createCheckoutSession } from '../services/payments';
import { restoreStock } from '../services/stock';
import { stripeConfigured } from '../config/env';
import * as S from '../utils/serialize';

const router = Router();

const oid = z.string().regex(/^[a-f\d]{24}$/i);

const orderBody = z.object({
  items: z.array(z.object({
    productId: oid,
    color: z.string().max(40),
    size: z.string().max(20),
    quantity: z.number().int().min(1).max(10),
  })).min(1).max(30),
  contact: z.object({
    email: z.string().email().max(160),
    phone: z.string().trim().min(5).max(30),
  }),
  shippingAddress: addressSchemaZ.omit({ isDefault: true, label: true }),
  shippingMethodId: z.string().min(1),
  paymentMethod: z.enum(['pay_on_delivery', 'card']),
  note: z.string().trim().max(500).optional().default(''),
});

router.post('/', optionalAuth, asyncHandler(async (req, res) => {
  const b = orderBody.parse(req.body);
  const settings = await getSettings();

  const currency = settings.currency;
  if (!currency) {
    throw new AppError(500, 'Store currency is not configured');
  }

  if (b.paymentMethod === 'pay_on_delivery' && !settings.payOnDeliveryEnabled) {
    throw new AppError(400, 'Pay on delivery is not available');
  }

  if (b.paymentMethod === 'card' && !stripeConfigured) {
    throw new AppError(400, 'Card payment is not configured on this store');
  }

  const method = settings.shippingMethods.find((m) => m.id === b.shippingMethodId);
  if (!method) throw new AppError(400, 'Invalid shipping method');

  // Merge duplicate lines.
  const merged = new Map<string, (typeof b.items)[number]>();

  for (const i of b.items) {
    const k = `${i.productId}|${i.color}|${i.size}`;
    const cur = merged.get(k);
    merged.set(k, cur ? { ...cur, quantity: cur.quantity + i.quantity } : i);
  }

  const lines = [...merged.values()];
  const base = await publicBase();

  const products = await Product.find({
    ...base,
    _id: { $in: lines.map((l) => l.productId) },
  }).populate('images.media');

  const byId = new Map(products.map((p) => [String(p._id), p]));

  const orderItems = lines.map((l) => {
    const p = byId.get(l.productId);
    const v = p?.variants.find((x) => x.color === l.color && x.size === l.size);

    if (!p || !v) {
      throw new AppError(409, 'One or more pieces in your bag are no longer available');
    }

    if (v.stock < l.quantity) {
      throw new AppError(409, `Only ${v.stock} left of ${p.name} (${l.color}, ${l.size})`);
    }

    return {
      product: p._id,
      name: p.name,
      slug: p.slug,
      sku: v.sku,
      color: l.color,
      size: l.size,
      image: S.img(p.images[0])?.url,
      unitPrice: p.effectivePrice,
      quantity: l.quantity,
    };
  });

  // Reserve stock atomically per variant; roll back on any failure.
  const reserved: typeof orderItems = [];

  try {
    for (const it of orderItems) {
      const r = await Product.updateOne(
        {
          _id: it.product,
          variants: {
            $elemMatch: {
              sku: it.sku,
              stock: { $gte: it.quantity },
            },
          },
        },
        {
          $inc: {
            'variants.$.stock': -it.quantity,
            totalStock: -it.quantity,
          },
        },
      );

      if (r.modifiedCount !== 1) {
        throw new AppError(409, `${it.name} (${it.color}, ${it.size}) just sold out or has insufficient stock`);
      }

      reserved.push(it);
    }
  } catch (e) {
    await restoreStock(reserved);
    throw e;
  }

  const subtotal = orderItems.reduce((n, i) => n + i.unitPrice * i.quantity, 0);
  const shippingTotal = calcShipping(subtotal, method.fee, settings.freeShippingThreshold);
  const total = subtotal + shippingTotal;
  const accessToken = randomToken();
  const card = b.paymentMethod === 'card';

  let order;

  try {
    order = await Order.create({
      orderNumber: newOrderNumber(),
      accessToken,
      user: req.user?.id ?? null,
      contact: b.contact,
      items: orderItems,
      shippingAddress: b.shippingAddress,
      shippingMethod: {
        id: method.id,
        label: method.label,
        fee: shippingTotal,
      },
      note: b.note,
      currency: currency.code,
      subtotal,
      shippingTotal,
      taxIncluded: taxIncluded(total, settings.taxRatePercent),
      total,
      paymentMethod: b.paymentMethod,
      paymentStatus: card ? 'pending' : 'unpaid',
      status: 'pending',
      statusHistory: [{
        status: 'pending',
        note: 'Order placed',
        by: 'customer',
      }],
    });
  } catch (e) {
    await restoreStock(orderItems);
    throw e;
  }

  let checkoutUrl: string | undefined;

  if (card) {
    try {
      checkoutUrl = await createCheckoutSession(order, currency.code, accessToken);
    } catch (e) {
      await restoreStock(orderItems);
      await order.deleteOne();
      console.error('Stripe session failed', e);

      throw new AppError(
        502,
        'Card payment could not be started. Please try again or choose another method.',
      );
    }
  }

  if (req.user) {
    await Cart.deleteOne({ user: req.user.id });
  }

  await logActivity(`New order ${order.orderNumber}`);

  res.status(201).json({
    order: order.toJSON(),
    accessToken,
    checkoutUrl,
  });
}));

router.get('/mine', requireAuth, asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user!.id })
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({ items: orders.map((o) => o.toJSON()) });
}));

router.get('/mine/:orderNumber', requireAuth, asyncHandler(async (req, res) => {
  const o = await Order.findOne({
    user: req.user!.id,
    orderNumber: req.params.orderNumber,
  });

  if (!o) throw new AppError(404, 'Order not found');

  res.json({ order: o.toJSON() });
}));

router.get('/lookup', trackLimiter, asyncHandler(async (req, res) => {
  const { orderNumber, token } = z.object({
    orderNumber: z.string().min(5).max(40),
    token: z.string().min(10).max(100),
  }).parse(req.query);

  const o = await Order.findOne({ orderNumber }).select('+accessToken');

  if (!o || o.accessToken !== token) {
    throw new AppError(404, 'Order not found');
  }

  res.json({ order: o.toJSON() });
}));

router.post('/track', trackLimiter, asyncHandler(async (req, res) => {
  const b = z.object({
    orderNumber: z.string().min(5).max(40),
    email: z.string().email(),
  }).parse(req.body);

  const o = await Order.findOne({
    orderNumber: b.orderNumber.trim().toUpperCase(),
    'contact.email': b.email.toLowerCase(),
  });

  if (!o) {
    throw new AppError(404, 'We could not find an order with those details');
  }

  res.json({ order: o.toJSON() });
}));

export default router;