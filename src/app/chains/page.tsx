import Link from 'next/link';
import { listChains } from '@/lib/queries';
import type { Region } from '@/lib/types';

export default function ChainsPage() {
  const chains = listChains();
  const section = (region: Region, title: string, note: string) => (
    <section>
      <h2 className="text-sm font-medium">{title}</h2>
      <p className="mb-3 text-xs text-muted">{note}</p>
      <div className="grid grid-cols-3 gap-3">
        {chains
          .filter((c) => c.region === region)
          .map((c) => (
            <Link key={c.slug} href={`/chains/${c.slug}`} className="rounded-lg border border-line bg-surface px-4 py-3 hover:border-accent">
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
