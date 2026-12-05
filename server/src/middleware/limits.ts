import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env';

const make = (windowMs: number, limit: number, message: string) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, skip: () => isTest, message: { message } });

export const apiLimiter = make(15 * 60 * 1000, 600, 'Too many requests, please slow down.');
export const authLimiter = make(15 * 60 * 1000, 20, 'Too many attempts. Please try again in a few minutes.');
export const newsletterLimiter = make(60 * 60 * 1000, 10, 'Too many subscription attempts.');
export const trackLimiter = make(15 * 60 * 1000, 30, 'Too many lookups. Please try again later.');
export const uploadLimiter = make(15 * 60 * 1000, 120, 'Too many uploads. Please wait a moment.');
