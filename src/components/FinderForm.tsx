'use client';
import type { FinderFilters, FinderPatch } from '@/lib/finder';
import { NUTRIENTS } from '@/lib/nutrients';
import { applyFinder } from './finder-url';
import { FinderConditions } from './FinderConditions';

const field = 'rounded-md border border-line bg-surface px-3 py-2 text-sm';

const set = (k: keyof FinderPatch, v: string) => applyFinder({ [k]: v });

const SORTS = [
  { value: '', label: 'Amount' },
  { value: 'score', label: 'Overall score' },
];
const VIEWS = [
  { value: '', label: 'Mixed' },
  { value: 'all', label: 'All by score' },
];

function rankingValue(r: FinderFilters['ranking']): string {
  if (r.by === 'overall') return 'overall';
  return r.proteinType ? `protein_${r.proteinType}` : r.key;
}

export function FinderForm({ filters: { ranking, basis, kind, region, conditions } }: { filters: FinderFilters }) {
  const sort = ranking.by === 'nutrient' ? ranking.sort : null;
  const chosen = ranking.by === 'nutrient' ? (ranking.sort === 'score' ? 'score' : '') : ranking.mixed ? '' : 'all';
  // The overall score has no basis of its own, but conditions need one.
  const showBasis = sort !== null || conditions.length > 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
        <select aria-label="Nutrient" className={`${field} max-sm:col-span-2`} value={rankingValue(ranking)} onChange={(e) => set('n', e.target.value)}>
          <option value="overall">Health score</option>
          {NUTRIENTS.filter((n) => n.key !== 'energy_kj' && n.key !== 'retinol').flatMap((n) => [
            <option key={n.key} value={n.key}>
              {n.name}
            </option>,
            ...(n.key === 'protein'
              ? [
                  <option key="protein_complete" value="protein_complete">
                    Protein (complete)
                  </option>,
                  <option key="protein_incomplete" value="protein_incomplete">
                    Protein (incomplete)
                  </option>,
                ]
              : []),
          ])}
        </select>
        {showBasis && (
          <select aria-label="Basis" className={field} value={basis} onChange={(e) => set('b', e.target.value)}>
            <option value="100kcal">per 100 kcal</option>
            <option value="100g">per 100 g</option>
            <option value="serve">per serve</option>
          </select>
        )}
        <select aria-label="Kind" className={`${field} ${!showBasis && kind === 'fast_food' ? 'max-sm:col-span-2' : ''}`} value={kind ?? ''} onChange={(e) => set('k', e.target.value)}>
          <option value="">All foods</option>
          <option value="ingredient">Ingredients</option>
          <option value="dish">Dishes</option>
          <option value="fast_food">Fast food</option>
        </select>
        {kind !== 'fast_food' && (
          <select aria-label="Region" className={`${field} ${showBasis ? 'max-sm:col-span-2' : ''}`} value={region ?? 'all'} onChange={(e) => set('r', e.target.value)}>
            <option value="au">Australian data</option>
            <option value="us">US data</option>
            <option value="all">Both</option>
          </select>
        )}
        <fieldset className="flex max-sm:col-span-2 min-h-11 items-center sm:min-h-0 gap-1 rounded-md border border-line p-0.5 text-sm">
          <legend className="sr-only">{sort ? 'Sort by' : 'Show'}</legend>
          {(sort ? SORTS : VIEWS).map(({ value, label }) => (
            <label key={value} className={`cursor-pointer rounded px-3 py-2 max-sm:flex-1 max-sm:text-center sm:py-1.5 ${chosen === value ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'}`}>
              <input type="radio" name="sort" value={value} checked={chosen === value} onChange={() => set('s', value)} className="sr-only" />
              {label}
            </label>
          ))}
        </fieldset>
      </div>
      <FinderConditions conditions={conditions} mainKey={ranking.by === 'nutrient' ? ranking.key : null} basis={basis} />
    </div>
  );
}
