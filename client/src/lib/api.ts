import type { MediaItem } from './types';

const BASE = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: any) {
    super(message);
  }
}

type Opts = { method?: string; body?: unknown; query?: Record<string, string | number | boolean | undefined | null | string[]>; signal?: AbortSignal };

function qs(query?: Opts['query']) {
  if (!query) return '';
  const p = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return;
    p.set(k, Array.isArray(v) ? v.join(',') : String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : '';
}

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${qs(opts.query)}`, {
      method: opts.method ?? 'GET',
      credentials: 'include',
      signal: opts.signal,
      headers: { 'X-Requested-With': 'amara', ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const quiet = path.startsWith('/auth/login') || path.startsWith('/auth/register') || path === '/auth/me';
    if (res.status === 401 && !quiet) window.dispatchEvent(new Event('amara:unauthorized'));
    throw new ApiError(res.status, data?.message ?? `Request failed (${res.status})`, data?.details);
  }
  return data as T;
}

/** Upload one image with progress reporting (XHR is used because fetch has no upload progress). */
export function uploadFile(file: File, onProgress: (pct: number) => void): Promise<MediaItem> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE}/admin/media`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'amara');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new ApiError(0, 'Network error during upload'));
    xhr.onload = () => {
      let data: any = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300 && data?.items?.[0]) resolve(data.items[0]);
      else reject(new ApiError(xhr.status, data?.message ?? `Upload failed (${xhr.status})`));
    };
    const form = new FormData();
    form.append('files', file);
    xhr.send(form);
  });
}
