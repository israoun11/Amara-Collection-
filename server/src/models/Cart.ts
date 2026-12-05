import { Schema, model } from 'mongoose';
import { jsonOpts } from './shared';

const cartSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: {
      type: [new Schema({ product: { type: Schema.Types.ObjectId, ref: 'Product', required: true }, color: String, size: String, quantity: { type: Number, min: 1, max: 10, default: 1 } }, { _id: false })],
      default: [],
    },
  },
  { timestamps: true, toJSON: jsonOpts },
);
export const Cart = model('Cart', cartSchema);

const wishSchema = new Schema(
  { user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true }, products: [{ type: Schema.Types.ObjectId, ref: 'Product' }] },
  { timestamps: true, toJSON: jsonOpts },
);
export const Wishlist = model('Wishlist', wishSchema);
