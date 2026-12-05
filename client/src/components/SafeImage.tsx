import { useEffect, useState } from 'react';
import type { ApiImage } from '@/lib/types';
import { cdn, cn, srcSet } from '@/lib/format';

type Props = {
  image?: ApiImage | { url: string; alt?: string; width?: number; height?: number } | null;
  alt?: string;
  /** CSS aspect-ratio, e.g. "3/4". Reserves space so the layout never shifts. */
  ratio?: string;
  widths?: number[];
  sizes?: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  contain?: boolean;
};

export function ImagePlaceholder({ className }: { className?: string }) {
  return (
    <div data-testid="image-placeholder" aria-hidden="true" className={cn('absolute inset-0 flex items-center justify-center bg-surface', className)}>
      <span className="select-none font-serif text-[clamp(14px,2.2vw,22px)] tracking-[0.5em] text-[#d4d4d4]">AMARA</span>
    </div>
  );
}

/** Never shows a broken-image icon: empty or failing images fall back to a designed placeholder at the same dimensions. */
export function SafeImage({ image, alt = '', ratio, widths = [480, 800, 1200, 1600], sizes = '100vw', className, imgClassName, eager, contain }: Props) {
  const url = image?.url;
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [url]);
  const showImg = !!url && !failed;
  return (
    <div className={cn('relative w-full overflow-hidden bg-surface', className)} style={ratio ? { aspectRatio: ratio } : undefined}>
      {(!showImg || !loaded) && <ImagePlaceholder />}
      {showImg && (
        <img
          src={cdn(url!, widths[Math.min(2, widths.length - 1)])}
          srcSet={srcSet(url!, widths)}
          sizes={sizes}
          alt={alt || image?.alt || ''}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn('absolute inset-0 h-full w-full transition-opacity duration-500', contain ? 'object-contain' : 'object-cover', loaded ? 'opacity-100' : 'opacity-0', imgClassName)}
        />
      )}
    </div>
  );
}
