import { Router } from 'express';
import { z } from 'zod';
import { Category } from '../models/Category';
import { Product } from '../models/Product';
import { AppError, asyncHandler, escapeRegex } from '../utils/helpers';
import * as S from '../utils/serialize';

const router = Router();
export const categoryRouter = Router();

const csv = z.string().optional().transform((v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : undefined));
const listQuery = z.object({
  category: z.string().optional(),
  sizes: csv,
  colors: csv,
  ids: csv,
  q: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  availability: z.enum(['in_stock', 'out_of_stock']).optional(),
  featured: z.enum(['true']).optional(),
  sort: z.enum(['featured', 'newest', 'price_asc', 'price_desc']).default('featured'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

/** A product is publicly visible only when published, priced, stocked with at least one variant, and in an active category. */
export async function publicBase(): Promise<Record<string, any>> {
  return { isPublished: true, price: { $gt: 0 }, 'variants.0': { $exists: true }, category: { $in: await S.activeCategoryIds() } };
}

const SORTS: Record<string, any> = {
  featured: { isFeatured: -1, sortOrder: 1, createdAt: -1 },
  newest: { createdAt: -1 },
  price_asc: { effectivePrice: 1 },
  price_desc: { effectivePrice: -1 },
};

categoryRouter.get('/', asyncHandler(async (req, res) => {
  const filter: any = { isActive: true };
  if (req.query.home === 'true') filter.showOnHome = true;
  const cats = await Category.find(filter).sort({ sortOrder: 1, name: 1 }).populate(S.CATEGORY_POPULATE);
  res.json({ items: cats.map((c) => S.category(c)) });
}));

categoryRouter.get('/:slug', asyncHandler(async (req, res) => {
  const cat = await Category.findOne({ slug: req.params.slug, isActive: true }).populate(S.CATEGORY_POPULATE);
  if (!cat) throw new AppError(404, 'Collection not found');
  res.json({ category: S.category(cat) });
}));

router.get('/', asyncHandler(async (req, res) => {
  const q = listQuery.parse(req.query);
  const base = await publicBase();
  let categoryDoc: any = null;
  if (q.category && q.category !== 'all') {
    categoryDoc = await Category.findOne({ slug: q.category, isActive: true }).populate(S.CATEGORY_POPULATE);
    if (!categoryDoc) throw new AppError(404, 'Collection not found');
    base.category = categoryDoc._id;
  }
  const facetBase = { ...base };
  if (q.ids) base._id = { $in: q.ids.filter((i) => /^[a-f\d]{24}$/i.test(i)) };
  if (q.featured) base.isFeatured = true;
  if (q.q) base.name = { $regex: escapeRegex(q.q), $options: 'i' };

  const match: any = { ...base };
  const variantMatch: any = {};
  if (q.sizes) variantMatch.size = { $in: q.sizes };
  if (q.colors) variantMatch.color = { $in: q.colors };
  if (q.sizes || q.colors) variantMatch.stock = { $gt: 0 };
  if (Object.keys(variantMatch).length) match.variants = { $elemMatch: variantMatch };
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    match.effectivePrice = { ...(q.minPrice !== undefined && { $gte: q.minPrice }), ...(q.maxPrice !== undefined && { $lte: q.maxPrice }) };
  }
  if (q.availability === 'in_stock') match.totalStock = { $gt: 0 };
  if (q.availability === 'out_of_stock') match.totalStock = 0;

  const [items, total, facetDocs] = await Promise.all([
    Product.find(match).sort(SORTS[q.sort]).skip((q.page - 1) * q.limit).limit(q.limit).populate(S.PRODUCT_POPULATE),
    Product.countDocuments(match),
    Product.find(facetBase).select('colors sizes effectivePrice').lean(),
  ]);
  const facetSource = facetDocs;
  const sizes = [...new Set(facetSource.flatMap((p: any) => p.sizes))];
  const colorMap = new Map<string, string>();
  facetSource.forEach((p: any) => p.colors.forEach((c: any) => colorMap.set(c.name, c.hex)));
  const prices = facetSource.map((p: any) => p.effectivePrice);
  res.json({
    items: items.map(S.product),
    total,
    page: q.page,
    pages: Math.max(1, Math.ceil(total / q.limit)),
    category: categoryDoc ? S.category(categoryDoc) : null,
    facets: {
      sizes,
      colors: [...colorMap].map(([name, hex]) => ({ name, hex })),
      minPrice: prices.length ? Math.min(...prices) : 0,
      maxPrice: prices.length ? Math.max(...prices) : 0,
    },
  });
}));

router.get('/:slug', asyncHandler(async (req, res) => {
  const base = await publicBase();
  const p = await Product.findOne({ ...base, slug: req.params.slug }).populate(S.PRODUCT_POPULATE);
  if (!p) throw new AppError(404, 'Product not found');
  const catId = (p.category as any)._id;
  let related = await Product.find({ ...base, _id: { $ne: p._id }, category: catId }).sort({ isFeatured: -1, createdAt: -1 }).limit(4).populate(S.PRODUCT_POPULATE);
  if (related.length < 4) {
    const more = await Product.find({ ...base, _id: { $nin: [p._id, ...related.map((r) => r._id)] } }).sort({ createdAt: -1 }).limit(4 - related.length).populate(S.PRODUCT_POPULATE);
    related = related.concat(more);
  }
  res.json({ product: S.product(p), related: related.map(S.product) });
}));

export default router;
