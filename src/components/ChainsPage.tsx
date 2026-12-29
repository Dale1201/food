'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import type { Db } from '@/lib/db';
import { getChain, listChains } from '@/lib/queries';
import { chainHref } from '@/lib/routes';
import type { Region } from '@/lib/types';
import { FoodRow } from './FoodRow';
import { NotFound } from './NotFound';
import { WithDb } from './WithDb';

export function ChainsPage() {
  const slug = useSearchParams().get('c');
  return <WithDb>{(db) => (slug ? <ChainMenu db={db} slug={slug} /> : <ChainList db={db} />)}</WithDb>;
}

function ChainList({ db }: { db: Db }) {
  const chains = useMemo(() => listChains(db), [db]);
  const section = (region: Region, title: string, note: string) => (
    <section>
      <h2 className="text-sm font-medium">{title}</h2>
      <p className="mb-3 text-xs text-muted">{note}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {chains
          .filter((c) => c.region === region)
          .map((c) => (
            <Link key={c.slug} href={chainHref(c.slug)} className="rounded-lg border border-line bg-surface px-4 py-3 hover:border-accent">
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-muted">{c.count} items</div>
            </Link>
          ))}
      </div>
    </section>
  );
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">Fast food</h1>
      {section('au', 'Australian menus', 'Macros from a 3rd-party nutrition database; vitamins and minerals estimated from a similar food.')}
      {section('us', 'US menus (USDA)', 'Fully analysed US recipes. Australian versions may differ.')}
    </div>
  );
}

function ChainMenu({ db, slug }: { db: Db; slug: string }) {
  const chain = useMemo(() => getChain(db, slug), [db, slug]);
  if (!chain) return <NotFound message="That menu does not exist." href="/chains" link="All menus" />;
  const groups = Map.groupBy(chain.items, (i) => i.category ?? 'Other');
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">{chain.name}</h1>
      {[...groups].map(([cat, items]) => (
        <section key={cat}>
          <h2 className="mb-1 text-sm font-medium text-muted">{cat}</h2>
          <div className="divide-y divide-line">
            {items.map((f) => (
              <FoodRow key={f.id} food={f} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
