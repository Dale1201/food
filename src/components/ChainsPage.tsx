'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Db } from '@/lib/db';
import { menuSummary } from '@/lib/menu';
import { getChain, listChains } from '@/lib/queries';
import { chainHref } from '@/lib/routes';
import { useDb } from '@/lib/useDb';
import { Badge } from './Badge';
import { FastFoodFinder } from './FastFoodFinder';
import { FoodRow } from './FoodRow';
import { NotFound } from './NotFound';
import { WithDb } from './WithDb';

export function ChainsPage() {
  const slug = useSearchParams().get('c');
  const { status } = useDb();
  const [openedLoading] = useState(status === 'loading');
  // The browser looks for the section in the address before the menu has loaded.
  useEffect(() => {
    if (openedLoading && status === 'ready') document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [openedLoading, status]);
  return <WithDb>{(db) => (slug ? <ChainMenu db={db} slug={slug} /> : <ChainList db={db} />)}</WithDb>;
}

function ChainList({ db }: { db: Db }) {
  const chains = useMemo(() => listChains(db), [db]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Fast food</h1>
        <p className="mt-1 text-xs text-muted">
          Australian menus. Macros come from the chain&apos;s own nutrition guide (official) or a 3rd-party database. Vitamins and minerals are estimated from
          a similar food.
        </p>
      </div>
      <FastFoodFinder db={db} chains={chains} />
      <section>
        <h2 className="mb-2 text-sm font-medium text-muted">Menus</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {chains.map((c) => (
            <Link key={c.slug} href={chainHref(c.slug)} className="rounded-lg border border-line bg-surface px-4 py-3 hover:border-accent">
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-muted">{menuSummary(c)}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

const sectionId = (category: string) => `menu-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

function ChainMenu({ db, slug }: { db: Db; slug: string }) {
  const chain = useMemo(() => getChain(db, slug), [db, slug]);
  if (!chain) return <NotFound message="That menu does not exist." href="/chains" link="All menus" />;
  const groups = [...Map.groupBy(chain.items, (i) => i.category ?? 'Other')];
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{chain.name}</h1>
        {groups.length > 1 && (
          <nav aria-label="Menu sections" className="mt-3 flex flex-wrap gap-2">
            {groups.map(([cat, items]) => (
              <a key={cat} href={`#${sectionId(cat)}`} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3 text-sm hover:border-accent sm:h-8">
                {cat}
                <span className="text-xs tabular-nums text-muted">{items.length}</span>
              </a>
            ))}
          </nav>
        )}
      </div>
      {groups.map(([cat, items]) => (
        <section key={cat} id={sectionId(cat)} className="scroll-mt-[calc(var(--safe-top)+5rem)]">
          <h2 className="mb-1 text-sm font-medium text-muted">{cat}</h2>
          <div className="divide-y divide-line">
            {items.map((f) => (
              <FoodRow key={f.id} food={f} badge={<Badge kind={f.quality === 'official' ? 'official' : 'reported'} />} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
