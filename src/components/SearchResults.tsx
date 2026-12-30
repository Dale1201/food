'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatAmount } from '@/lib/format';
import { groupResults, type Entry, type Family, type Section } from '@/lib/group';
import { photoForFamily } from '@/lib/photo';
import { foodHref } from '@/lib/routes';
import { kcal } from '@/lib/serving';
import { FoodRow } from './FoodRow';
import { PhotoThumb } from './PhotoThumb';
import { QuickAdd } from './QuickAdd';

const VISIBLE: Record<Section['key'], number> = { custom: 5, ingredients: 8, dishes: 5, fast_food: 5, us: 0 };

function FamilyCard({ family }: { family: Family }) {
  const labelled = family.rows.some((r) => r.label);
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3">
      <div className="flex items-center gap-3">
        <PhotoThumb photo={photoForFamily(family)} />
        <span className="min-w-0 flex-1 font-medium">{family.title}</span>
        <span className="shrink-0 text-xs text-muted">{family.size} options</span>
      </div>
      <div className="mt-2 space-y-1.5">
        {family.rows.map((row, i) => (
          <div key={i} className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
            {labelled && <span className="w-24 shrink-0 truncate pt-1 text-xs text-muted">{row.label ?? 'other'}</span>}
            <div className="flex flex-wrap gap-1.5">
              {row.chips.map(({ food, label }) => (
                <span key={food.id} className="inline-flex items-center rounded-full border border-line pl-3 text-sm hover:border-accent">
                  <Link
                    href={foodHref(food.id)}
                    aria-label={food.name}
                    className="py-2.5 leading-5 sm:py-0.5"
                    title={food.energyKjPer100 != null ? `${food.name} · ${formatAmount(kcal(food.energyKjPer100))} kcal per 100 g` : food.name}
                  >
                    {label}
                  </Link>
                  <QuickAdd food={food} className="sm:ml-1 sm:mr-0.5" />
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EntryView({ entry }: { entry: Entry }) {
  return entry.type === 'family' ? <FamilyCard family={entry.family} /> : <FoodRow card food={entry.food} action={<QuickAdd food={entry.food} />} />;
}

function SectionView({ section }: { section: Section }) {
  const [open, setOpen] = useState(false);
  const limit = VISIBLE[section.key];
  const shown = open ? section.entries : section.entries.slice(0, limit);
  const size = (e: Entry) => (e.type === 'family' ? e.family.size : 1);
  const hidden = section.count - shown.reduce((n, e) => n + size(e), 0);
  return (
    <section data-testid={`section-${section.key}`}>
      <h2 className="mb-2 flex items-baseline gap-2 text-sm font-medium">
        {section.title}
        <span className="font-normal text-muted">{section.count}</span>
      </h2>
      <div className="space-y-2">
        {shown.map((e) => (
          <EntryView key={e.type === 'family' ? `fam:${e.family.title}` : e.food.id} entry={e} />
        ))}
      </div>
      {hidden > 0 && (
        <button onClick={() => setOpen(true)} className="mt-2 px-3 text-sm text-accent hover:underline">
          {limit === 0 ? `Show ${section.count} results from US data` : `Show all ${section.title.toLowerCase()} (${hidden} more)`}
        </button>
      )}
    </section>
  );
}

export function SearchResults({ foods, query }: { foods: Parameters<typeof groupResults>[0]; query: string }) {
  const sections = useMemo(() => groupResults(foods), [foods]);
  return (
    <div className="space-y-8">
      {sections.map((s) => (
        <SectionView key={`${query}:${s.key}`} section={s} />
      ))}
    </div>
  );
}
