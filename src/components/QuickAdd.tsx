'use client';
import { addItem, MEALS, mealForHour, newItem, parseDay, type ItemPortion } from '@/lib/day';
import { readStore, writeStore } from '@/lib/store';
import type { FoodSummary } from '@/lib/types';
import { toast } from './Toaster';

export function QuickAdd({ food, portion: size = food.defaultPortion, className = '' }: { food: FoodSummary; portion?: ItemPortion | null; className?: string }) {
  const add = () => {
    const meal = mealForHour(new Date().getHours());
    const portion = size ? { label: size.label, grams: size.grams } : { label: '100 g', grams: 100 };
    writeStore('day', addItem(readStore('day', parseDay), meal, newItem(food, portion)));
    toast(`Added ${food.name} (${portion.label}) to ${MEALS.find((m) => m.id === meal)!.name}`);
  };
  return (
    <button
      type="button"
      onClick={add}
      aria-label={`Add ${food.name} to My day`}
      title="Add to My day"
      className={`grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-accent/15 hover:text-accent sm:size-6 ${className}`}
    >
      +
    </button>
  );
}
