import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { MediaItem } from '@/lib/types';
import { Button, errMsg, Field, Input, Modal, useToast } from '@/components/ui';
import { SafeImage } from '@/components/SafeImage';
import { MediaGrid, UploadPanel, useUploader } from '@/components/admin/MediaPicker';
import { PageHeader } from '@/components/admin/common';

export default function MediaLibrary() {
  const qc = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [unused, setUnused] = useState(false);
  const [open, setOpen] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState('');
  const uploader = useUploader();
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-media'] });
  const saveAlt = useMutation({ mutationFn: () => api(`/admin/media/${open!.id}`, { method: 'PATCH', body: { alt } }), onSuccess: () => { toast('Description saved'); void refresh(); setOpen(null); }, onError: (e) => toast(errMsg(e), 'error') });
  const del = useMutation({ mutationFn: () => api(`/admin/media/${open!.id}`, { method: 'DELETE' }), onSuccess: () => { toast('Image deleted'); void refresh(); setOpen(null); }, onError: (e) => toast(errMsg(e), 'error') });
  return (
    <>
      <PageHeader title="Media library" />
      <UploadPanel uploader={uploader} />
      <div className="my-6 flex flex-wrap items-end gap-6">
        <div className="min-w-[240px] flex-1"><Input placeholder="Search by file name or description" aria-label="Search images" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={unused} onChange={(e) => { setUnused(e.target.checked); setPage(1); }} /> Unused only</label>
      </div>
      <MediaGrid selectable={false} page={page} setPage={setPage} search={search} unused={unused} onOpen={(m) => { setOpen(m); setAlt(m.alt); }} />
      <Modal open={!!open} onClose={() => setOpen(null)} title="Image" wide>
        {open && (
          <div className="grid gap-8 md:grid-cols-2">
            <SafeImage image={open} ratio={open.width && open.height ? `${open.width}/${open.height}` : '1/1'} widths={[600, 1000]} sizes="50vw" contain alt={open.alt} />
            <div className="space-y-5 text-sm">
              <p className="break-all"><span className="eyebrow block">File</span>{open.originalName}</p>
              <p><span className="eyebrow block">Size</span>{open.width} × {open.height}px{open.bytes ? ` · ${(open.bytes / 1024).toFixed(0)} KB` : ''}</p>
              <p><span className="eyebrow block">Status</span>{open.inUse ? 'In use. Remove it from its product, category or homepage slot before deleting.' : 'Not used anywhere.'}</p>
              <Field label="Default alt text"><Input value={alt} onChange={(e) => setAlt(e.target.value)} /></Field>
              <div className="flex gap-3"><Button onClick={() => saveAlt.mutate()} disabled={saveAlt.isPending}>Save</Button><Button variant="outline" disabled={del.isPending} onClick={() => window.confirm('Delete this image permanently?') && del.mutate()}>Delete</Button></div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
