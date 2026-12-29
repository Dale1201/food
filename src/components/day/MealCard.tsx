'use client';
import { useState } from 'react';
import { newItem, type DayItem, type ItemPortion, type SavedMeal } from '@/lib/day';
import { entriesFor, formatTotal, totalsFor } from '@/lib/totals';
import type { FoodDetail, FoodSummary } from '@/lib/types';
import { ItemRow } from './ItemRow';
import { MealSearch } from './MealSearch';

export function MealCard({
  name,
  items,
  getFood,
  saved,
  onAdd,
  onUpdate,
  onRemove,
  onSave,
  onAddSaved,
}: {
  name: string;
  items: DayItem[];
  getFood: (id: string) => FoodDetail | null | undefined;
  saved: SavedMeal[];
  onAdd: (item: DayItem) => void;
  onUpdate: (uid: string, patch: { qty?: number; portion?: ItemPortion }) => void;
  onRemove: (uid: string) => void;
  onSave: (name: string) => void;
  onAddSaved: (meal: SavedMeal) => void;
}) {
  const [saving, setSaving] = useState<string | null>(null);
  const t = totalsFor(entriesFor(items, getFood));
  const anyResolved = items.some((i) => getFood(i.foodId));
  const pick = (f: FoodSummary) =>
    onAdd(newItem(f, f.defaultPortion ? { label: f.defaultPortion.label, grams: f.defaultPortion.grams } : { label: '100 g', grams: 100 }));
  return (
    <section className="rounded-lg border border-line bg-surface p-4 sm:px-5" data-testid={`meal-${name.toLowerCase()}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-medium">{name}</h2>
        {anyResolved && (
          <span className="text-sm tabular-nums text-muted" data-testid="meal-totals">
            <span className="text-ink">{formatTotal(t, 'energy_kj')} kcal</span> · P {formatTotal(t, 'protein')} g · C {formatTotal(t, 'carbs')} g · F{' '}
            {formatTotal(t, 'fat')} g
          </span>
        )}
      </header>
      {items.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {items.map((i) => (
            <ItemRow key={i.uid} item={i} food={getFood(i.foodId)} onChange={(p) => onUpdate(i.uid, p)} onRemove={() => onRemove(i.uid)} />
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="min-w-64 flex-1">
          <MealSearch mealName={name} onPick={pick} />
        </div>
        {saved.length > 0 && (
          <select
            aria-label={`Add saved meal to ${name}`}
            value=""
            onChange={(e) => {
              const m = saved.find((s) => s.id === e.target.value);
              if (m) onAddSaved(m);
            }}
            className="rounded-md border border-line bg-bg px-2 py-1.5 text-sm text-muted"
          >
            <option value="">Add saved meal…</option>
            {saved.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        {items.length > 0 &&
          (saving === null ? (
            <button onClick={() => setSaving('')} className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent">
              Save meal
            </button>
          ) : (
            <form
              className="flex gap-1 max-sm:w-full"
              onSubmit={(e) => {
                e.preventDefault();
                if (saving.trim()) onSave(saving);
                setSaving(null);
              }}
            >
              <input
                autoFocus
                aria-label="Saved meal name"
                placeholder="Name, e.g. Usual breakfast"
                value={saving}
                onChange={(e) => setSaving(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setSaving(null)}
                className="min-w-0 rounded-md max-sm:flex-1 sm:w-52 border border-line bg-bg px-2 py-1.5 text-sm placeholder:text-muted"
              />
              <button type="submit" className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-bg">
                Save
              </button>
            </form>
          ))}
      </div>
    </section>
  );
}
