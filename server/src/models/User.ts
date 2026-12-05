import { Schema, model } from 'mongoose';
import { jsonOpts } from './shared';

export const addressSchema = new Schema(
  {
    label: { type: String, default: '', maxlength: 40 },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    line1: { type: String, required: true, trim: true, maxlength: 160 },
    line2: { type: String, default: '', trim: true, maxlength: 160 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    country: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, default: '', trim: true, maxlength: 30 },
    isDefault: { type: Boolean, default: false },
  },
  { toJSON: jsonOpts },
);

const schema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, default: '', trim: true, maxlength: 30 },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    isActive: { type: Boolean, default: true },
    addresses: { type: [addressSchema], default: [] },
    lastLoginAt: Date,
  },
  { timestamps: true, toJSON: jsonOpts },
);
schema.index({ firstName: 'text', lastName: 'text', email: 'text' });

export const User = model('User', schema);
