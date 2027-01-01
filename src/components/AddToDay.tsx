'use client';
import { useState } from 'react';
import { addItem, MEALS, mealForHour, newItem, parseDay, type ItemPortion, type MealId } from '@/lib/day';
import { readStore, useIsClient, writeStore } from '@/lib/store';
import { toast } from './Toaster';

export function AddToDay({ food, portion, qty }: { food: { id: string; plainName: string }; portion: ItemPortion; qty: number }) {
  const isClient = useIsClient();
  const [chosen, setChosen] = useState<MealId | null>(null);
  const meal = chosen ?? (isClient ? mealForHour(new Date().getHours()) : 'breakfast');
  const add = () => {
    writeStore('day', addItem(readStore('day', parseDay), meal, newItem(food, portion, qty)));
    const amount = portion.label === 'g' ? `${qty} g` : portion.label;
    toast(`Added ${food.plainName} (${amount}) to ${MEALS.find((m) => m.id === meal)!.name}`);
  };
  return (
    <div className="flex items-center gap-2 max-sm:w-full">
      <select
        aria-label="Meal"
        value={meal}
        onChange={(e) => setChosen(e.target.value as MealId)}
        className="rounded-md border border-line bg-surface px-3 py-2 text-sm max-sm:min-w-0 max-sm:flex-1"
      >
        {MEALS.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <button onClick={add} className="whitespace-nowrap rounded-md bg-accent px-3 py-2 text-sm max-sm:min-h-11 max-sm:flex-1 font-medium text-bg hover:opacity-90">
        Add to My day
      </button>
    </div>
  );
}
