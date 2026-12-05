import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import type { Category, Product } from '@/lib/types';
import { fromMinor,} from '@/lib/format';
import { useSettings } from '@/lib/queries';
import { Button, errMsg, Field, Input, Select, Spinner, Textarea, useToast } from '@/components/ui';
import { SafeImage } from '@/components/SafeImage';
import { MediaPicker } from '@/components/admin/MediaPicker';
import { Card, PageHeader, toSlot, type ImageSlot } from '@/components/admin/common';

const money = z.string().trim().refine((v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= 0), 'Enter a valid amount');
const schema = z.object({
  name: z.string().trim().min(1, 'Required').max(140), slug: z.string().max(100).optional(), category: z.string().min(1, 'Choose a category'),
  description: z.string().max(4000), composition: z.string().max(600), care: z.string().max(600),
  price: money.refine((v) => Number(v) > 0, 'Price is required'), salePrice: money,
  sizesText: z.string().min(1, 'Add at least one size'),
  colors: z.array(z.object({ name: z.string().trim().min(1, 'Name'), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Hex') })).min(1, 'Add at least one color'),
  isPublished: z.boolean(), isFeatured: z.boolean(), sortOrder: z.number({ invalid_type_error: 'Number' }).int(),
});
type F = z.infer<typeof schema>;

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { settings } = useSettings();
  const d = settings.currency.decimals;
  const cats = useQuery({ queryKey: ['admin-categories'], queryFn: () => api<{ items: Category[] }>('/admin/categories') });
  const existing = useQuery({ queryKey: ['admin-product', id], enabled: !isNew, queryFn: () => api<{ product: Product }>(`/admin/products/${id}`) });
  const [images, setImages] = useState<(ImageSlot & { key: string })[]>([]);
  const [stock, setStock] = useState<Record<string, number>>({});
  const [picker, setPicker] = useState(false);
  const f = useForm<F>({ resolver: zodResolver(schema), defaultValues: { name: '', slug: '', category: '', description: '', composition: '', care: '', price: '', salePrice: '', sizesText: 'XS, S, M, L, XL', colors: [{ name: 'Ivory', hex: '#E9E4DA' }], isPublished: false, isFeatured: false, sortOrder: 0 } });
  const colors = useFieldArray({ control: f.control, name: 'colors' });

  useEffect(() => {
    const p = existing.data?.product;
    if (!p) return;
    f.reset({ name: p.name, slug: p.slug, category: p.category.id, description: p.description, composition: p.composition, care: p.care, price: fromMinor(p.price, d), salePrice: p.salePrice != null ? fromMinor(p.salePrice, d) : '', sizesText: p.sizes.join(', '), colors: p.colors, isPublished: p.isPublished, isFeatured: p.isFeatured, sortOrder: p.sortOrder });
    setImages(p.images.map((i) => ({ ...toSlot(i), key: i.mediaId })));
    setStock(Object.fromEntries(p.variants.map((v) => [`${v.color}|${v.size}`, v.stock])));
  }, [existing.data, d, f]);

  const watchColors = f.watch('colors');
  const sizes = useMemo(() => [...new Set(f.watch('sizesText').split(',').map((s) => s.trim()).filter(Boolean))], [f.watch('sizesText')]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: (v: F) => {
      const body = {
        name: v.name, slug: v.slug || undefined, category: v.category, description: v.description, composition: v.composition, care: v.care,
        price: Math.round(Number(v.price) * 10 ** d), salePrice: v.salePrice.trim() === '' ? null : Math.round(Number(v.salePrice) * 10 ** d),
        colors: v.colors, sizes, isPublished: v.isPublished, isFeatured: v.isFeatured, sortOrder: v.sortOrder,
        variants: v.colors.flatMap((c) => sizes.map((s) => ({ color: c.name, size: s, stock: Math.max(0, Math.floor(stock[`${c.name}|${s}`] ?? 0)) }))),
        images: images.map((i) => ({ media: i.media?.id ?? null, alt: i.alt })).filter((i) => i.media),
      };
      return isNew ? api<{ product: Product }>('/admin/products', { method: 'POST', body }) : api<{ product: Product }>(`/admin/products/${id}`, { method: 'PUT', body });
    },
    onSuccess: (r) => {
      toast('Product saved');
      void qc.invalidateQueries({ queryKey: ['admin-products'] }); void qc.invalidateQueries({ queryKey: ['admin-product'] }); void qc.invalidateQueries({ queryKey: ['products'] }); void qc.invalidateQueries({ queryKey: ['product'] });
      if (isNew) nav(`/admin/products/${r.product.id}`, { replace: true });
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  if (!isNew && existing.isLoading) return <Spinner />;
  const err = f.formState.errors;
  const move = (i: number, dir: -1 | 1) => setImages((l) => { const n = [...l]; const j = i + dir; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const makeMain = (i: number) => setImages((l) => [l[i], ...l.filter((_, k) => k !== i)]);

  return (
    <form onSubmit={f.handleSubmit((v) => save.mutate(v))} noValidate>
      <PageHeader title={isNew ? 'New product' : 'Edit product'}>
        <Button variant="outline" onClick={() => nav('/admin/products')}>Back</Button>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save product'}</Button>
      </PageHeader>
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <Card title="Details">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Name" error={err.name?.message} className="md:col-span-2"><Input {...f.register('name')} /></Field>
              <Field label="Slug" hint="Leave empty to generate from the name."><Input {...f.register('slug')} /></Field>
              <Field label="Category" error={err.category?.message}><Select {...f.register('category')}><option value="">Select…</option>{cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Description" className="md:col-span-2"><Textarea rows={5} {...f.register('description')} /></Field>
              <Field label="Fabric & composition"><Textarea rows={3} {...f.register('composition')} /></Field>
              <Field label="Care"><Textarea rows={3} {...f.register('care')} /></Field>
            </div>
          </Card>
          <Card title="Pricing">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={`Price (${settings.currency.code})`} error={err.price?.message}><Input inputMode="decimal" {...f.register('price')} /></Field>
              <Field label="Sale price (optional)" error={err.salePrice?.message}><Input inputMode="decimal" {...f.register('salePrice')} /></Field>
            </div>
          </Card>
          <Card title="Colors, sizes and stock">
            <div className="space-y-3">
              {colors.fields.map((c, i) => (
                <div key={c.id} className="flex items-end gap-3">
                  <Field label="Color name" error={err.colors?.[i]?.name?.message} className="flex-1"><Input {...f.register(`colors.${i}.name` as const)} /></Field>
                  <label className="block"><span className="eyebrow mb-1 block">Swatch</span><input type="color" className="h-10 w-14 border border-line" {...f.register(`colors.${i}.hex` as const)} /></label>
                  <Button variant="link" disabled={colors.fields.length === 1} onClick={() => colors.remove(i)}>Remove</Button>
                </div>
              ))}
              {err.colors?.message && <p role="alert" className="text-xs text-accent">{err.colors.message}</p>}
              <Button variant="outline" className="px-4 py-2.5" onClick={() => colors.append({ name: '', hex: '#171717' })}>Add color</Button>
            </div>
            <Field label="Sizes (comma separated)" error={err.sizesText?.message} className="mt-6"><Input {...f.register('sizesText')} /></Field>
            <div className="mt-6 overflow-x-auto">
              <table className="text-sm"><thead><tr><th className="eyebrow pb-2 pr-6 text-left font-normal">Stock</th>{sizes.map((s) => <th key={s} className="eyebrow pb-2 pr-4 font-normal">{s}</th>)}</tr></thead>
                <tbody>{watchColors.map((c, ci) => (
                  <tr key={ci}><td className="py-1 pr-6">{c.name || `Color ${ci + 1}`}</td>{sizes.map((s) => <td key={s} className="py-1 pr-4"><input aria-label={`${c.name} ${s} stock`} type="number" min={0} className="w-16 border border-line px-2 py-1" value={stock[`${c.name}|${s}`] ?? 0} onChange={(e) => setStock((m) => ({ ...m, [`${c.name}|${s}`]: Number(e.target.value) }))} /></td>)}</tr>
                ))}</tbody></table>
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Publishing">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...f.register('isPublished')} /> Published (visible in the store)</label>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" {...f.register('isFeatured')} /> Featured</label>
            <Field label="Display order" error={err.sortOrder?.message} className="mt-5"><Input type="number" {...f.register('sortOrder', { valueAsNumber: true })} /></Field>
          </Card>
          <Card title="Gallery">
            <p className="mb-4 text-xs text-muted">The first image is the main image; the second appears on hover.</p>
            <ul className="space-y-4">
              {images.map((img, i) => (
                <li key={img.key} className="grid grid-cols-[80px_1fr] gap-3">
                  <SafeImage image={img.media} ratio="3/4" widths={[200, 400]} sizes="80px" alt={img.alt} />
                  <div className="text-xs">
                    <p className="mb-1 font-normal">{i === 0 ? 'Main image' : `Image ${i + 1}`}</p>
                    <Input placeholder="Alt text" aria-label={`Alt text for image ${i + 1}`} value={img.alt} onChange={(e) => setImages((l) => l.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)))} />
                    <div className="mt-2 flex flex-wrap gap-3">
                      <button type="button" disabled={i === 0} className="underline disabled:opacity-30" onClick={() => move(i, -1)}>Up</button>
                      <button type="button" disabled={i === images.length - 1} className="underline disabled:opacity-30" onClick={() => move(i, 1)}>Down</button>
                      {i > 0 && <button type="button" className="underline" onClick={() => makeMain(i)}>Make main</button>}
                      <button type="button" className="underline hover:text-accent" onClick={() => setImages((l) => l.filter((_, k) => k !== i))}>Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {images.length === 0 && <div className="max-w-[160px]"><SafeImage image={null} ratio="3/4" /></div>}
            <Button variant="outline" className="mt-4" onClick={() => setPicker(true)}>Add images</Button>
            <MediaPicker open={picker} onClose={() => setPicker(false)} onSelect={(m) => setImages((l) => (l.some((x) => x.media?.id === m.id) ? l : [...l, { media: m, alt: m.alt, key: m.id }]))} />
          </Card>
        </div>
      </div>
    </form>
  );
}
