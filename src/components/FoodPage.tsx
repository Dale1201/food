'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import type { Db } from '@/lib/db';
import { macroSource } from '@/lib/menu';
import { photoFor } from '@/lib/photo';
import { getFood } from '@/lib/queries';
import { foodHref } from '@/lib/routes';
import { parseGrams } from '@/lib/serving';
import { forgetFoods } from '@/lib/store';
import { Badge } from './Badge';
import { CustomFoodNote } from './CustomFoodNote';
import { FoodActions } from './FoodActions';
import { FoodPhoto } from './FoodPhoto';
import { FoodView } from './FoodView';
import { NotFound } from './NotFound';
import { WithDb } from './WithDb';

export function FoodPage() {
  const params = useSearchParams();
  const id = params.get('id') ?? '';
  const grams = parseGrams(params.get('g') ?? '') ?? undefined;
  return <WithDb>{(db) => <Food key={`${id}:${grams}`} db={db} id={id} grams={grams} />}</WithDb>;
}

function MissingFood({ id }: { id: string }) {
  useEffect(() => forgetFoods([id]), [id]);
  return <NotFound message="That food does not exist." href="/" link="Back to search" />;
}

function Food({ db, id, grams }: { db: Db; id: string; grams?: number }) {
  const food = useMemo(() => getFood(db, id), [db, id]);
  if (!food) return <MissingFood id={id} />;
  const photo = photoFor(food);
  return (
    <article className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {photo && <FoodPhoto photo={photo} />}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{food.plainName}</h1>
            {food.plainName !== food.name && <p className="mt-1 text-sm text-muted">{food.name}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <Badge kind={food.source} label={food.chainName ?? undefined} />
              {food.category && <span>{food.category}</span>}
              {food.grade && (
                <span title={`Health score ${Math.round(food.score!)} out of 100`} className="rounded bg-line px-1.5 font-semibold text-ink">
                  Grade {food.grade}
                </span>
              )}
            </div>
            {food.description && <p className="mt-3 max-w-prose text-sm">{food.description}</p>}
            {food.estimateRef && (
              <p className="mt-2 text-xs text-muted">
                Values marked estimated are borrowed from{' '}
                {food.estimateRef.id ? (
                  <Link className="underline" href={foodHref(food.estimateRef.id)}>
                    {food.estimateRef.name}
                  </Link>
                ) : (
                  <a className="underline" href={food.estimateRef.url ?? undefined} target="_blank" rel="noreferrer">
                    {food.estimateRef.name} (US data)
                  </a>
                )}
                .
              </p>
            )}
            {food.sourceUrl && (
              <p className="mt-1 text-xs text-muted">
                {food.source === 'chain' ? `${macroSource(food.nutrients)} ` : ''}
                <a className="underline" href={food.sourceUrl} target="_blank" rel="noreferrer">
                  Source
                </a>
              </p>
            )}
            {food.source === 'custom' && <CustomFoodNote id={food.id} />}
          </div>
        </div>
        <FoodActions id={food.id} name={food.plainName} />
      </header>
      <FoodView db={db} food={food} initialGrams={grams} />
    </article>
  );
}
