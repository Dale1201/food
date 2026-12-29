'use client';
import { GRAMS_PORTION, type ItemPortion } from '@/lib/day';
import { parseGrams } from '@/lib/serving';
import type { Portion } from '@/lib/types';

export interface Serving {
  portion: ItemPortion;
  qty: number;
  /** Text in the grams field; empty when a listed portion is picked. */
  typed: string;
}

export const servingOf = (p: ItemPortion): Serving => ({ portion: { label: p.label, grams: p.grams }, qty: 1, typed: '' });
export const servingOfGrams = (grams: number): Serving => ({ portion: GRAMS_PORTION, qty: grams, typed: String(grams) });

export function ServingPicker({ portions, serving, onChange }: { portions: Portion[]; serving: Serving; onChange: (serving: Serving) => void }) {
  const options = [...portions, ...(portions.some((p) => p.grams === 100) ? [] : [{ label: '100 g', grams: 100, isDefault: false }])];
  const grams = serving.portion.grams * serving.qty;
  const selected = parseGrams(serving.typed) !== null ? -1 : options.findIndex((p) => p.grams === grams);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 max-sm:w-full">
      <label className="text-sm text-muted max-sm:w-full" htmlFor="serving">
        Serving
      </label>
      <select
        id="serving"
        aria-label="Serving"
        value={selected >= 0 ? String(selected) : 'custom'}
        onChange={(e) => {
          const p = options[Number(e.target.value)];
          if (p) onChange(servingOf(p));
        }}
        className="min-w-0 rounded-md border border-line bg-surface px-3 py-2 max-sm:flex-1"
      >
        {options.map((p, i) => (
          <option key={i} value={i}>
            {p.label === `${Math.round(p.grams)} g` ? p.label : `${p.label} (${Math.round(p.grams)} g)`}
          </option>
        ))}
        {selected < 0 && <option value="custom">Custom ({grams} g)</option>}
      </select>
      <span className="text-sm text-muted">or</span>
      <input
        aria-label="Custom grams"
        inputMode="decimal"
        placeholder="grams"
        value={serving.typed}
        onChange={(e) => {
          const g = parseGrams(e.target.value);
          onChange({ ...(g === null ? serving : servingOfGrams(g)), typed: e.target.value });
        }}
        className="w-24 rounded-md border border-line bg-surface px-3 py-2 placeholder:text-muted"
      />
    </div>
  );
}
