import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/Auth';
import { Spinner, EmptyState } from '@/components/ui';
import { cn } from '@/lib/format';

const NAV = [['/admin', 'Overview', true], ['/admin/products', 'Products'], ['/admin/categories', 'Categories'], ['/admin/homepage', 'Homepage'], ['/admin/media', 'Media library'], ['/admin/orders', 'Orders'], ['/admin/customers', 'Customers'], ['/admin/settings', 'Settings']] as const;

/** Frontend guard only for UX. The API enforces administrator access on every /api/admin request. */
export function AdminGuard() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (user.role !== 'admin') return <EmptyState title="Access denied" text="This area is reserved for administrators." action={<Link to="/" className="link-line">Return to the store</Link>} />;
  return <AdminLayout />;
}

function AdminLayout() {
  const { user, logout } = useAuth();
  const item = ({ isActive }: { isActive: boolean }) => cn('block px-4 py-2.5 text-sm', isActive ? 'bg-ink text-white' : 'text-muted hover:text-ink');
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-line p-5 md:min-h-screen md:border-b-0 md:border-r">
        <Link to="/admin" className="block pl-[0.34em] font-serif text-2xl tracking-wordmark">AMARA</Link>
        <p className="eyebrow mb-6 mt-1">Administration</p>
        <nav aria-label="Admin" className="flex flex-wrap gap-1 md:block">
          {NAV.map(([to, label, end]) => <NavLink key={to} to={to} end={!!end} className={item}>{label}</NavLink>)}
        </nav>
        <div className="mt-8 hidden text-xs text-muted md:block"><p className="truncate">{user?.email}</p><Link to="/" className="mt-3 block underline hover:text-accent">View store</Link><button className="mt-2 underline hover:text-accent" onClick={() => void logout()}>Sign out</button></div>
      </aside>
      <main className="p-5 md:p-10"><Outlet /></main>
    </div>
  );
}
