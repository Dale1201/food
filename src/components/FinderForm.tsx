'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { NUTRIENTS } from '@/lib/nutrients';

const field = 'rounded-md border border-line bg-surface px-3 py-2 text-sm';

export function FinderForm({
  nutrient,
  basis,
  sort,
  kind,
  region,
}: {
  nutrient: string;
  basis: string;
  sort: 'amount' | 'score';
  kind: string;
  region: string;
}) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${path}?${next}`);
  };
  const overall = nutrient === 'overall';
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
      <select aria-label="Nutrient" className={`${field} max-sm:col-span-2`} value={nutrient} onChange={(e) => set('n', e.target.value)}>
        <option value="overall">Overall score (all nutrients)</option>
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
      {!overall && (
        <select aria-label="Basis" className={field} value={basis} onChange={(e) => set('b', e.target.value)}>
          <option value="100kcal">per 100 kcal</option>
          <option value="100g">per 100 g</option>
          <option value="serve">per serve</option>
        </select>
      )}
      <select aria-label="Kind" className={`${field} ${overall && kind === 'fast_food' ? 'max-sm:col-span-2' : ''}`} value={kind} onChange={(e) => set('k', e.target.value)}>
        <option value="">All foods</option>
        <option value="ingredient">Ingredients</option>
        <option value="dish">Dishes</option>
        <option value="fast_food">Fast food</option>
      </select>
      {kind !== 'fast_food' && (
        <select aria-label="Region" className={`${field} ${overall ? '' : 'max-sm:col-span-2'}`} value={region} onChange={(e) => set('r', e.target.value)}>
          <option value="au">Australian data</option>
          <option value="us">US data</option>
          <option value="all">Both</option>
        </select>
      )}
      {!overall && (
        <fieldset className="flex max-sm:col-span-2 min-h-11 items-center sm:min-h-0 gap-1 rounded-md border border-line p-0.5 text-sm">
          <legend className="sr-only">Sort by</legend>
          {(['amount', 'score'] as const).map((s) => (
            <label key={s} className={`cursor-pointer rounded px-3 py-2 max-sm:flex-1 max-sm:text-center sm:py-1.5 ${sort === s ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'}`}>
              <input type="radio" name="sort" value={s} checked={sort === s} onChange={() => set('s', s === 'amount' ? '' : s)} className="sr-only" />
              {s === 'amount' ? 'Amount' : 'Overall score'}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
