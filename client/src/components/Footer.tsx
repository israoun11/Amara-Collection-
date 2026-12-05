import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useCategories, useHome, useSettings } from '@/lib/queries';
import { Button, errMsg, Input } from './ui';

export function Footer() {
  const { data: home } = useHome();
  const { data: cats = [] } = useCategories();
  const { settings } = useSettings();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'ok' | 'error'; msg?: string }>({ kind: 'idle' });
  const social = [...(home?.footer.social ?? []), ...settings.social].filter((s, i, a) => a.findIndex((x) => x.url === s.url) === i);
  const col = 'space-y-2 text-sm text-muted [&_a:hover]:text-ink';

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: 'busy' });
    try {
      await api('/newsletter', { method: 'POST', body: { email } });
      setState({ kind: 'ok', msg: 'Thank you. You are subscribed.' });
      setEmail('');
    } catch (err) {
      setState({ kind: 'error', msg: errMsg(err) });
    }
  }
  return (
    <footer className="mt-32 border-t border-line">
      <div className="container-x grid gap-12 py-16 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="font-serif text-3xl tracking-wordmark">AMARA</p>
          <p className="mt-4 max-w-xs text-sm text-muted">{home?.footer.about}</p>
          <form onSubmit={subscribe} className="mt-8 max-w-sm" aria-label="Newsletter">
            <p className="eyebrow mb-2">{home?.footer.newsletterText || 'Newsletter'}</p>
            <div className="flex items-end gap-4">
              <Input type="email" required placeholder="Email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button variant="link" type="submit" disabled={state.kind === 'busy'}>Subscribe</Button>
            </div>
            {state.msg && <p role="status" className={`mt-2 text-xs ${state.kind === 'error' ? 'text-accent' : 'text-muted'}`}>{state.msg}</p>}
          </form>
        </div>
        <div>
          <p className="eyebrow mb-4">Shop</p>
          <ul className={col}>
            <li><Link to="/collections/all?sort=newest">New arrivals</Link></li>
            {cats.map((c) => <li key={c.id}><Link to={`/collections/${c.slug}`}>{c.name}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">Client care</p>
          <ul className={col}>
            <li><Link to="/pages/contact">Contact</Link></li>
            <li><Link to="/track-order">Track an order</Link></li>
            <li><Link to="/pages/shipping-returns">Shipping &amp; returns</Link></li>
            <li><Link to="/account">My account</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">AMARA</p>
          <ul className={col}>
            <li><Link to="/the-house">About AMARA</Link></li>
            <li><Link to="/pages/privacy">Privacy policy</Link></li>
            <li><Link to="/pages/terms">Terms &amp; conditions</Link></li>
            {social.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-6 text-center text-xs text-muted">© {new Date().getFullYear()} {settings.storeName}. All rights reserved.</div>
    </footer>
  );
}
