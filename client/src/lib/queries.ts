import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Category, HomeData, Settings } from './types';

export const useHome = () => useQuery({ queryKey: ['home'], queryFn: () => api<HomeData>('/home'), staleTime: 60_000 });
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api<{ items: Category[] }>('/categories').then((r) => r.items), staleTime: 60_000 });

export const DEFAULT_SETTINGS: Settings = {
  storeName: 'AMARA', currency: { code: 'EUR', decimals: 2 }, shippingMethods: [], freeShippingThreshold: 0, taxRatePercent: 0,
  contact: { email: '', phone: '', address: '' }, social: [], policies: { privacy: '', terms: '', shippingReturns: '', about: '' }, sizeGuide: '',
  payments: { payOnDelivery: false, card: false }, imageUploads: false,
};
export function useSettings() {
  const q = useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings/public'), staleTime: 60_000 });
  return { settings: q.data ?? DEFAULT_SETTINGS, loaded: !!q.data };
}
export function useMoney() {
  const { settings } = useSettings();
  return (minor: number) => new Intl.NumberFormat('en', { style: 'currency', currency: settings.currency.code, minimumFractionDigits: settings.currency.decimals, maximumFractionDigits: settings.currency.decimals }).format(minor / 10 ** settings.currency.decimals);
}
