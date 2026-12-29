'use client';
import { useMemo, useState } from 'react';
import {
  addItem,
  addSavedMeal,
  dayItemCount,
  deleteSavedMeal,
  emptyDay,
  itemGrams,
  MEALS,
  parseDay,
  parseSavedMeals,
  removeItem,
  saveMeal,
  updateItem,
} from '@/lib/day';
import { goalProgress, parseGoals } from '@/lib/goals';
import { useIsClient, useStore } from '@/lib/store';
import { getFood as queryFood } from '@/lib/queries';
import { proteinSplit } from '@/lib/protein';
import { scale } from '@/lib/serving';
import { entriesFor, totalsFor } from '@/lib/totals';
import { useDb, type DbState } from '@/lib/useDb';
import { toast } from '../Toaster';
import { DbError, Loading } from '../WithDb';
import { DayGoals } from './DayGoals';
import { DayTotals } from './DayTotals';
import { FillGaps } from './FillGaps';
import { MealCard } from './MealCard';

/** The getter returns undefined while the database loads, and null for a food that is no longer in it. */
function useFoods(data: DbState, ids: string[]) {
  const db = data.status === 'ready' ? data.db : null;
  const key = [...new Set(ids)].sort().join(',');
  const foods = useMemo(() => db && new Map(key.split(',').map((id) => [id, queryFood(db, id)])), [db, key]);
  return (id: string) => foods?.get(id);
}

export function DayView() {
  const isClient = useIsClient();
  const [day, setDay] = useStore('day', parseDay);
  const [saved, setSaved] = useStore('savedMeals', parseSavedMeals);
  const [goals] = useStore('goals', parseGoals);
  const [confirmRequested, setConfirmClear] = useState(false);
  const all = MEALS.flatMap((m) => day[m.id]);
  const data = useDb();
  const getFood = useFoods(data, all.map((i) => i.foodId));
  if (!isClient) return null;
  const confirmClear = confirmRequested && dayItemCount(day) > 0;

  const totals = totalsFor(entriesFor(all, getFood));
  // A food that is gone was still eaten, so here it counts as missing data.
  const eaten = entriesFor(all, (id) => getFood(id) ?? undefined);
  const progress = goalProgress(goals, eaten);
  const protein = proteinSplit(
    all.flatMap((i) => {
      const f = getFood(i.foodId);
      const per100 = f?.nutrients.find((n) => n.key === 'protein')?.per100;
      return f && per100 !== undefined ? [{ protein: scale(per100, itemGrams(i)), type: f.proteinType }] : [];
    }),
  );

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">My day</h1>
        {dayItemCount(day) > 0 &&
          (confirmClear ? (
            <span className="flex items-center gap-2 text-sm">
              Clear all meals?
              <button onClick={() => { setDay(emptyDay()); setConfirmClear(false); }} className="rounded-md bg-danger px-3 py-1.5 font-medium text-bg">
                Clear
              </button>
              <button onClick={() => setConfirmClear(false)} className="rounded-md border border-line px-3 py-1.5">
                Cancel
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirmClear(true)} className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-danger hover:text-danger">
              Clear day
            </button>
          ))}
      </header>
      {data.status === 'failed' && <DbError message="Couldn't load food details, so there are no totals yet." retry={data.retry} />}
      <DayGoals progress={progress} foods={data.status} />
      {dayItemCount(day) === 0 && (
        <p className="text-muted">Add foods with + in search, &ldquo;Add to My day&rdquo; on a food page, or the search box in each meal below.</p>
      )}
      <div className="space-y-4">
        {MEALS.map((m) => (
          <MealCard
            key={m.id}
            name={m.name}
            items={day[m.id]}
            getFood={getFood}
            saved={saved}
            onAdd={(item) => {
              setConfirmClear(false);
              setDay(addItem(day, m.id, item));
            }}
            onUpdate={(uid, patch) => setDay(updateItem(day, m.id, uid, patch))}
            onRemove={(uid) => setDay(removeItem(day, m.id, uid))}
            onSave={(name) => {
              setSaved(saveMeal(saved, name, day[m.id]));
              toast(`Saved "${name.trim()}"`);
            }}
            onAddSaved={(meal) => setDay(addSavedMeal(day, m.id, meal))}
          />
        ))}
      </div>
      {all.length > 0 && data.status === 'loading' && <Loading />}
      {all.length > 0 && data.status === 'ready' && <FillGaps db={data.db} entries={eaten} eatenIds={new Set(all.map((i) => i.foodId))} goals={goals} />}
      {all.length > 0 && data.status === 'ready' && <DayTotals totals={totals} protein={protein} />}
      {saved.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted">Saved meals</h2>
          <ul className="flex flex-wrap gap-2">
            {saved.map((s) => (
              <li key={s.id} className="inline-flex items-center gap-1 rounded-full border border-line pl-3 text-sm">
                {s.name} <span className="text-xs text-muted">({s.items.length})</span>
                <button
                  onClick={() => setSaved(deleteSavedMeal(saved, s.id))}
                  aria-label={`Delete saved meal ${s.name}`}
                  className="grid size-10 place-items-center sm:size-6 rounded-full text-muted hover:text-danger"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
