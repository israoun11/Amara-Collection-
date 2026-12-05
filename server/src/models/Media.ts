import { Schema, model } from 'mongoose';
import { jsonOpts } from './shared';

const schema = new Schema(
  {
    publicId: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    width: Number,
    height: Number,
    format: String,
    bytes: Number,
    originalName: { type: String, default: '' },
    alt: { type: String, default: '', maxlength: 240 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, toJSON: jsonOpts },
);
schema.index({ originalName: 'text', alt: 'text' });
schema.index({ createdAt: -1 });
export const Media = model('Media', schema);
