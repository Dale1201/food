'use client';
import { useState } from 'react';
import { GRAMS_PORTION, type ItemPortion } from '@/lib/day';
import { parseGrams } from '@/lib/serving';
import type { Portion } from '@/lib/types';

export function ServingPicker({
  portions,
  grams,
  onChange,
}: {
  portions: Portion[];
  grams: number;
  onChange: (portion: ItemPortion, qty: number) => void;
}) {
  const options = [...portions, ...(portions.some((p) => p.grams === 100) ? [] : [{ label: '100 g', grams: 100, isDefault: false }])];
  const [custom, setCustom] = useState('');
  const selected = custom && parseGrams(custom) !== null ? -1 : options.findIndex((p) => p.grams === grams);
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
          if (p) {
            setCustom('');
            onChange({ label: p.label, grams: p.grams }, 1);
          }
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
        value={custom}
        onChange={(e) => {
          setCustom(e.target.value);
          const g = parseGrams(e.target.value);
          if (g !== null) onChange(GRAMS_PORTION, g);
        }}
        className="w-24 rounded-md border border-line bg-surface px-3 py-2 placeholder:text-muted"
      />
    </div>
  );
}
