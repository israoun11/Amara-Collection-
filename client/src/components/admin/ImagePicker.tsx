import { useState } from 'react';
import { SafeImage } from '../SafeImage';
import { Button, Input } from '../ui';
import { MediaPicker } from './MediaPicker';
import { emptySlot, type ImageSlot } from './common';

/** One managed image slot: preview, choose/replace, remove, alt text. Changes are only published when the form is saved. */
export function ImagePicker({ label, value, onChange, ratio = '4/5', hint }: { label: string; value: ImageSlot; onChange: (v: ImageSlot) => void; ratio?: string; hint?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className="eyebrow mb-2">{label}</p>
      <div className="max-w-[260px]"><SafeImage image={value.media} ratio={ratio} widths={[300, 600]} sizes="260px" alt={value.alt} /></div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      <div className="mt-3 flex gap-3">
        <Button variant="outline" className="px-4 py-2.5" onClick={() => setOpen(true)}>{value.media ? 'Replace' : 'Add image'}</Button>
        {value.media && <Button variant="link" onClick={() => onChange(emptySlot())}>Remove</Button>}
      </div>
      {value.media && <div className="mt-3 max-w-[260px]"><Input placeholder="Alt text (describe the image)" aria-label={`${label} alt text`} value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value })} /></div>}
      <MediaPicker open={open} onClose={() => setOpen(false)} onSelect={(m) => onChange({ media: m, alt: value.alt || m.alt })} />
    </div>
  );
}
