import { Link, useParams } from 'react-router-dom';
import { useHome, useSettings } from '@/lib/queries';
import { SafeImage } from '@/components/SafeImage';
import { EmptyState } from '@/components/ui';

const PAGES: Record<string, { title: string; key: 'privacy' | 'terms' | 'shippingReturns' | 'contact' }> = {
  privacy: { title: 'Privacy policy', key: 'privacy' },
  terms: { title: 'Terms & conditions', key: 'terms' },
  'shipping-returns': { title: 'Shipping & returns', key: 'shippingReturns' },
  contact: { title: 'Contact', key: 'contact' },
};

export function PolicyPage() {
  const { key = '' } = useParams();
  const { settings } = useSettings();
  const def = PAGES[key];
  if (!def) return <NotFound />;
  const text = def.key === 'contact' ? '' : settings.policies[def.key];
  const c = settings.contact;
  return (
    <div className="container-x max-w-3xl py-14 md:py-24">
      <h1 className="text-[clamp(34px,4vw,56px)]">{def.title}</h1>
      {def.key === 'contact' ? (
        c.email || c.phone || c.address ? (
          <dl className="mt-10 space-y-6 text-sm">
            {c.email && <div><dt className="eyebrow">Email</dt><dd className="mt-1"><a className="underline hover:text-accent" href={`mailto:${c.email}`}>{c.email}</a></dd></div>}
            {c.phone && <div><dt className="eyebrow">Telephone</dt><dd className="mt-1">{c.phone}</dd></div>}
            {c.address && <div><dt className="eyebrow">Address</dt><dd className="mt-1 whitespace-pre-line">{c.address}</dd></div>}
          </dl>
        ) : <p className="mt-10 text-sm text-muted">Contact details have not been published yet.</p>
      ) : text ? <div className="mt-10 whitespace-pre-line text-sm leading-7 text-muted">{text}</div> : <p className="mt-10 text-sm text-muted">This page has not been published yet.</p>}
    </div>
  );
}

export function TheHouse() {
  const { data: home } = useHome();
  const { settings } = useSettings();
  const h = home?.house;
  return (
    <div className="container-x py-14 md:py-24">
      <div className="grid items-center gap-10 md:grid-cols-2 md:gap-24">
        <SafeImage image={h?.image} ratio="4/5" sizes="(min-width:768px) 50vw, 100vw" alt={h?.title} />
        <div className="max-w-md"><p className="eyebrow">The House</p><h1 className="mt-4 text-[clamp(34px,4vw,56px)] leading-[1.05]">{h?.title ?? 'The House of AMARA'}</h1><p className="mt-5 text-muted">{h?.text}</p>{settings.policies.about && <p className="mt-5 whitespace-pre-line text-sm text-muted">{settings.policies.about}</p>}<Link to="/collections/all" className="link-line mt-8 inline-block">Discover the collection</Link></div>
      </div>
    </div>
  );
}

export function NotFound() {
  return <EmptyState title="Page not found" text="The page you are looking for does not exist." action={<Link to="/" className="link-line">Return home</Link>} />;
}
