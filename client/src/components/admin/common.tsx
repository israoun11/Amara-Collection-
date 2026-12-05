import type { ReactNode } from 'react';
import { cn } from '@/lib/format';
import { Button } from '../ui';
import type { ApiImage, MediaItem } from '@/lib/types';

export type ImageSlot = { media: MediaItem | null; alt: string };
export const emptySlot = (): ImageSlot => ({ media: null, alt: '' });
export const toSlot = (i: ApiImage): ImageSlot => (i ? { media: { id: i.mediaId, url: i.url, publicId: '', originalName: '', alt: i.alt, createdAt: '', width: i.width, height: i.height }, alt: i.alt } : emptySlot());
export const fromSlot = (s: ImageSlot) => ({ media: s.media?.id ?? null, alt: s.alt });

export const PageHeader = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="mb-8 flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl md:text-4xl">{title}</h1><div className="flex gap-3">{children}</div></div>
);
export const Card = ({ title, children, className }: { title?: string; children: ReactNode; className?: string }) => (
  <section className={cn('border border-line p-5 md:p-6', className)}>{title && <h2 className="mb-4 text-xl">{title}</h2>}{children}</section>
);
export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-center gap-6 text-sm">
      <Button variant="link" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span className="text-muted">Page {page} of {pages}</span>
      <Button variant="link" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
    </div>
  );
}
const tone: Record<string, string> = { pending: 'bg-surface', confirmed: 'bg-surface', processing: 'bg-surface', shipped: 'bg-ink text-white', delivered: 'bg-ink text-white', cancelled: 'bg-accent text-white', paid: 'bg-ink text-white', unpaid: 'bg-surface', failed: 'bg-accent text-white', refunded: 'bg-surface' };
export const Badge = ({ value }: { value: string }) => <span className={cn('inline-block px-2 py-1 text-[10px] uppercase tracking-nav', tone[value] ?? 'bg-surface')}>{value}</span>;
export const Table = ({ head, children }: { head: string[]; children: ReactNode }) => (
  <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-ink">{head.map((h) => <th key={h} className="eyebrow py-3 pr-4 font-normal">{h}</th>)}</tr></thead><tbody className="[&_td]:border-b [&_td]:border-line [&_td]:py-3 [&_td]:pr-4">{children}</tbody></table></div>
);
