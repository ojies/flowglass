'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PAGES = [
  ['/', 'Yield & risk'], ['/etf-flows', 'ETF flows'], ['/holders', 'Who holds it'], ['/absorption', 'Who’s absorbing it'],
  ['/use', 'Is it used'], ['/money', 'Against other money'], ['/methods', 'Methods'],
] as const;

export function Nav() {
  const here = usePathname();
  return (
    <nav aria-label="Pages">
      {PAGES.map(([href, label]) => <Link key={href} href={href} aria-current={here === href ? 'page' : undefined}>{label}</Link>)}
    </nav>
  );
}
