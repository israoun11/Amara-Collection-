import { Schema, model } from 'mongoose';
import { imageRef, isInt, jsonOpts } from './shared';

const colorSchema = new Schema(
  { name: { type: String, required: true, trim: true, maxlength: 40 }, hex: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#171717' } },
  { _id: false },
);
const variantSchema = new Schema(
  {
    sku: { type: String, required: true },
    color: { type: String, required: true },
    size: { type: String, required: true },
    stock: { type: Number, min: 0, default: 0, validate: isInt },
  },
  { _id: false },
);

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', maxlength: 4000 },
    composition: { type: String, default: '', maxlength: 600 },
    care: { type: String, default: '', maxlength: 600 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    price: { type: Number, required: true, min: 0, validate: isInt },
    salePrice: {type: Number, min: 0, default: null, validate: { validator: (value: number | null) => value === null || Number.isInteger(value), message: 'salePrice must be an integer (minor units)', },
},
    effectivePrice: { type: Number, default: 0 },
    totalStock: { type: Number, default: 0 },
    colors: { type: [colorSchema], default: [] },
    sizes: { type: [String], default: [] },
    variants: { type: [variantSchema], default: [] },
    images: { type: [imageRef], default: [] },
    isPublished: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: jsonOpts },
);

schema.pre('validate', function () {
  const p = this as unknown as {
    salePrice?: number | null;
    price: number;
    effectivePrice: number;
    totalStock: number;
    variants?: Array<{ stock?: number }>;
    invalidate: (path: string, message: string) => void;
  };

  if (p.salePrice != null && p.salePrice >= p.price) {
    p.invalidate('salePrice', 'Sale price must be lower than price');
  }
  p.effectivePrice = p.salePrice != null ? p.salePrice : p.price;
  p.totalStock = (p.variants || []).reduce((n: number, v) => n + (v.stock ?? 0), 0);
});
schema.index({ isPublished: 1, category: 1, effectivePrice: 1 });
schema.index({ name: 'text', description: 'text' });

export const Product = model('Product', schema);
