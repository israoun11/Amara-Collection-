import { createContext, forwardRef, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/format';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'solid' | 'outline' | 'link'; full?: boolean };
export const Button = forwardRef<HTMLButtonElement, BtnProps>(({ variant = 'solid', full, className, type = 'button', ...p }, ref) => (
  <button
    ref={ref}
    type={type}
    className={cn(
      'inline-flex items-center justify-center text-[11px] uppercase tracking-[0.18em] transition-colors disabled:cursor-not-allowed disabled:opacity-40',
      variant === 'solid' && 'bg-ink px-7 py-4 text-white hover:bg-accent',
      variant === 'outline' && 'border border-ink px-7 py-4 hover:bg-ink hover:text-white',
      variant === 'link' && 'border-b border-ink pb-0.5 hover:border-accent hover:text-accent',
      full && 'w-full',
      className,
    )}
    {...p}
  />
));
Button.displayName = 'Button';

const field = 'w-full border-0 border-b border-ink/60 bg-white py-2.5 text-sm font-light outline-none transition-colors placeholder:text-muted/60 focus:border-accent rounded-none';
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} className={cn(field, className)} {...p} />);
Input.displayName = 'Input';
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => <textarea ref={ref} rows={4} className={cn(field, 'resize-y border', 'px-3', className)} {...p} />);
Textarea.displayName = 'Textarea';
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => <select ref={ref} className={cn(field, 'cursor-pointer', className)} {...p} />);
Select.displayName = 'Select';

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="eyebrow mb-1 block">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs text-accent">{error}</span>}
    </label>
  );
}

export const Spinner = ({ label = 'Loading' }: { label?: string }) => (
  <div role="status" aria-label={label} className="flex justify-center py-16">
    <span className="h-5 w-5 animate-spin rounded-full border border-line border-t-ink" />
  </div>
);

export const EmptyState = ({ title, text, action }: { title: string; text?: string; action?: ReactNode }) => (
  <div className="mx-auto max-w-md py-24 text-center">
    <h2 className="text-2xl">{title}</h2>
    {text && <p className="mt-3 text-sm text-muted">{text}</p>}
    {action && <div className="mt-8">{action}</div>}
  </div>
);

export const ErrorState = ({ message, retry }: { message: string; retry?: () => void }) => (
  <div role="alert" className="mx-auto max-w-md py-24 text-center">
    <h2 className="text-2xl">Something went wrong</h2>
    <p className="mt-3 text-sm text-muted">{message}</p>
    {retry && <div className="mt-8"><Button variant="outline" onClick={retry}>Try again</Button></div>}
  </div>
);

export function Modal({ open, onClose, title, children, side, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; side?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-ink/35" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'absolute flex max-h-full flex-col overflow-auto bg-white p-6 outline-none md:p-8',
          side ? 'inset-y-0 right-0 w-full max-w-[440px]' : cn('left-1/2 top-1/2 w-[94vw] -translate-x-1/2 -translate-y-1/2', wide ? 'max-w-4xl' : 'max-w-lg'),
        )}
      >
        <div className="mb-6 flex items-start justify-between gap-6">
          <h2 className="text-2xl">{title}</h2>
          <button onClick={onClose} className="nav-link hover:text-accent" aria-label="Close">Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

type Toast = { id: number; text: string; tone: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, tone?: 'ok' | 'error') => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, tone }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-[120] flex -translate-x-1/2 flex-col gap-2">
        {list.map((t) => (
          <div key={t.id} className={cn('px-5 py-3 text-xs tracking-wide text-white', t.tone === 'error' ? 'bg-accent' : 'bg-ink')}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
