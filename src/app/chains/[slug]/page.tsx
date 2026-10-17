import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FoodRow } from '@/components/FoodRow';
import { getChain } from '@/lib/queries';

export default function ChainPage({ params }: PageProps<'/chains/[slug]'>) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Chain params={params} />
    </Suspense>
  );
}

async function Chain({ params }: { params: PageProps<'/chains/[slug]'>['params'] }) {
  const { slug } = await params;
  const chain = getChain(slug);
  if (!chain) notFound();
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
