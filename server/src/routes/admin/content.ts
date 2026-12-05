import { Router } from 'express';
import { z } from 'zod';
import { getHome, getSettings } from '../../models/Content';
import { asyncHandler, logActivity } from '../../utils/helpers';
import { assertMediaExist } from '../../services/media';
import * as S from '../../utils/serialize';

const router = Router();
const oid = z.string().regex(/^[a-f\d]{24}$/i);
const img = z.object({ media: oid.nullable().default(null), alt: z.string().max(240).default('') });
const link = z.string().max(300).refine((v) => v === '' || v.startsWith('/') || /^https?:\/\//.test(v), 'Use a path starting with / or a full https:// URL');
const text = (n: number) => z.string().max(n);
const block = { title: text(140), text: text(900), ctaLabel: text(60), ctaLink: link };

const homeBody = z.object({
  hero: z.object({ headline: text(140), subline: text(240), ctaLabel: text(60), ctaLink: link, textTone: z.enum(['light', 'dark']), desktopImage: img, mobileImage: img }),
  newCollection: z.object({ ...block, image: img }),
  categorySection: z.object({ title: text(140), subtitle: text(240) }),
  campaign: z.object({ ...block, mainImage: img, supportImage: img }),
  house: z.object({ ...block, image: img }),
  footer: z.object({ about: text(400), newsletterText: text(200), social: z.array(z.object({ label: text(40), url: z.string().url() })).max(10) }),
});

router.get('/home', asyncHandler(async (_req, res) => {
  res.json(S.home(await (await getHome()).populate(S.HOME_POPULATE)));
}));

router.put('/home', asyncHandler(async (req, res) => {
  const b = homeBody.parse(req.body);
  await assertMediaExist([b.hero.desktopImage.media, b.hero.mobileImage.media, b.newCollection.image.media, b.campaign.mainImage.media, b.campaign.supportImage.media, b.house.image.media]);
  const doc = await getHome();
  doc.set(b);
  await doc.save();
  await logActivity('Homepage content updated', req.user!.email);
  res.json(S.home(await doc.populate(S.HOME_POPULATE)));
}));

const settingsBody = z.object({
  storeName: z.string().trim().min(1).max(80),
  currency: z.object({ code: z.string().length(3).toUpperCase(), decimals: z.number().int().min(0).max(3) }),
  shippingMethods: z.array(z.object({ id: z.string().trim().min(1).max(40).regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and dashes only'), label: z.string().trim().min(1).max(80), fee: z.number().int().min(0), eta: text(80).default('') })).min(1).max(6),
  freeShippingThreshold: z.number().int().min(0),
  taxRatePercent: z.number().min(0).max(100),
  payOnDeliveryEnabled: z.boolean(),
  contact: z.object({ email: z.union([z.literal(''), z.string().email()]), phone: text(40), address: text(300) }),
  social: z.array(z.object({ label: text(40), url: z.string().url() })).max(10),
  policies: z.object({ privacy: text(20000), terms: text(20000), shippingReturns: text(20000), about: text(5000) }),
  sizeGuide: text(5000),
});

router.get('/settings', asyncHandler(async (_req, res) => {
  res.json({ settings: (await getSettings()).toJSON() });
}));

router.put('/settings', asyncHandler(async (req, res) => {
  const b = settingsBody.parse(req.body);
  const doc = await getSettings();
  doc.set(b);
  await doc.save();
  await logActivity('Store settings updated', req.user!.email);
  res.json({ settings: doc.toJSON() });
}));

export default router;
