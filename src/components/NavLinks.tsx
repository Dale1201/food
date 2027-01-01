'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { dayItemCount, parseDay } from '@/lib/day';
import { parseSavedList, useStore } from '@/lib/store';

const LINKS = [
  { href: '/', label: 'Search', icon: 'M17 17l4 4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z' },
  { href: '/chains', label: 'Fast food', icon: 'M4 10a8 6 0 0 1 16 0ZM3 14h18M5 18h14a0 0 0 0 1 0 0 2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z' },
  { href: '/finder', label: 'High in…', icon: 'M5 20v-6M12 20V4M19 20v-10' },
  // The phone's tab bar has no room for a seventh tab, so phones reach the map from the home and "High in" pages.
  { href: '/map', label: 'Food map', icon: null },
  { href: '/compare', label: 'Compare', icon: 'M4 4h6v16H4ZM14 4h6v16h-6Z' },
  { href: '/day', label: 'My day', icon: 'M4 6h16v14H4ZM4 10h16M8 3v4M16 3v4' },
  { href: '/profile', label: 'Profile', icon: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0' },
] as const;

export function StaticNavLinks({ active = null, compareCount = 0, dayCount = 0 }: { active?: string | null; compareCount?: number; dayCount?: number }) {
  const counts: Partial<Record<string, number>> = { '/compare': compareCount, '/day': dayCount };
  return (
    <div className="flex text-sm max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-40 max-sm:border-t max-sm:border-line max-sm:bg-surface max-sm:pr-(--safe-right) max-sm:pb-(--safe-bottom) max-sm:pl-(--safe-left) sm:gap-5">
      {LINKS.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active === href ? 'page' : undefined}
          className={`${icon ? 'max-sm:flex' : 'max-sm:hidden'} max-sm:h-14 max-sm:flex-1 max-sm:flex-col max-sm:items-center max-sm:justify-center max-sm:gap-1 max-sm:whitespace-nowrap max-sm:text-[11px] max-sm:leading-none ${
            active === href ? 'text-accent sm:text-ink' : 'text-muted hover:text-ink'
          }`}
        >
          {icon && (
            <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current stroke-[1.75] sm:hidden" strokeLinecap="round" strokeLinejoin="round">
              <path d={icon} />
            </svg>
          )}
          <span>
            {label}
            {!!counts[href] && ` (${counts[href]})`}
          </span>
        </Link>
      ))}
    </div>
  );
}

export function NavLinks() {
  const path = usePathname();
  const [compare] = useStore('compare', parseSavedList);
  const [day] = useStore('day', parseDay);
  const active = LINKS.find(({ href }) => (href === '/' ? path === '/' : path.startsWith(href)))?.href ?? null;
  return <StaticNavLinks active={active} compareCount={compare.length} dayCount={dayItemCount(day)} />;
}
