import { Router } from 'express';
import { z } from 'zod';
import { Order, ORDER_STATUSES, PAYMENT_STATUSES } from '../../models/Order';
import { User } from '../../models/User';
import { Product } from '../../models/Product';
import { ActivityLog, Subscriber } from '../../models/Activity';
import { AppError, asyncHandler, escapeRegex, logActivity } from '../../utils/helpers';
import { restoreStock } from '../../services/stock';

const router = Router();
const page = { page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) };

/* ------------------------------ Dashboard ------------------------------ */
router.get('/dashboard', asyncHandler(async (_req, res) => {
  const [orders, products, customers, subscribers, pending, revenueAgg, recentOrders, lowStock, activity] = await Promise.all([
    Order.countDocuments(),
    Product.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    Subscriber.countDocuments(),
    Order.countDocuments({ status: 'pending' }),
    Order.aggregate([{ $match: { paymentStatus: 'paid', status: { $ne: 'cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Order.find().sort({ createdAt: -1 }).limit(6),
    Product.find({ variants: { $elemMatch: { stock: { $lte: 3 } } } }).select('name slug variants').limit(10).lean(),
    ActivityLog.find().sort({ createdAt: -1 }).limit(10),
  ]);
  res.json({
    stats: { orders, products, customers, subscribers, pendingOrders: pending, revenue: revenueAgg[0]?.total ?? 0 },
    recentOrders: recentOrders.map((o) => o.toJSON()),
    lowStock: lowStock.map((p: any) => ({ id: String(p._id), name: p.name, slug: p.slug, lowVariants: p.variants.filter((v: any) => v.stock <= 3).map((v: any) => ({ color: v.color, size: v.size, stock: v.stock })) })),
    activity: activity.map((a) => a.toJSON()),
  });
}));

/* ------------------------------- Orders -------------------------------- */
router.get('/orders', asyncHandler(async (req, res) => {
  const q = z.object({ search: z.string().max(80).optional(), status: z.enum(ORDER_STATUSES).optional(), paymentStatus: z.enum(PAYMENT_STATUSES).optional(), ...page }).parse(req.query);
  const f: any = {};
  if (q.status) f.status = q.status;
  if (q.paymentStatus) f.paymentStatus = q.paymentStatus;
  if (q.search) {
    const r = { $regex: escapeRegex(q.search), $options: 'i' };
    f.$or = [{ orderNumber: r }, { 'contact.email': r }, { 'shippingAddress.lastName': r }, { 'shippingAddress.firstName': r }];
  }
  const [items, total] = await Promise.all([Order.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit), Order.countDocuments(f)]);
  res.json({ items: items.map((o) => o.toJSON()), total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}));

router.get('/orders/:id', asyncHandler(async (req, res) => {
  const o = await Order.findById(req.params.id);
  if (!o) throw new AppError(404, 'Order not found');
  const customer = o.user ? await User.findById(o.user).select('firstName lastName email phone') : null;
  res.json({ order: o.toJSON(), customer: customer?.toJSON() ?? null });
}));

router.patch('/orders/:id', asyncHandler(async (req, res) => {
  const b = z.object({
    status: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    note: z.string().max(300).optional(),
    tracking: z.object({ carrier: z.string().max(60), number: z.string().max(80) }).optional(),
  }).parse(req.body);
  const o = await Order.findById(req.params.id);
  if (!o) throw new AppError(404, 'Order not found');
  if (b.status && b.status !== o.status) {
    if (o.status === 'cancelled') throw new AppError(409, 'A cancelled order cannot be reopened. Ask the customer to place a new order.');
    if (b.status === 'cancelled' && !o.stockRestored) {
      await restoreStock(o.items as any);
      o.stockRestored = true;
    }
    o.status = b.status;
    o.statusHistory.push({ status: b.status, note: b.note ?? '', by: req.user!.email } as any);
  }
  if (b.paymentStatus) o.paymentStatus = b.paymentStatus;
  if (b.tracking) o.tracking = b.tracking as any;
  await o.save();
  await logActivity(`Order ${o.orderNumber} updated (${o.status}, payment ${o.paymentStatus})`, req.user!.email);
  res.json({ order: o.toJSON() });
}));

/* ------------------------------ Customers ------------------------------ */
router.get('/customers', asyncHandler(async (req, res) => {
  const q = z.object({ search: z.string().max(80).optional(), ...page }).parse(req.query);
  const f: any = {};
  if (q.search) {
    const r = { $regex: escapeRegex(q.search), $options: 'i' };
    f.$or = [{ email: r }, { firstName: r }, { lastName: r }];
  }
  const [users, total] = await Promise.all([User.find(f).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit), User.countDocuments(f)]);
  const stats = await Order.aggregate([{ $match: { user: { $in: users.map((u) => u._id) }, status: { $ne: 'cancelled' } } }, { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$total' } } }]);
  const map = new Map(stats.map((s) => [String(s._id), s]));
  res.json({
    items: users.map((u) => ({ ...u.toJSON(), addresses: undefined, orders: map.get(String(u._id))?.orders ?? 0, spent: map.get(String(u._id))?.spent ?? 0 })),
    total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)),
  });
}));

router.get('/customers/:id', asyncHandler(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) throw new AppError(404, 'Customer not found');
  const orders = await Order.find({ user: u._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ customer: u.toJSON(), orders: orders.map((o) => o.toJSON()) });
}));

router.patch('/customers/:id', asyncHandler(async (req, res) => {
  const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
  const u = await User.findById(req.params.id);
  if (!u) throw new AppError(404, 'Customer not found');
  if (u.role === 'admin') throw new AppError(403, 'Administrator accounts cannot be changed here');
  u.isActive = isActive;
  await u.save();
  await logActivity(`Customer ${u.email} ${isActive ? 'reactivated' : 'deactivated'}`, req.user!.email);
  res.json({ customer: u.toJSON() });
}));

export default router;
