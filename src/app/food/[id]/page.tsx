import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Badge } from '@/components/Badge';
import { FoodActions } from '@/components/FoodActions';
import { FoodView } from '@/components/FoodView';
import { getFood } from '@/lib/queries';

export default function FoodPage({ params }: PageProps<'/food/[id]'>) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Food params={params} />
    </Suspense>
  );
}

async function Food({ params }: { params: PageProps<'/food/[id]'>['params'] }) {
  const { id } = await params;
  const food = getFood(id);
  if (!food) notFound();
  return (
    <article className="space-y-6">
      <header className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{food.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge kind={food.source} label={food.chainName ?? undefined} />
            {food.category && <span>{food.category}</span>}
            {food.grade && (
              <span title="Nutrient density grade (NRF9.3). A is the most nutrient-dense per calorie." className="rounded bg-line px-1.5 font-semibold text-ink">
                Grade {food.grade}
              </span>
            )}
          </div>
          {food.estimateRef && (
            <p className="mt-2 text-xs text-muted">
              Values marked estimated are borrowed from{' '}
              <a className="underline" href={`/food/${food.estimateRef.id}`}>
                {food.estimateRef.name}
              </a>
              .
            </p>
          )}
          {food.sourceUrl && (
            <p className="mt-1 text-xs text-muted">
              {food.source === 'chain' ? 'Macros from a 3rd-party nutrition database. ' : ''}
              <a className="underline" href={food.sourceUrl} target="_blank" rel="noreferrer">
                Source
              </a>
            </p>
          )}
        </div>
        <FoodActions id={food.id} name={food.name} />
      </header>
      <FoodView key={food.id} food={food} />
    </article>
  );
}
