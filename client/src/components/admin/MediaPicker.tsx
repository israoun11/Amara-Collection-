import { useCallback, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, uploadFile } from '@/lib/api';
import type { MediaItem, Paged } from '@/lib/types';
import { SafeImage } from '../SafeImage';
import { Button, Input, Modal, Spinner } from '../ui';
import { Pagination } from './common';
import { cn } from '@/lib/format';

export type UploadEntry = { id: number; name: string; file: File; progress: number; status: 'uploading' | 'done' | 'error'; error?: string };
const OK = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX = 8 * 1024 * 1024;

/** Sequential uploads with per-file progress, clear errors and retry. */
export function useUploader(onUploaded?: (m: MediaItem) => void) {
  const [entries, setEntries] = useState<UploadEntry[]>([]);
  const qc = useQueryClient();
  const seq = useRef(0);
  const patch = (id: number, p: Partial<UploadEntry>) => setEntries((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const run = useCallback(async (id: number, file: File) => {
    patch(id, { status: 'uploading', progress: 0, error: undefined });
    try {
      const m = await uploadFile(file, (progress) => patch(id, { progress }));
      patch(id, { status: 'done', progress: 100 });
      onUploaded?.(m);
      void qc.invalidateQueries({ queryKey: ['admin-media'] });
    } catch (e) {
      patch(id, { status: 'error', error: (e as Error).message });
    }
  }, [onUploaded, qc]);
  const add = useCallback((files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      const id = ++seq.current;
      const bad = !OK.includes(file.type) ? 'Only JPEG, PNG, WebP or AVIF images are allowed' : file.size > MAX ? 'File is larger than 8 MB' : null;
      setEntries((l) => [...l, { id, name: file.name, file, progress: 0, status: bad ? 'error' : 'uploading', error: bad ?? undefined }]);
      if (!bad) void run(id, file);
    }
  }, [run]);
  const retry = (id: number) => { const e = entries.find((x) => x.id === id); if (e) void run(id, e.file); };
  const dismiss = (id: number) => setEntries((l) => l.filter((e) => e.id !== id));
  return { entries, add, retry, dismiss };
}

export function UploadPanel({ uploader }: { uploader: ReturnType<typeof useUploader> }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); uploader.add(e.dataTransfer.files); }}
        className={cn('flex flex-wrap items-center justify-between gap-4 border border-dashed p-5 text-sm', drag ? 'border-accent bg-surface' : 'border-line')}
      >
        <span className="text-muted">Drag images here, or choose files. JPEG, PNG, WebP or AVIF, up to 8 MB.</span>
        <Button variant="outline" onClick={() => input.current?.click()}>Upload images</Button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => { if (e.target.files) uploader.add(e.target.files); e.target.value = ''; }} />
      </div>
      {uploader.entries.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm" aria-live="polite">
          {uploader.entries.map((e) => (
            <li key={e.id} className="border border-line p-3">
              <div className="flex items-center justify-between gap-3"><span className="truncate">{e.name}</span>
                <span className="flex items-center gap-3 whitespace-nowrap">
                  {e.status === 'uploading' && <span>{e.progress}%</span>}{e.status === 'done' && <span className="text-muted">Uploaded</span>}
                  {e.status === 'error' && e.file.size <= MAX && OK.includes(e.file.type) && <button className="underline hover:text-accent" onClick={() => uploader.retry(e.id)}>Retry</button>}
                  {e.status !== 'uploading' && <button className="text-muted hover:text-ink" aria-label={`Dismiss ${e.name}`} onClick={() => uploader.dismiss(e.id)}>×</button>}
                </span></div>
              {e.status === 'uploading' && <div className="mt-2 h-px bg-line"><div className="h-px bg-ink transition-all" style={{ width: `${e.progress}%` }} /></div>}
              {e.status === 'error' && <p role="alert" className="mt-1 text-xs text-accent">{e.error}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MediaGrid({ onSelect, selectable = true, page, setPage, search, unused, onOpen }: { onSelect?: (m: MediaItem) => void; selectable?: boolean; page: number; setPage: (p: number) => void; search: string; unused?: boolean; onOpen?: (m: MediaItem) => void }) {
  const q = useQuery({ queryKey: ['admin-media', page, search, !!unused], queryFn: () => api<Paged<MediaItem> & { uploadsEnabled: boolean }>('/admin/media', { query: { page, search, unused: unused ? 'true' : undefined } }) });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <p role="alert" className="text-sm text-accent">{(q.error as Error).message}</p>;
  if (!q.data?.items.length) return <p className="py-10 text-center text-sm text-muted">No images yet. Upload your first image above.</p>;
  return (
    <>
      {!q.data.uploadsEnabled && <p role="alert" className="mb-4 border border-line p-3 text-xs text-accent">Cloudinary is not configured on the server, so uploads are disabled. Add your credentials to server/.env.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {q.data.items.map((m) => (
          <li key={m.id}>
            <button type="button" className="group block w-full text-left" onClick={() => (selectable ? onSelect?.(m) : onOpen?.(m))} aria-label={`${selectable ? 'Select' : 'Open'} ${m.originalName}`}>
              <SafeImage image={m} ratio="1/1" widths={[200, 400]} sizes="200px" alt={m.alt} imgClassName="transition-transform group-hover:scale-[1.03]" />
              <p className="mt-1 truncate text-xs text-muted">{m.originalName}{m.inUse === false && <span className="ml-1 text-accent">· unused</span>}</p>
            </button>
          </li>
        ))}
      </ul>
      <Pagination page={page} pages={q.data.pages} onPage={setPage} />
    </>
  );
}

export function MediaPicker({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (m: MediaItem) => void }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const uploader = useUploader();
  return (
    <Modal open={open} onClose={onClose} title="Choose an image" wide>
      <UploadPanel uploader={uploader} />
      <div className="my-5"><Input placeholder="Search by file name or description" aria-label="Search images" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      <MediaGrid page={page} setPage={setPage} search={search} onSelect={(m) => { onSelect(m); onClose(); }} />
    </Modal>
  );
}
