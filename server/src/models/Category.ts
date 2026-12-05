import { Schema, model } from 'mongoose';
import { emptyImage, imageRef, jsonOpts } from './shared';

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', maxlength: 1000 },
    image: { type: imageRef, default: emptyImage },
    showOnHome: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: jsonOpts },
);
schema.index({ sortOrder: 1 });
export const Category = model('Category', schema);
