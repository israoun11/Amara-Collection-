export type ApiImage = { mediaId: string; url: string; alt: string; width?: number; height?: number } | null;
export type Color = { name: string; hex: string };
export type Variant = { sku: string; color: string; size: string; stock: number };
export type Category = { id: string; name: string; slug: string; description: string; image: ApiImage; showOnHome: boolean; sortOrder: number; isActive: boolean; productCount?: number };
export type Product = {
  id: string; name: string; slug: string; description: string; composition: string; care: string;
  category: { id: string; name: string; slug: string };
  price: number; salePrice: number | null; effectivePrice: number;
  colors: Color[]; sizes: string[]; variants: Variant[]; totalStock: number; inStock: boolean;
  images: NonNullable<ApiImage>[]; isPublished: boolean; isFeatured: boolean; sortOrder: number; isDemo: boolean; createdAt: string;
};
export type Paged<T> = { items: T[]; total: number; page: number; pages: number };
export type Facets = { sizes: string[]; colors: Color[]; minPrice: number; maxPrice: number };
export type ProductList = Paged<Product> & { category: Category | null; facets: Facets };
export type Currency = { code: string; decimals: number };
export type ShippingMethod = { id: string; label: string; fee: number; eta: string };
export type Social = { label: string; url: string };
export type Settings = {
  storeName: string; currency: Currency; shippingMethods: ShippingMethod[]; freeShippingThreshold: number; taxRatePercent: number;
  contact: { email: string; phone: string; address: string }; social: Social[];
  policies: { privacy: string; terms: string; shippingReturns: string; about: string }; sizeGuide: string;
  payments: { payOnDelivery: boolean; card: boolean }; imageUploads: boolean;
};
export type Block = { title: string; text: string; ctaLabel: string; ctaLink: string };
export type HomeData = {
  hero: { headline: string; subline: string; ctaLabel: string; ctaLink: string; textTone: 'light' | 'dark'; desktopImage: ApiImage; mobileImage: ApiImage };
  newCollection: Block & { image: ApiImage };
  categorySection: { title: string; subtitle: string };
  campaign: Block & { mainImage: ApiImage; supportImage: ApiImage };
  house: Block & { image: ApiImage };
  footer: { about: string; newsletterText: string; social: Social[] };
  categories?: Category[];
};
export type Address = { id: string; label?: string; firstName: string; lastName: string; line1: string; line2?: string; city: string; postalCode: string; country: string; phone?: string; isDefault?: boolean };
export type User = { id: string; email: string; firstName: string; lastName: string; phone: string; role: 'customer' | 'admin'; addresses: Address[] };
export type OrderItem = { id: string; product: string; name: string; slug: string; sku: string; color: string; size: string; image?: string; unitPrice: number; quantity: number };
export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as const;
export const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed', 'refunded'] as const;
export type Order = {
  id: string; orderNumber: string; contact: { email: string; phone: string }; items: OrderItem[];
  shippingAddress: Omit<Address, 'id'>; shippingMethod: { id: string; label: string; fee: number };
  currency: string; subtotal: number; shippingTotal: number; taxIncluded: number; total: number;
  paymentMethod: 'pay_on_delivery' | 'card'; paymentStatus: (typeof PAYMENT_STATUSES)[number];
  status: (typeof ORDER_STATUSES)[number]; statusHistory: { status: string; note?: string; at: string; by?: string }[];
  tracking: { carrier: string; number: string }; createdAt: string; note?: string;
};
export type CartLine = { key: string; productId: string; slug: string; name: string; image: ApiImage; color: string; size: string; unitPrice: number; quantity: number; stock: number; issue: null | 'unavailable' | 'out_of_stock' | 'low_stock' };
export type MediaItem = { id: string; url: string; publicId: string; width?: number; height?: number; format?: string; bytes?: number; originalName: string; alt: string; createdAt: string; inUse?: boolean };
