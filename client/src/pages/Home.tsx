import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useHome } from '@/lib/queries';
import type { Category, HomeData } from '@/lib/types';
import { cn, cdn } from '@/lib/format';
import { SafeImage, ImagePlaceholder } from '@/components/SafeImage';
import { CmsLink } from '@/components/CmsLink';
import { ErrorState, Spinner } from '@/components/ui';

const fade = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.8, ease: [0.22, 0.61, 0.36, 1] as any } };

export default function Home() {
  const { data, isLoading, error, refetch } = useHome();
  if (isLoading) return <div className="h-screen bg-surface"><Spinner /></div>;
  if (error || !data) return <div className="pt-24"><ErrorState message="The homepage could not be loaded." retry={() => void refetch()} /></div>;
  return (
    <>
      <Hero hero={data.hero} />
      <NewCollection c={data.newCollection} />
      <CategorySection title={data.categorySection} cats={data.categories ?? []} />
      <House c={data.house} />
    </>
  );
}

function Hero({ hero }: { hero: HomeData['hero'] }) {
  const desktop = hero.desktopImage ?? hero.mobileImage;
  const mobile = hero.mobileImage ?? hero.desktopImage;
  const light = !!desktop && hero.textTone === 'light';
  return (
    <section className="relative h-[100svh] min-h-[560px] w-full overflow-hidden bg-surface">
      {desktop ? (
        <picture>
          {mobile && <source media="(max-width: 767px)" srcSet={cdn(mobile.url, 900)} />}
          <img src={cdn(desktop.url, 2000)} alt={desktop.alt} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        </picture>
      ) : null}
      {!desktop && <ImagePlaceholder />}
      <div className={cn('absolute inset-x-0 bottom-0 container-x pb-[9vh]', light ? 'text-white' : 'text-ink')}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.15 }} className="max-w-xl">
          <h1 className="text-[clamp(40px,6vw,88px)] leading-[1.02]">{hero.headline}</h1>
          <p className="mt-5 text-[15px]">{hero.subline}</p>
          <CmsLink to={hero.ctaLink} className={cn('mt-8 inline-block border px-7 py-4 text-[11px] uppercase tracking-[0.18em] transition-colors', light ? 'border-white hover:bg-white hover:text-ink' : 'border-ink hover:bg-ink hover:text-white')}>
            {hero.ctaLabel}
          </CmsLink>
        </motion.div>
      </div>
    </section>
  );
}

function NewCollection({ c }: { c: HomeData['newCollection'] }) {
  return (
    <section className="container-x pt-24 md:pt-40">
      <div className="grid items-end gap-10 md:grid-cols-12 md:gap-6">
        <motion.div {...fade} className="md:col-span-7"><SafeImage image={c.image} ratio="4/5" sizes="(min-width:768px) 58vw, 100vw" alt={c.image?.alt || c.title} /></motion.div>
        <motion.div {...fade} className="md:col-span-4 md:col-start-9 md:pb-4">
          <h2 className="mt-4 text-[clamp(34px,4vw,56px)] leading-[1.05]">{c.title}</h2>
          <p className="mt-5 max-w-sm text-muted">{c.text}</p>
          <CmsLink to={c.ctaLink} className="link-line mt-8 inline-block">{c.ctaLabel}</CmsLink>
        </motion.div>
      </div>
    </section>
  );
}

function CategorySection({ title, cats }: { title: HomeData['categorySection']; cats: Category[] }) {
  if (!cats.length) return null;
  return (
    <section className="container-x pt-24 md:pt-40">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div><h2 className="text-[clamp(28px,3vw,44px)]">{title.title}</h2>{title.subtitle && <p className="mt-2 text-muted">{title.subtitle}</p>}</div>
        <Link to="/collections/all" className="link-line">View all</Link>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-5 md:gap-x-6">
        {cats.map((c, i) => (
          <motion.div key={c.id} {...fade} className={cn(i % 2 === 1 && 'md:mt-16', cats.length % 2 === 1 && i === cats.length - 1 && 'col-span-2 md:col-span-1')}>
            <Link to={`/collections/${c.slug}`} className="group block" aria-label={`Shop ${c.name}`}>
              <div className="overflow-hidden"><SafeImage image={c.image} ratio="3/4" sizes="(min-width:768px) 20vw, 50vw" alt={c.image?.alt || c.name} imgClassName="transition-transform duration-[1200ms] group-hover:scale-[1.03]" /></div>
              <div className="mt-4 flex items-baseline justify-between"><h3 className="text-xl">{c.name}</h3><span className="text-[11px] uppercase tracking-nav text-muted transition-colors group-hover:text-accent">Shop →</span></div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function House({ c }: { c: HomeData['house'] }) {
  return (
    <section className="container-x pt-24 md:pt-40">
      <div className="grid items-center gap-10 md:grid-cols-2 md:gap-24">
        <motion.div {...fade}><SafeImage image={c.image} ratio="4/5" sizes="(min-width:768px) 50vw, 100vw" alt={c.image?.alt || c.title} /></motion.div>
        <motion.div {...fade} className="max-w-md">
          <p className="eyebrow">The House</p>
          <h2 className="mt-4 text-[clamp(32px,3.6vw,52px)] leading-[1.05]">{c.title}</h2>
          <p className="mt-5 text-muted">{c.text}</p>
          <CmsLink to={c.ctaLink} className="link-line mt-8 inline-block">{c.ctaLabel}</CmsLink>
        </motion.div>
      </div>
    </section>
  );
}