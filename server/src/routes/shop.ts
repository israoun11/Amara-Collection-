import { Router } from 'express';
import { z } from 'zod';
import { Cart, Wishlist } from '../models/Cart';
import { Product } from '../models/Product';
import { asyncHandler } from '../utils/helpers';
import { requireAuth } from '../middleware/auth';
import { publicBase } from './catalog';
import * as S from '../utils/serialize';

export const cartRouter = Router();
export const wishlistRouter = Router();

const oid = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const itemsSchema = z.array(z.object({ productId: oid, color: z.string().max(40), size: z.string().max(20), quantity: z.number().int().min(1).max(10) })).max(30);

/** Re-prices and validates a bag against live catalogue data (stock, availability, current price). */
cartRouter.post('/validate', asyncHandler(async (req, res) => {
  const { items } = z.object({ items: itemsSchema }).parse(req.body);
  const base = await publicBase();
  const products = await Product.find({ ...base, _id: { $in: items.map((i) => i.productId) } }).populate('images.media');
  const byId = new Map(products.map((p) => [String(p._id), p]));
  let subtotal = 0;
  const lines = items.map((i) => {
    const p = byId.get(i.productId);
    const key = `${i.productId}|${i.color}|${i.size}`;
    const variant = p?.variants.find((v) => v.color === i.color && v.size === i.size);
    const image = p ? S.img(p.images[0]) : null;
    const line = {
      key, productId: i.productId, slug: p?.slug ?? '', name: p?.name ?? 'Unavailable piece', image, color: i.color, size: i.size,
      unitPrice: p?.effectivePrice ?? 0, quantity: i.quantity, stock: variant?.stock ?? 0,
      issue: null as null | 'unavailable' | 'out_of_stock' | 'low_stock',
    };
    if (!p || !variant) line.issue = 'unavailable';
    else if (variant.stock === 0) line.issue = 'out_of_stock';
    else if (i.quantity > variant.stock) line.issue = 'low_stock';
    if (!line.issue) subtotal += line.unitPrice * line.quantity;
    return line;
  });
  res.json({ lines, subtotal, hasIssues: lines.some((l) => l.issue) });
}));

cartRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user!.id }).populate('items.product', 'slug');
  const items = (cart?.items ?? []).filter((i: any) => i.product).map((i: any) => ({ productId: String(i.product._id), slug: i.product.slug, color: i.color, size: i.size, quantity: i.quantity }));
  res.json({ items });
}));

cartRouter.put('/', requireAuth, asyncHandler(async (req, res) => {
  const { items } = z.object({ items: itemsSchema }).parse(req.body);
  await Cart.findOneAndUpdate({ user: req.user!.id }, { items: items.map((i) => ({ product: i.productId, color: i.color, size: i.size, quantity: i.quantity })) }, { upsert: true });
  res.json({ ok: true });
}));

wishlistRouter.get('/', requireAuth, asyncHandler(async (req, res) => {
  const w = await Wishlist.findOne({ user: req.user!.id });
  res.json({ ids: (w?.products ?? []).map(String) });
}));

wishlistRouter.put('/', requireAuth, asyncHandler(async (req, res) => {
  const { ids } = z.object({ ids: z.array(oid).max(200) }).parse(req.body);
  await Wishlist.findOneAndUpdate({ user: req.user!.id }, { products: ids }, { upsert: true });
  res.json({ ok: true });
}));
