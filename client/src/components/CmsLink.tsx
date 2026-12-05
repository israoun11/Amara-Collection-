import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

/** Renders an editor-provided link: internal paths use the router, absolute URLs open normally. Renders nothing when empty. */
export function CmsLink({ to, className, children }: { to?: string; className?: string; children: ReactNode }) {
  if (!to) return null;
  return /^https?:\/\//.test(to) ? (
    <a href={to} className={className} rel="noopener noreferrer">{children}</a>
  ) : (
    <Link to={to} className={className}>{children}</Link>
  );
}
