'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { dayItemCount, parseDay } from '@/lib/day';
import { parseSavedList, useStore } from '@/lib/store';

const LINKS = [
  ['/', 'Search'],
  ['/chains', 'Fast food'],
  ['/finder', 'High in…'],
  ['/compare', 'Compare'],
  ['/day', 'My day'],
  ['/profile', 'Profile'],
] as const;

export function StaticNavLinks({ active = null, compareCount = 0, dayCount = 0 }: { active?: string | null; compareCount?: number; dayCount?: number }) {
  return (
    <div className="flex gap-5 text-sm">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={active === href ? 'text-ink' : 'text-muted hover:text-ink'}>
          {label}
          {href === '/compare' && compareCount > 0 && ` (${compareCount})`}
          {href === '/day' && dayCount > 0 && ` (${dayCount})`}
        </Link>
      ))}
    </div>
  );
}

export function NavLinks() {
  const path = usePathname();
  const [compare] = useStore('compare', parseSavedList);
  const [day] = useStore('day', parseDay);
  const active = LINKS.find(([href]) => (href === '/' ? path === '/' : path.startsWith(href)))?.[0] ?? null;
  return <StaticNavLinks active={active} compareCount={compare.length} dayCount={dayItemCount(day)} />;
}
