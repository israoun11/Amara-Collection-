import { Types } from 'mongoose';
import { Category } from '../models/Category';
import { HOME_IMAGE_PATHS, HomeContent } from '../models/Content';
import { Product } from '../models/Product';
import { AppError } from '../utils/helpers';
import { Media } from '../models/Media';

export async function usedMediaIds(): Promise<Set<string>> {
  const [products, cats, home] = await Promise.all([
    Product.find({ 'images.0': { $exists: true } }).select('images').lean(),
    Category.find({ 'image.media': { $ne: null } }).select('image').lean(),
    HomeContent.find().lean(),
  ]);
  const ids = new Set<string>();
  products.forEach((p: any) => p.images.forEach((i: any) => i.media && ids.add(String(i.media))));
  cats.forEach((c: any) => c.image?.media && ids.add(String(c.image.media)));
  home.forEach((h: any) =>
    HOME_IMAGE_PATHS.forEach((path) => {
      const ref = path.split('.').reduce((o: any, k) => o?.[k], h);
      if (ref?.media) ids.add(String(ref.media));
    }),
  );
  return ids;
}

export async function mediaUsage(id: string): Promise<string[]> {
  const oid = new Types.ObjectId(id);
  const [products, cats, home] = await Promise.all([
    Product.find({ 'images.media': oid }).select('name').lean(),
    Category.find({ 'image.media': oid }).select('name').lean(),
    HomeContent.findOne({ $or: HOME_IMAGE_PATHS.map((p) => ({ [`${p}.media`]: oid })) }).lean(),
  ]);
  return [...products.map((p: any) => `Product: ${p.name}`), ...cats.map((c: any) => `Category: ${c.name}`), ...(home ? ['Homepage content'] : [])];
}

export async function assertMediaExist(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter(Boolean) as string[])];
  if (!unique.length) return;
  if ((await Media.countDocuments({ _id: { $in: unique } })) !== unique.length) throw new AppError(400, 'One or more selected images no longer exist');
}
