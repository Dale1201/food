'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { parseSavedList, useStore } from '@/lib/store';

const LINKS = [
  ['/', 'Search'],
  ['/chains', 'Fast food'],
  ['/finder', 'High in…'],
  ['/compare', 'Compare'],
  ['/profile', 'Profile'],
] as const;

export function StaticNavLinks({ active = null, compareCount = 0 }: { active?: string | null; compareCount?: number }) {
  return (
    <div className="flex gap-5 text-sm">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={active === href ? 'text-ink' : 'text-muted hover:text-ink'}>
          {label}
          {href === '/compare' && compareCount > 0 && ` (${compareCount})`}
        </Link>
      ))}
    </div>
  );
}

export function NavLinks() {
  const path = usePathname();
  const [compare] = useStore('compare', parseSavedList);
  const active = LINKS.find(([href]) => (href === '/' ? path === '/' : path.startsWith(href)))?.[0] ?? null;
  return <StaticNavLinks active={active} compareCount={compare.length} />;
}
