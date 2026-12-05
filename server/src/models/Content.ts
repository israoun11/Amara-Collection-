import { Schema, model } from 'mongoose';
import { emptyImage, imageRef, jsonOpts } from './shared';

const t = (def = '', max = 600) => ({ type: String, default: def, maxlength: max });
const img = () => ({ type: imageRef, default: emptyImage });
const block = (title: string, text: string, ctaLabel: string, ctaLink: string) => ({ title: t(title, 140), text: t(text, 900), ctaLabel: t(ctaLabel, 60), ctaLink: t(ctaLink, 300) });

/** Singleton document holding all editable homepage + footer content. Text defaults are copy; every image slot starts empty. */
const homeSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    hero: {
      headline: t('Elegance, beyond form.', 140),
      subline: t('A new expression of contemporary femininity.', 240),
      ctaLabel: t('Discover the Collection', 60),
      ctaLink: t('/collections/all', 300),
      textTone: { type: String, enum: ['light', 'dark'], default: 'light' },
      desktopImage: img(),
      mobileImage: img(),
    },
    newCollection: { ...block('The New Collection', 'Fluid lines and precise tailoring, drawn together in a considered edit of contemporary womenswear.', 'Discover the Collection', '/collections/all?sort=newest'), image: img() },
    categorySection: { title: t('Shop by Category', 140), subtitle: t('', 240) },
    campaign: { ...block('A Study in Elegance', 'Proportion, restraint and movement: the new season, photographed in light and shadow.', 'Explore the Campaign', '/collections/all'), mainImage: img(), supportImage: img() },
    house: { ...block('The House of AMARA', 'AMARA is a house of contemporary womenswear, built on restraint and proportion. Each piece is made to move with the woman who wears it.', 'Discover Our Story', '/the-house'), image: img() },
    footer: {
      about: t('AMARA. Elegance, beyond form.', 400),
      newsletterText: t('Receive news of new collections.', 200),
      social: { type: [new Schema({ label: String, url: String }, { _id: false })], default: [] },
    },
  },
  { timestamps: true, toJSON: jsonOpts },
);
export const HomeContent = model('HomeContent', homeSchema);

export const HOME_IMAGE_PATHS = ['hero.desktopImage', 'hero.mobileImage', 'newCollection.image', 'campaign.mainImage', 'campaign.supportImage', 'house.image'];

export async function getHome() {
  const doc = await HomeContent.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return doc;
}

const settingsSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    storeName: { type: String, default: 'AMARA' },
    currency: { code: { type: String, default: 'EUR', uppercase: true, minlength: 3, maxlength: 3 }, decimals: { type: Number, default: 2, min: 0, max: 3 } },
    shippingMethods: {
      type: [new Schema({ id: { type: String, required: true }, label: { type: String, required: true }, fee: { type: Number, min: 0, default: 0 }, eta: { type: String, default: '' } }, { _id: false })],
      default: () => [{ id: 'standard', label: 'Standard delivery', fee: 0, eta: '' }],
    },
    freeShippingThreshold: { type: Number, default: 0, min: 0 },
    taxRatePercent: { type: Number, default: 0, min: 0, max: 100 },
    payOnDeliveryEnabled: { type: Boolean, default: true },
    contact: { email: { type: String, default: '' }, phone: { type: String, default: '' }, address: { type: String, default: '' } },
    social: { type: [new Schema({ label: String, url: String }, { _id: false })], default: [] },
    policies: { privacy: { type: String, default: '' }, terms: { type: String, default: '' }, shippingReturns: { type: String, default: '' }, about: { type: String, default: '' } },
    sizeGuide: { type: String, default: '' },
  },
  { timestamps: true, toJSON: jsonOpts },
);
export const Settings = model('Settings', settingsSchema);
export async function getSettings() {
  return Settings.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
}
