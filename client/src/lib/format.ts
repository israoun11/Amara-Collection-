import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Currency } from './types';

export const cn = (...i: ClassValue[]) => twMerge(clsx(i));

export function formatMoney(minor: number, c: Currency) {
  return new Intl.NumberFormat('en', { style: 'currency', currency: c.code, minimumFractionDigits: c.decimals, maximumFractionDigits: c.decimals }).format(minor / 10 ** c.decimals);
}
export const toMinor = (major: string | number, decimals: number) => Math.round(Number(major) * 10 ** decimals);
export const fromMinor = (minor: number, decimals: number) => (minor / 10 ** decimals).toFixed(decimals);
export const formatDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

/** Inserts Cloudinary delivery transformations (auto format/quality, width cap). Non-Cloudinary URLs are returned unchanged. */
export function cdn(url: string, width: number) {
  return url.includes('/upload/') ? url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;
}
export const srcSet = (url: string, widths: number[]) => (url.includes('/upload/') ? widths.map((w) => `${cdn(url, w)} ${w}w`).join(', ') : undefined);
