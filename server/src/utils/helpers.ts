import { NextFunction, Request, RequestHandler, Response } from 'express';
import crypto from 'crypto';
import { ActivityLog } from '../models/Activity';

export class AppError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function newOrderNumber() {
  const d = new Date();
  const ymd = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rand = Array.from(crypto.randomBytes(5), (b) => alphabet[b % alphabet.length]).join('');
  return `AM-${ymd}-${rand}`;
}

export const randomToken = () => crypto.randomBytes(24).toString('hex');

export async function logActivity(message: string, actor?: string) {
  try {
    await ActivityLog.create({ message, actor });
  } catch {
    /* activity logging must never break a request */
  }
}

/** Money is stored as integers in minor units. */
export function calcShipping(subtotal: number, fee: number, freeThreshold: number) {
  return freeThreshold > 0 && subtotal >= freeThreshold ? 0 : fee;
}
export const taxIncluded = (total: number, ratePercent: number) =>
  ratePercent > 0 ? Math.round((total * ratePercent) / (100 + ratePercent)) : 0;
