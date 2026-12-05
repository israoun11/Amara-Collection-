import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCategories, useHome, useMoney } from '@/lib/queries';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Category, ProductList } from '@/lib/types';
import { useCart } from '@/context/Cart';
import { useWishlist } from '@/context/Wishlist';
import { useAuth } from '@/context/Auth';
import { cn } from '@/lib/format';
import { SafeImage } from './SafeImage';

type MegaKey = 'women' | 'collections' | null;

export function Header() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const { data: home } = useHome();
  const { data: cats = [] } = useCategories();
  const cart = useCart();
  const wish = useWishlist();
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState<MegaKey>(null);
  const [hoverCat, setHoverCat] = useState<Category | null>(null);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const closeTimer = useRef<number>();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { setMega(null); setMobile(false); setSearch(false); }, [pathname]);

  const isHome = pathname === '/';
  const heroHasImage = !!(home?.hero.desktopImage || home?.hero.mobileImage);
  const transparent = isHome && !scrolled && !mega && !mobile && !search;
  // White text only when it sits over a real photograph that the admin marked as dark enough.
  const light = transparent && heroHasImage && home?.hero.textTone === 'light';
  const openMega = (k: MegaKey) => { window.clearTimeout(closeTimer.current); setMega(k); };
  const closeMega = () => { closeTimer.current = window.setTimeout(() => setMega(null), 120); };
  const megaCat = hoverCat ?? cats[0] ?? null;
  const link = 'nav-link transition-opacity hover:opacity-60';

  return (
    <>
      <header
        onMouseLeave={closeMega}
        onMouseEnter={() => window.clearTimeout(closeTimer.current)}
        className={cn('fixed inset-x-0 top-0 z-40 border-b transition-[background-color,color,border-color] duration-500', transparent ? 'border-transparent bg-transparent' : 'border-line bg-white', light ? 'text-white' : 'text-ink')}
      >
        <div className="container-x grid h-[72px] grid-cols-[1fr_auto_1fr] items-center">
          <nav aria-label="Primary" className="flex items-center gap-8">
            <button className={cn(link, 'md:hidden')} onClick={() => setMobile(true)} aria-label="Open menu">Menu</button>
            <div className="hidden items-center gap-8 md:flex">
              <Link to="/collections/all" className={link} onMouseEnter={() => openMega('women')} onFocus={() => openMega('women')}>Women</Link>
              <Link to="/collections/all?sort=newest" className={link} onMouseEnter={() => setMega(null)}>New Arrivals</Link>
              <Link to="/collections/all" className={link} onMouseEnter={() => openMega('collections')} onFocus={() => openMega('collections')}>Collections</Link>
              <Link to="/the-house" className={link} onMouseEnter={() => setMega(null)}>The House</Link>
            </div>
          </nav>
          <Link to="/" aria-label="AMARA home" className="pl-[0.34em] font-serif text-[22px] tracking-wordmark md:text-[28px]">AMARA</Link>
          <nav aria-label="Account and bag" className="flex items-center justify-end gap-5 md:gap-8">
            <button className={link} onClick={() => setSearch(true)}>Search</button>
            <Link to={user ? '/account' : '/login'} className={cn(link, 'hidden md:inline')}>{user ? 'Account' : 'Sign in'}</Link>
            <Link to="/wishlist" className={cn(link, 'hidden md:inline')}>Wishlist{wish.ids.length ? ` (${wish.ids.length})` : ''}</Link>
            <button className={link} onClick={cart.open} aria-label={`Shopping bag, ${cart.count} items`}>Bag{cart.count ? ` (${cart.count})` : ''}</button>
          </nav>
        </div>

        {mega && (
          <div className="absolute inset-x-0 top-full hidden border-b border-line bg-white text-ink md:block" onMouseEnter={() => openMega(mega)}>
            <div className="container-x grid grid-cols-[1fr_1fr_300px] gap-12 py-12">
              <div>
                <p className="eyebrow mb-5">{mega === 'women' ? 'Women' : 'Collections'}</p>
                <ul className="space-y-2">
                  {cats.map((c) => (
                    <li key={c.id}><Link to={`/collections/${c.slug}`} onMouseEnter={() => setHoverCat(c)} onFocus={() => setHoverCat(c)} className="font-serif text-2xl transition-colors hover:text-accent">{c.name}</Link></li>
                  ))}
                  {!cats.length && <li className="text-sm text-muted">Collections will appear here.</li>}
                </ul>
              </div>
              <div>
                <p className="eyebrow mb-5">Discover</p>
                <ul className="space-y-3 text-sm">
                  <li><Link to="/collections/all?sort=newest" className="hover:text-accent">New arrivals</Link></li>
                  <li><Link to="/collections/all" className="hover:text-accent">All pieces</Link></li>
                  <li><Link to="/wishlist" className="hover:text-accent">Wishlist</Link></li>
                  <li><Link to="/the-house" className="hover:text-accent">The House of AMARA</Link></li>
                </ul>
              </div>
              <div>
                <SafeImage image={mega === 'women' ? megaCat?.image : home?.campaign.mainImage ?? megaCat?.image} ratio="4/5" sizes="300px" widths={[400, 700]} alt={megaCat?.name ?? ''} />
                {megaCat && <p className="mt-3 text-xs uppercase tracking-nav text-muted">{mega === 'women' ? megaCat.name : home?.campaign.title}</p>}
              </div>
            </div>
          </div>
        )}
      </header>

      {mobile && <MobileMenu cats={cats} onClose={() => setMobile(false)} />}
      {search && <SearchOverlay onClose={() => setSearch(false)} onSubmit={(q) => { setSearch(false); nav(`/search?q=${encodeURIComponent(q)}`); }} />}
    </>
  );
}

function MobileMenu({ cats, onClose }: { cats: Category[]; onClose: () => void }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(true);
  const row = 'block border-b border-line py-4 font-serif text-2xl';
  return (
    <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 overflow-auto bg-white px-5 pb-10 pt-5">
      <div className="mb-6 flex items-center justify-between">
        <span className="pl-[0.34em] font-serif text-[22px] tracking-wordmark">AMARA</span>
        <button className="nav-link" onClick={onClose}>Close</button>
      </div>
      <button className={cn(row, 'flex w-full items-center justify-between text-left')} aria-expanded={open} onClick={() => setOpen(!open)}>Women <span className="text-base">{open ? '−' : '+'}</span></button>
      {open && (
        <div className="border-b border-line pb-3 pl-4">
          <Link to="/collections/all" className="block py-2 text-sm">All pieces</Link>
          {cats.map((c) => <Link key={c.id} to={`/collections/${c.slug}`} className="block py-2 text-sm">{c.name}</Link>)}
        </div>
      )}
      <Link to="/collections/all?sort=newest" className={row}>New Arrivals</Link>
      <Link to="/collections/all" className={row}>Collections</Link>
      <Link to="/the-house" className={row}>The House</Link>
      <Link to="/wishlist" className={row}>Wishlist</Link>
      <Link to={user ? '/account' : '/login'} className={row}>{user ? 'Account' : 'Sign in'}</Link>
      <Link to="/track-order" className={row}>Track an order</Link>
      {user && <button className="mt-6 text-xs uppercase tracking-nav text-muted" onClick={() => { void logout(); onClose(); }}>Sign out</button>}
    </div>
  );
}

function SearchOverlay({ onClose, onSubmit }: { onClose: () => void; onSubmit: (q: string) => void }) {
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const money = useMoney();
  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  const res = useQuery({ queryKey: ['search', dq], enabled: dq.length >= 2, queryFn: () => api<ProductList>('/products', { query: { q: dq, limit: 6 } }) });
  return (
    <div role="dialog" aria-modal="true" aria-label="Search" className="fixed inset-0 z-50 overflow-auto bg-white">
      <div className="container-x pt-8">
        <div className="flex justify-end"><button className="nav-link" onClick={onClose}>Close</button></div>
        <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) onSubmit(q.trim()); }} className="mx-auto mt-10 max-w-3xl">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search AMARA" aria-label="Search" className="w-full border-0 border-b border-ink bg-white pb-3 font-serif text-3xl outline-none placeholder:text-muted/50 md:text-5xl" />
        </form>
        <div className="mx-auto mt-8 max-w-3xl pb-16">
          {dq.length >= 2 && res.isLoading && <p className="text-sm text-muted">Searching…</p>}
          {res.data && res.data.items.length === 0 && <p className="text-sm text-muted">No results for “{dq}”.</p>}
          <ul>
            {res.data?.items.map((p) => (
              <li key={p.id}>
                <Link to={`/product/${p.slug}`} className="grid grid-cols-[64px_1fr_auto] items-center gap-5 border-b border-line py-4 hover:text-accent">
                  <SafeImage image={p.images[0]} ratio="3/4" sizes="64px" widths={[160, 320]} />
                  <span>{p.name}</span><span className="text-muted">{money(p.effectivePrice)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {res.data && res.data.total > 6 && <button className="link-line mt-6" onClick={() => onSubmit(dq)}>View all {res.data.total} results</button>}
        </div>
      </div>
    </div>
  );
}
