'use client';
import { startTransition, useRef, useState } from 'react';
import {
  conditionBasis,
  formatConditions,
  isFree,
  MAX_CONDITIONS,
  OP_LABEL,
  parseConditionAmount,
  parseConditions,
  shownConditionAmount,
  shownUnit,
  suggestCondition,
  withNutrient,
  withOp,
  type Condition,
  type ConditionOp,
} from '@/lib/conditions';
import { inSentence } from '@/lib/format';
import { NUTRIENT_BY_KEY, NUTRIENTS, type NutrientKey } from '@/lib/nutrients';
import type { Basis } from '@/lib/queries';
import { applyFinder } from './finder-url';

const field = 'rounded-md border border-line bg-surface px-3 py-2 text-sm';

// Reads the URL, not props: leaving an amount field and pressing a button can both change it before a render.
const update = (change: (list: Condition[]) => Condition[]) =>
  applyFinder({ c: formatConditions(change(parseConditions(new URLSearchParams(window.location.search).get('c')))) });

const replaceAt = (index: number, change: (c: Condition) => Condition) => update((list) => list.map((c, i) => (i === index ? change(c) : c)));

function ConditionRow({ condition: c, others, index, basis, onRemove }: { condition: Condition; others: Condition[]; index: number; basis: Basis; onRemove: () => void }) {
  const label = `Condition ${index + 1}`;
  const shown = String(shownConditionAmount(c));
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const amount = parseConditionAmount(c, draft);
    if (amount === null || amount === c.amount) return setDraft(null);
    replaceAt(index, (now) => ({ ...now, amount }));
    // The URL change renders in a transition, so clearing the draft in one too avoids a flash of the old amount.
    startTransition(() => setDraft(null));
  };
  return (
    <li className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2 max-sm:border-l-2 max-sm:border-line max-sm:pl-3 sm:col-span-full sm:grid-cols-subgrid">
      <select
        aria-label={`${label} nutrient`}
        className={`${field} min-w-0 max-sm:col-span-2`}
        value={c.key}
        onChange={(e) => {
          const key = e.target.value as NutrientKey;
          replaceAt(index, () => withNutrient(others, key));
        }}
      >
        {NUTRIENTS.map((n) => (
          <option key={n.key} value={n.key} disabled={!isFree(others, n.key, 'min') && !isFree(others, n.key, 'max')}>
            {n.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove condition ${index + 1}, ${inSentence(NUTRIENT_BY_KEY[c.key].name)}`}
        className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger sm:order-last sm:size-7"
      >
        ×
      </button>
      <select
        aria-label={`${label} direction`}
        className={field}
        value={c.op}
        onChange={(e) => {
          const op = e.target.value as ConditionOp;
          replaceAt(index, (now) => withOp(now, op));
        }}
      >
        {(['min', 'max'] as const).map((op) => (
          <option key={op} value={op} disabled={!isFree(others, c.key, op)}>
            {OP_LABEL[op]}
          </option>
        ))}
      </select>
      <label className="flex min-w-0 items-center gap-2 text-sm text-muted max-sm:col-span-2">
        <input
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          aria-label={`${label} amount in ${shownUnit(c.key)}`}
          value={draft ?? shown}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className={`${field} w-24 tabular-nums text-ink`}
        />
        <span className="whitespace-nowrap">
          {shownUnit(c.key)}
          {conditionBasis(c.key, basis) !== basis && ' per 100 g'}
        </span>
      </label>
    </li>
  );
}

export function FinderConditions({ conditions, mainKey, basis }: { conditions: Condition[]; mainKey: NutrientKey | null; basis: Basis }) {
  const addButton = useRef<HTMLButtonElement>(null);
  const full = conditions.length >= MAX_CONDITIONS;
  return (
    <section aria-label="Conditions" className="space-y-3" data-testid="finder-conditions">
      {conditions.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-[16rem_auto_auto_1fr] sm:gap-2">
          {conditions.map((c, i) => (
            <ConditionRow
              key={i}
              condition={c}
              others={conditions.filter((x) => x !== c)}
              index={i}
              basis={basis}
              onRemove={() => {
                update((list) => list.filter((_, j) => j !== i));
                addButton.current?.focus();
              }}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          ref={addButton}
          type="button"
          aria-disabled={full}
          onClick={() =>
            update((list) => {
              const next = suggestCondition(list, mainKey);
              return next ? [...list, next] : list;
            })
          }
          className="shrink-0 rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent aria-disabled:cursor-default aria-disabled:border-transparent aria-disabled:px-0 aria-disabled:text-muted"
        >
          {full ? `Up to ${MAX_CONDITIONS} conditions` : conditions.length ? 'Add another condition' : 'Add a condition'}
        </button>
        {conditions.length > 0 && (
          <p className="min-w-0 flex-1 basis-64 text-xs leading-relaxed text-muted">
            Leaves out foods with no data for a nutrient chosen here. Estimated values can count, and are marked.
          </p>
        )}
      </div>
    </section>
  );
}
