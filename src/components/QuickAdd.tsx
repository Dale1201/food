'use client';
import { addItem, MEALS, mealForHour, newItem, parseDay, type ItemPortion } from '@/lib/day';
import { readStore, writeStore } from '@/lib/store';
import type { FoodSummary } from '@/lib/types';
import { toast } from './Toaster';

/** Adds one serve to the meal for this time of day. */
export function addNow(food: { id: string; plainName: string }, portion: ItemPortion) {
  const meal = mealForHour(new Date().getHours());
  writeStore('day', addItem(readStore('day', parseDay), meal, newItem(food, portion)));
  toast(`Added ${food.plainName} (${portion.label}) to ${MEALS.find((m) => m.id === meal)!.name}`);
}

export function QuickAdd({ food, portion = food.defaultPortion, className = '' }: { food: FoodSummary; portion?: ItemPortion | null; className?: string }) {
  const { label, grams } = portion ?? { label: '100 g', grams: 100 };
  return (
    <button
      type="button"
      onClick={() => addNow(food, { label, grams })}
      aria-label={`Add ${food.plainName} to My day`}
      title="Add to My day"
      className={`grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-accent/15 hover:text-accent sm:size-6 ${className}`}
    >
      +
    </button>
  );
}
