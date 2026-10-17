import Link from 'next/link';
import { Suspense } from 'react';
import { NavLinks, StaticNavLinks } from './NavLinks';

export function Nav() {
  return (
    <nav className="mx-auto flex max-w-5xl items-center gap-8 px-6 py-4">
      <Link href="/" className="font-semibold tracking-tight">
        Nutri
      </Link>
      <Suspense fallback={<StaticNavLinks />}>
        <NavLinks />
      </Suspense>
    </nav>
  );
}
