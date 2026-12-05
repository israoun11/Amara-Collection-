import { Category } from '../models/Category';
import { HOME_IMAGE_PATHS } from '../models/Content';

export type ApiImage = { mediaId: string; url: string; alt: string; width?: number; height?: number } | null;

export function img(ref: any): ApiImage {
  const m = ref?.media;
  if (!m || !m.url) return null;
  return { mediaId: String(m._id ?? m.id), url: m.url, alt: ref.alt || m.alt || '', width: m.width, height: m.height };
}

export const PRODUCT_POPULATE = [{ path: 'images.media' }, { path: 'category', select: 'name slug' }];
export const CATEGORY_POPULATE = [{ path: 'image.media' }];
export const HOME_POPULATE = HOME_IMAGE_PATHS.map((p) => ({ path: `${p}.media` }));

export function product(p: any) {
  const o = typeof p.toObject === 'function' ? p.toObject() : p;
  const cat = o.category && o.category.name ? { id: String(o.category._id), name: o.category.name, slug: o.category.slug } : { id: String(o.category), name: '', slug: '' };
  return {
    id: String(o._id),
    name: o.name,
    slug: o.slug,
    description: o.description,
    composition: o.composition,
    care: o.care,
    category: cat,
    price: o.price,
    salePrice: o.salePrice ?? null,
    effectivePrice: o.effectivePrice,
    colors: o.colors,
    sizes: o.sizes,
    variants: o.variants,
    totalStock: o.totalStock,
    inStock: o.totalStock > 0,
    images: (o.images || []).map(img).filter(Boolean),
    isPublished: o.isPublished,
    isFeatured: o.isFeatured,
    sortOrder: o.sortOrder,
    isDemo: !!o.isDemo,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

export function category(c: any, productCount?: number) {
  const o = typeof c.toObject === 'function' ? c.toObject() : c;
  return {
    id: String(o._id), name: o.name, slug: o.slug, description: o.description, image: img(o.image),
    showOnHome: o.showOnHome, sortOrder: o.sortOrder, isActive: o.isActive,
    ...(productCount !== undefined ? { productCount } : {}),
  };
}

export function home(h: any) {
  const o = h.toObject();
  const hero = o.hero;
  return {
    hero: { ...hero, desktopImage: img(hero.desktopImage), mobileImage: img(hero.mobileImage) },
    newCollection: { ...o.newCollection, image: img(o.newCollection.image) },
    categorySection: o.categorySection,
    campaign: { ...o.campaign, mainImage: img(o.campaign.mainImage), supportImage: img(o.campaign.supportImage) },
    house: { ...o.house, image: img(o.house.image) },
    footer: o.footer,
  };
}

export const activeCategoryIds = async () => (await Category.find({ isActive: true }).select('_id').lean()).map((c) => c._id);
