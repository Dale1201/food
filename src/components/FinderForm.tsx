'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { NUTRIENTS } from '@/lib/nutrients';

const field = 'rounded-md border border-line bg-surface px-3 py-2 text-sm';

export function FinderForm({ nutrient, basis, kind, region }: { nutrient: string; basis: string; kind: string; region: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${path}?${next}`);
  };
  return (
    <div className="flex flex-wrap gap-3">
      <select aria-label="Nutrient" className={field} value={nutrient} onChange={(e) => set('n', e.target.value)}>
        {NUTRIENTS.filter((n) => n.key !== 'energy_kj').map((n) => (
          <option key={n.key} value={n.key}>
            {n.name}
          </option>
        ))}
      </select>
      <select aria-label="Basis" className={field} value={basis} onChange={(e) => set('b', e.target.value)}>
        <option value="100kcal">per 100 kcal</option>
        <option value="100g">per 100 g</option>
        <option value="serve">per serve</option>
      </select>
      <select aria-label="Kind" className={field} value={kind} onChange={(e) => set('k', e.target.value)}>
        <option value="">All foods</option>
        <option value="ingredient">Ingredients</option>
        <option value="dish">Dishes</option>
        <option value="fast_food">Fast food</option>
      </select>
      <select aria-label="Region" className={field} value={region} onChange={(e) => set('r', e.target.value)}>
        <option value="au">Australian data</option>
        <option value="us">US data</option>
        <option value="all">Both</option>
      </select>
    </div>
  );
}
