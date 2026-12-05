import { Router } from 'express';
import { z } from 'zod';
import { Category } from '../models/Category';
import { getHome, getSettings } from '../models/Content';
import { Subscriber } from '../models/Activity';
import { asyncHandler } from '../utils/helpers';
import { newsletterLimiter } from '../middleware/limits';
import { cloudinaryConfigured } from '../config/cloudinary';
import { stripeConfigured } from '../config/env';
import * as S from '../utils/serialize';

export const homeRouter = Router();
export const settingsRouter = Router();
export const newsletterRouter = Router();

export function publicSettings(s: any) {
  const o = s.toObject();
  return {
    storeName: o.storeName,
    currency: o.currency,
    shippingMethods: o.shippingMethods,
    freeShippingThreshold: o.freeShippingThreshold,
    taxRatePercent: o.taxRatePercent,
    contact: o.contact,
    social: o.social,
    policies: o.policies,
    sizeGuide: o.sizeGuide,
    payments: { payOnDelivery: o.payOnDeliveryEnabled, card: stripeConfigured },
    imageUploads: cloudinaryConfigured,
  };
}

homeRouter.get('/', asyncHandler(async (_req, res) => {
  const home = await (await getHome()).populate(S.HOME_POPULATE);
  const cats = await Category.find({ isActive: true, showOnHome: true }).sort({ sortOrder: 1, name: 1 }).populate(S.CATEGORY_POPULATE);
  res.json({ ...S.home(home), categories: cats.map((c) => S.category(c)) });
}));

settingsRouter.get('/public', asyncHandler(async (_req, res) => {
  res.json(publicSettings(await getSettings()));
}));

newsletterRouter.post('/', newsletterLimiter, asyncHandler(async (req, res) => {
  const { email } = z.object({ email: z.string().email().max(160) }).parse(req.body);
  await Subscriber.updateOne({ email: email.toLowerCase() }, { $setOnInsert: { email: email.toLowerCase() } }, { upsert: true });
  res.status(201).json({ ok: true });
}));
