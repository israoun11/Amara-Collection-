import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import type { Category } from '@/lib/types';
import { Button, errMsg, Field, Input, Modal, Spinner, Textarea, useToast } from '@/components/ui';
import { SafeImage } from '@/components/SafeImage';
import { ImagePicker } from '@/components/admin/ImagePicker';
import { emptySlot, fromSlot, PageHeader, toSlot, type ImageSlot } from '@/components/admin/common';

const schema = z.object({ name: z.string().trim().min(1, 'Required').max(80), slug: z.string().max(80).optional(), description: z.string().max(1000).optional(), sortOrder: z.number({ invalid_type_error: 'Enter a number' }).int(), showOnHome: z.boolean(), isActive: z.boolean() });
type F = z.infer<typeof schema>;

export default function Categories() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['admin-categories'], queryFn: () => api<{ items: Category[] }>('/admin/categories') });
  const [edit, setEdit] = useState<Category | 'new' | null>(null);
  const [image, setImage] = useState<ImageSlot>(emptySlot());
  const f = useForm<F>({ resolver: zodResolver(schema) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['admin-categories'] }); void qc.invalidateQueries({ queryKey: ['categories'] }); void qc.invalidateQueries({ queryKey: ['home'] }); };
  const open = (c: Category | 'new') => {
    setEdit(c);
    setImage(c === 'new' ? emptySlot() : toSlot(c.image));
    f.reset(c === 'new' ? { name: '', slug: '', description: '', sortOrder: (q.data?.items.length ?? 0), showOnHome: true, isActive: true } : { name: c.name, slug: c.slug, description: c.description, sortOrder: c.sortOrder, showOnHome: c.showOnHome, isActive: c.isActive });
  };
  const save = useMutation({
    mutationFn: (v: F) => { const body = { ...v, description: v.description ?? '', image: fromSlot(image) }; return edit === 'new' ? api('/admin/categories', { method: 'POST', body }) : api(`/admin/categories/${(edit as Category).id}`, { method: 'PUT', body }); },
    onSuccess: () => { toast('Category saved'); setEdit(null); refresh(); },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  const del = useMutation({ mutationFn: (id: string) => api(`/admin/categories/${id}`, { method: 'DELETE' }), onSuccess: () => { toast('Category deleted'); refresh(); }, onError: (e) => toast(errMsg(e), 'error') });

  return (
    <>
      <PageHeader title="Categories"><Button onClick={() => open('new')}>New category</Button></PageHeader>
      {q.isLoading ? <Spinner /> : !q.data?.items.length ? <p className="text-sm text-muted">No categories yet. Create Dresses, Tops, Jackets, Trousers and Skirts, or run <code>npm run seed:defaults</code>.</p> : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {q.data.items.map((c) => (
            <li key={c.id} className="border border-line p-4 text-sm">
              <SafeImage image={c.image} ratio="3/4" widths={[300, 600]} sizes="300px" alt={c.name} />
              <p className="mt-3 font-normal">{c.name}</p>
              <p className="text-xs text-muted">/{c.slug} · {c.productCount ?? 0} products · {c.showOnHome ? 'on homepage' : 'hidden on homepage'}{!c.isActive && ' · inactive'}</p>
              <div className="mt-3 flex gap-5"><button className="underline hover:text-accent" onClick={() => open(c)}>Edit</button><button className="underline hover:text-accent" onClick={() => window.confirm(`Delete “${c.name}”?`) && del.mutate(c.id)}>Delete</button></div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New category' : 'Edit category'} wide>
        <form onSubmit={f.handleSubmit((v) => save.mutate(v))} noValidate className="grid gap-6 md:grid-cols-[1fr_auto]">
          <div className="space-y-5">
            <Field label="Name" error={f.formState.errors.name?.message}><Input {...f.register('name')} /></Field>
            <Field label="Slug" hint="Used in the URL. Leave empty to generate from the name."><Input {...f.register('slug')} /></Field>
            <Field label="Description"><Textarea {...f.register('description')} /></Field>
            <Field label="Order" error={f.formState.errors.sortOrder?.message}><Input type="number" {...f.register('sortOrder', { valueAsNumber: true })} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...f.register('showOnHome')} /> Show on the homepage</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...f.register('isActive')} /> Active (visible in the store)</label>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save category'}</Button>
          </div>
          <ImagePicker label="Category image" value={image} onChange={setImage} ratio="3/4" />
        </form>
      </Modal>
    </>
  );
}
