import Link from 'next/link';
import { Suspense } from 'react';
import { NavLinks, StaticNavLinks } from './NavLinks';

export function Nav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg pt-(--safe-top) sm:static">
      <nav className="mx-auto flex max-w-5xl items-center gap-8 px-4 py-3 sm:px-6 sm:py-4">
        <Link href="/" className="font-semibold tracking-tight">
          Nutri
        </Link>
        <Suspense fallback={<StaticNavLinks />}>
          <NavLinks />
        </Suspense>
      </nav>
    </header>
  );
}
