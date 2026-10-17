import { Suspense } from 'react';
import { CompareLoader } from '@/components/CompareLoader';
import { CompareView } from '@/components/CompareView';
import { getFoods } from '@/lib/queries';

export default function ComparePage({ searchParams }: PageProps<'/compare'>) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Compare</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Comparison searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Comparison({ searchParams }: { searchParams: PageProps<'/compare'>['searchParams'] }) {
  const { ids } = await searchParams;
  const list = typeof ids === 'string' ? ids.split(',').filter(Boolean).slice(0, 4) : [];
  const foods = getFoods(list);
  return foods.length ? <CompareView foods={foods} /> : <CompareLoader />;
}
