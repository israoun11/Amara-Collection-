import { Router } from 'express';
import { z } from 'zod';
import { Category } from '../../models/Category';
import { Product } from '../../models/Product';
import { AppError, asyncHandler, escapeRegex, logActivity, slugify } from '../../utils/helpers';
import { assertMediaExist } from '../../services/media';
import * as S from '../../utils/serialize';

const router = Router();
const oid = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const imgIn = z.object({ media: oid.nullable().default(null), alt: z.string().max(240).default('') });
const int = z.number().int().min(0);

/* ----------------------------- Categories ----------------------------- */
const categoryBody = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().max(80).optional(),
  description: z.string().max(1000).default(''),
  image: imgIn.default({ media: null, alt: '' }),
  showOnHome: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

router.get('/categories', asyncHandler(async (_req, res) => {
  const [cats, counts] = await Promise.all([
    Category.find().sort({ sortOrder: 1, name: 1 }).populate(S.CATEGORY_POPULATE),
    Product.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ items: cats.map((c) => S.category(c, map.get(String(c._id)) ?? 0)) });
}));

router.post('/categories', asyncHandler(async (req, res) => {
  const b = categoryBody.parse(req.body);
  await assertMediaExist([b.image.media]);
  const c = await Category.create({ ...b, slug: slugify(b.slug || b.name) });
  await logActivity(`Category "${c.name}" created`, req.user!.email);
  res.status(201).json({ category: S.category(await c.populate(S.CATEGORY_POPULATE)) });
}));

router.put('/categories/:id', asyncHandler(async (req, res) => {
  const b = categoryBody.parse(req.body);
  await assertMediaExist([b.image.media]);
  const c = await Category.findById(req.params.id);
  if (!c) throw new AppError(404, 'Category not found');
  c.set({ ...b, slug: slugify(b.slug || b.name) });
  await c.save();
  await logActivity(`Category "${c.name}" updated`, req.user!.email);
  res.json({ category: S.category(await c.populate(S.CATEGORY_POPULATE)) });
}));

router.delete('/categories/:id', asyncHandler(async (req, res) => {
  const c = await Category.findById(req.params.id);
  if (!c) throw new AppError(404, 'Category not found');
  const n = await Product.countDocuments({ category: c._id });
  if (n > 0) throw new AppError(409, `This category still contains ${n} product(s). Move or delete them first.`);
  await c.deleteOne();
  await logActivity(`Category "${c.name}" deleted`, req.user!.email);
  res.json({ ok: true });
}));

/* ------------------------------ Products ------------------------------ */
const productBody = z.object({
  name: z.string().trim().min(1).max(140),
  slug: z.string().trim().max(100).optional(),
  description: z.string().max(4000).default(''),
  composition: z.string().max(600).default(''),
  care: z.string().max(600).default(''),
  category: oid,
  price: z.number().int().min(1, 'Price is required'),
  salePrice: int.nullable().default(null),
  colors: z.array(z.object({ name: z.string().trim().min(1).max(40), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/) })).min(1, 'Add at least one color').max(12),
  sizes: z.array(z.string().trim().min(1).max(20)).min(1, 'Add at least one size').max(14),
  variants: z.array(z.object({ color: z.string(), size: z.string(), stock: int })).default([]),
  images: z.array(imgIn).max(20).default([]),
  isPublished: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

function buildVariants(b: z.infer<typeof productBody>, slug: string) {
  const colorNames = new Set(b.colors.map((c) => c.name));
  const sizes = new Set(b.sizes);
  if (colorNames.size !== b.colors.length) throw new AppError(400, 'Color names must be unique');
  if (sizes.size !== b.sizes.length) throw new AppError(400, 'Sizes must be unique');
  for (const v of b.variants) if (!colorNames.has(v.color) || !sizes.has(v.size)) throw new AppError(400, `Stock row ${v.color}/${v.size} does not match the product colors and sizes`);
  const prefix = slug.replace(/-/g, '').slice(0, 10).toUpperCase();
  return b.colors.flatMap((c, ci) =>
    b.sizes.map((size) => ({
      sku: `AM-${prefix}-${ci + 1}-${size.toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
      color: c.name,
      size,
      stock: b.variants.find((v) => v.color === c.name && v.size === size)?.stock ?? 0,
    })),
  );
}

router.get('/products', asyncHandler(async (req, res) => {
  const q = z.object({ search: z.string().max(80).optional(), category: oid.optional(), status: z.enum(['published', 'draft']).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) }).parse(req.query);
  const f: Record<string, unknown> = {};
  if (q.search) f.name = { $regex: escapeRegex(q.search), $options: 'i' };
  if (q.category) f.category = q.category;
  if (q.status) f.isPublished = q.status === 'published';
  const [items, total] = await Promise.all([
    Product.find(f).sort({ sortOrder: 1, createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).populate(S.PRODUCT_POPULATE),
    Product.countDocuments(f),
  ]);
  res.json({ items: items.map(S.product), total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}));

router.get('/products/:id', asyncHandler(async (req, res) => {
  const p = await Product.findById(req.params.id).populate(S.PRODUCT_POPULATE);
  if (!p) throw new AppError(404, 'Product not found');
  res.json({ product: S.product(p) });
}));

router.post('/products', asyncHandler(async (req, res) => {
  const b = productBody.parse(req.body);
  if (b.salePrice != null && b.salePrice >= b.price) throw new AppError(400, 'Sale price must be lower than the regular price');
  if (!(await Category.exists({ _id: b.category }))) throw new AppError(400, 'Category not found');
  await assertMediaExist(b.images.map((i) => i.media));
  const slug = slugify(b.slug || b.name);
  const p = await Product.create({ ...b, slug, images: b.images.filter((i) => i.media), variants: buildVariants(b, slug) });
  await logActivity(`Product "${p.name}" created`, req.user!.email);
  res.status(201).json({ product: S.product(await p.populate(S.PRODUCT_POPULATE)) });
}));

router.put('/products/:id', asyncHandler(async (req, res) => {
  const b = productBody.parse(req.body);
  if (b.salePrice != null && b.salePrice >= b.price) throw new AppError(400, 'Sale price must be lower than the regular price');
  if (!(await Category.exists({ _id: b.category }))) throw new AppError(400, 'Category not found');
  await assertMediaExist(b.images.map((i) => i.media));
  const p = await Product.findById(req.params.id);
  if (!p) throw new AppError(404, 'Product not found');
  const slug = slugify(b.slug || b.name);
  p.set({ ...b, slug, images: b.images.filter((i) => i.media), variants: buildVariants(b, slug) });
  await p.save(); // save() runs the hook that recomputes effectivePrice and totalStock
  await logActivity(`Product "${p.name}" updated`, req.user!.email);
  res.json({ product: S.product(await p.populate(S.PRODUCT_POPULATE)) });
}));

router.patch('/products/:id', asyncHandler(async (req, res) => {
  const b = z.object({ isPublished: z.boolean().optional(), isFeatured: z.boolean().optional(), sortOrder: z.number().int().optional() }).parse(req.body);
  const p = await Product.findById(req.params.id);
  if (!p) throw new AppError(404, 'Product not found');
  p.set(b);
  await p.save();
  res.json({ product: S.product(await p.populate(S.PRODUCT_POPULATE)) });
}));

router.delete('/products/:id', asyncHandler(async (req, res) => {
  const p = await Product.findByIdAndDelete(req.params.id);
  if (!p) throw new AppError(404, 'Product not found');
  await logActivity(`Product "${p.name}" deleted`, req.user!.email);
  res.json({ ok: true });
}));

export default router;
