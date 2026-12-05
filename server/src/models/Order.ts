import { Schema, model } from 'mongoose';
import { isInt, jsonOpts } from './shared';

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as const;
export const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed', 'refunded'] as const;

const item = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    slug: String,
    sku: { type: String, required: true },
    color: String,
    size: String,
    image: String,
    unitPrice: { type: Number, required: true, validate: isInt },
    quantity: { type: Number, required: true, min: 1, validate: isInt },
  },
  { toJSON: jsonOpts },
);
const address = new Schema(
  { firstName: String, lastName: String, line1: String, line2: String, city: String, postalCode: String, country: String, phone: String },
  { _id: false },
);
const history = new Schema({ status: String, note: String, at: { type: Date, default: Date.now }, by: String }, { _id: false });

const schema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    accessToken: { type: String, select: false },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    contact: { email: { type: String, required: true, lowercase: true, trim: true, index: true }, phone: String },
    items: { type: [item], required: true },
    shippingAddress: { type: address, required: true },
    shippingMethod: { id: String, label: String, fee: Number },
    note: { type: String, default: '', maxlength: 500 },
    currency: { type: String, required: true },
    subtotal: { type: Number, required: true, validate: isInt },
    shippingTotal: { type: Number, required: true, validate: isInt },
    taxIncluded: { type: Number, default: 0 },
    total: { type: Number, required: true, validate: isInt },
    paymentMethod: { type: String, enum: ['pay_on_delivery', 'card'], required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    paymentRef: String,
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
    statusHistory: { type: [history], default: [] },
    tracking: { carrier: { type: String, default: '' }, number: { type: String, default: '' } },
    stockRestored: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: jsonOpts },
);
schema.index({ createdAt: -1 });
export const Order = model('Order', schema);
