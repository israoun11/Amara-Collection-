import { Schema, model } from 'mongoose';
import { jsonOpts } from './shared';

const schema = new Schema({ message: { type: String, required: true }, actor: String }, { timestamps: { createdAt: true, updatedAt: false }, toJSON: jsonOpts });
schema.index({ createdAt: -1 });
export const ActivityLog = model('ActivityLog', schema);

const sub = new Schema({ email: { type: String, required: true, unique: true, lowercase: true, trim: true } }, { timestamps: true, toJSON: jsonOpts });
export const Subscriber = model('Subscriber', sub);
