import { Schema } from 'mongoose';

export const jsonOpts = {
  versionKey: false,
  transform: (_doc: unknown, ret: any) => {
    if (ret._id) {
      ret.id = String(ret._id);
      delete ret._id;
    }
    return ret;
  },
};

/** Reference to an uploaded Media asset. Empty until an administrator assigns an image. */
export const imageRef = new Schema(
  { media: { type: Schema.Types.ObjectId, ref: 'Media', default: null }, alt: { type: String, default: '', maxlength: 240 } },
  { _id: false },
);
export const emptyImage = () => ({ media: null, alt: '' });
export const isInt = { validator: Number.isInteger, message: '{PATH} must be an integer (minor units)' };
