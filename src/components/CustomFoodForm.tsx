'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  draftOf,
  emptyDraft,
  EXTRA_KEYS,
  labelWarnings,
  MAX_NAME,
  newCustomId,
  otherColumn,
  PANEL_KEYS,
  parseDraft,
  toFoodDetail,
  type CustomFood,
  type DraftErrors,
  type DraftField,
  type LabelDraft,
  type LabelKey,
} from '@/lib/custom-foods';
import { saveCustomFood } from '@/lib/custom-foods-store';
import { addItem, newItem, parseDay, type MEALS } from '@/lib/day';
import { formatUnit } from '@/lib/format';
import { NUTRIENT_BY_KEY, type NutrientGroup } from '@/lib/nutrients';
import type { PanelReading } from '@/lib/ocr/panel';
import { foodHref } from '@/lib/routes';
import { readStore, writeStore } from '@/lib/store';
import { LabelPhoto } from './LabelPhoto';
import { LabelWarnings } from './LabelWarnings';
import { toast } from './Toaster';

const field = 'rounded-md border border-line bg-surface px-3 py-2 aria-invalid:border-danger';
const PANEL_NAME: Partial<Record<LabelKey, string>> = { fat: 'Fat, total', sat_fat: 'Saturated' };
const SUB_ROWS: LabelKey[] = ['sat_fat', 'sugars'];
const EXTRA_GROUPS: [NutrientGroup, string][] = [
  ['macro', 'Fibre, fats and sugars'],
  ['vitamin', 'Vitamins'],
  ['mineral', 'Minerals'],
  ['fatty_acid', 'Omega-3 fats'],
  ['other', 'Other'],
];

const noteId = (name: DraftField) => `${name}-note`;

function FieldNote({ name, errors, checks }: { name: DraftField; errors: DraftErrors; checks: DraftErrors }) {
  const text = errors[name] ?? checks[name];
  if (!text) return null;
  return (
    <p id={noteId(name)} className={`mt-1 text-xs ${errors[name] ? 'text-danger' : 'text-warn'}`}>
      {text}
    </p>
  );
}

const list = (items: string[]) => new Intl.ListFormat('en-AU').format(items);

function ReadingSummary({ reading: { draft, checks, mixedUp } }: { reading: PanelReading }) {
  const missing = [
    ...(draft.serving ? [] : ['serving size']),
    ...(draft.energy ? [] : ['energy']),
    ...PANEL_KEYS.filter((k) => draft.nutrients[k] === undefined).map((k) => (PANEL_NAME[k] ?? NUTRIENT_BY_KEY[k].name).toLowerCase()),
  ];
  return (
    <>
      <p>Filled in from the photo. Compare every number with the label before you save.</p>
      {mixedUp ? (
        <p className="mt-1 text-warn">Some rows look mixed up, which happens when the packet is curved. Try another photo, straight on and closer.</p>
      ) : (
        Object.keys(checks).length > 0 && <p className="mt-1 text-warn">Look twice at the ones marked in this colour.</p>
      )}
      {missing.length > 0 && <p className="mt-1">Not found in the photo: {list(missing)}.</p>}
    </>
  );
}

function Choice<T extends string>({ legend, name, value, options, onChange }: { legend: string; name: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="text-sm text-muted">{legend}</legend>
      <div className="mt-1 grid grid-cols-2 gap-1 rounded-md border border-line bg-surface p-1">
        {options.map(([v, label]) => (
          <label
            key={v}
            className="grid cursor-pointer place-items-center rounded px-2 py-1.5 text-sm text-muted has-checked:bg-accent/15 has-checked:font-medium has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent max-sm:min-h-10"
          >
            <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function CustomFoodForm({ food, name, meal }: { food?: CustomFood; name: string; meal?: (typeof MEALS)[number] }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const done = useRef(false);
  const [id] = useState(() => food?.id ?? newCustomId());
  const [draft, setDraft] = useState(() => (food ? draftOf(food) : emptyDraft(name)));
  const [checked, setChecked] = useState(draft);
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [added, setAdded] = useState<LabelKey | null>(null);
  const [reading, setReading] = useState<PanelReading | null>(null);
  const [checks, setChecks] = useState<DraftErrors>({});

  const update = (patch: Partial<LabelDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const settle = (key: DraftField) => setChecks((c) => ({ ...c, [key]: undefined }));
  const fillIn = (read: PanelReading) => {
    // Extra lines typed before the first photo stay, unless the photo gives the other column.
    const fill = (d: LabelDraft) => {
      const typed = reading || d.basis !== read.draft.basis ? [] : EXTRA_KEYS.flatMap((k) => (d.nutrients[k] ? [[k, d.nutrients[k]]] : []));
      return { ...read.draft, name: d.name, nutrients: { ...Object.fromEntries(typed), ...read.draft.nutrients } };
    };
    setDraft(fill);
    setChecked(fill);
    setAdded(null);
    setReading(read);
    setChecks(read.checks);
  };
  const extras = EXTRA_KEYS.filter((k) => draft.nutrients[k] !== undefined);
  const result = parseDraft(draft);
  const errors: DraftErrors = submitted && !result.ok ? result.errors : {};
  const parsed = parseDraft(checked);
  const warnings = parsed.ok ? labelWarnings(parsed.label) : [];
  const columns = { '100': `Per 100 ${draft.unit}`, serve: 'Per serve' };
  const cancel = food ? foodHref(food.id) : meal ? '/day' : name ? `/?q=${encodeURIComponent(name)}` : '/';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // A second tap while the next page opens would log the food twice.
    if (done.current) return;
    setSubmitted(true);
    if (!result.ok) {
      [...form.current!.querySelectorAll('input')].find((i) => i.name in result.errors)?.focus();
      return;
    }
    const saved: CustomFood = { id, ...result.label };
    if (!saveCustomFood(saved)) {
      setFailure('Not saved: storage on this device is full or unavailable. What you typed is still here, so you can try again.');
      return;
    }
    if (!meal) {
      done.current = true;
      return router.replace(foodHref(id));
    }
    const { defaultPortion } = toFoodDetail(saved);
    const { label, grams } = defaultPortion!;
    if (!writeStore('day', addItem(readStore('day', parseDay), meal.id, newItem(saved, { label, grams })))) {
      setFailure(`The food is saved, but storage is full, so it is not in ${meal.name.toLowerCase()}. You can try again.`);
      return;
    }
    done.current = true;
    toast(`Added ${saved.name} (${label}) to ${meal.name}`);
    router.replace('/day');
  };

  const control = (key: DraftField) => ({ name: key, 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] || checks[key] ? noteId(key) : undefined, autoComplete: 'off' });

  const row = (key: 'energy' | LabelKey) => {
    const isEnergy = key === 'energy';
    const label = isEnergy ? 'Energy' : (PANEL_NAME[key] ?? NUTRIENT_BY_KEY[key].name);
    const unit = isEnergy ? draft.energyUnit : formatUnit(NUTRIENT_BY_KEY[key].unit);
    const value = isEnergy ? draft.energy : (draft.nutrients[key] ?? '');
    const other = otherColumn(draft, value);
    return (
      <div key={key} className="border-t border-line px-3 py-1.5 sm:px-4">
        <label className="grid grid-cols-[1fr_5rem_2rem_4rem] items-center gap-2 text-sm">
          <span className={!isEnergy && SUB_ROWS.includes(key) ? 'pl-3 text-muted' : 'min-w-0'}>{label}</span>
          <input
            {...control(key)}
            aria-label={`${label} (${unit})`}
            inputMode="decimal"
            autoFocus={key === added}
            value={value}
            onChange={(e) => {
              settle(key);
              update(isEnergy ? { energy: e.target.value } : { nutrients: { ...draft.nutrients, [key]: e.target.value } });
            }}
            className="w-full rounded-md border border-line bg-bg px-2 py-1.5 text-right tabular-nums aria-invalid:border-danger"
          />
          <span className="text-xs text-muted">{unit}</span>
          <span className="text-right text-xs tabular-nums text-muted">{other === null ? '-' : other.toLocaleString('en-AU', { maximumFractionDigits: other < 1 ? 2 : 1 })}</span>
        </label>
        <FieldNote name={key} errors={errors} checks={checks} />
      </div>
    );
  };

  return (
    <form ref={form} noValidate onSubmit={submit} onBlur={() => setChecked(draft)} className="space-y-5">
      <div>
        <label className="block">
          <span className="text-sm text-muted">Name</span>
          <input
            {...control('name')}
            maxLength={MAX_NAME}
            placeholder="e.g. Apricot muesli bar"
            value={draft.name}
            onChange={(e) => update({ name: e.target.value })}
            className={`${field} mt-1 block w-full placeholder:text-muted`}
          />
        </label>
        <FieldNote name="name" errors={errors} checks={checks} />
      </div>
      <LabelPhoto onRead={fillIn} summary={reading && <ReadingSummary reading={reading} />} />
      <div>
        <label className="text-sm text-muted" htmlFor="serving-size">
          Serving size
        </label>
        <div className="mt-1 flex gap-2">
          <input
            {...control('serving')}
            id="serving-size"
            inputMode="decimal"
            value={draft.serving}
            onChange={(e) => {
              settle('serving');
              update({ serving: e.target.value });
            }}
            className={`${field} w-28 tabular-nums`}
          />
          <select aria-label="Serving unit" value={draft.unit} onChange={(e) => update({ unit: e.target.value === 'mL' ? 'mL' : 'g' })} className={field}>
            <option value="g">g</option>
            <option value="mL">mL</option>
          </select>
        </div>
        <FieldNote name="serving" errors={errors} checks={checks} />
        {draft.unit === 'mL' && <p className="mt-1 text-xs text-muted">The app works in grams, so 1 mL is counted as 1 g.</p>}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <Choice
          legend="Column you are copying"
          name="basis"
          value={draft.basis}
          options={[['100', columns['100']], ['serve', columns.serve]]}
          onChange={(basis) => update({ basis })}
        />
        <Choice legend="Energy unit" name="energy-unit" value={draft.energyUnit} options={[['kJ', 'kJ'], ['kcal', 'kcal (Cal)']]} onChange={(energyUnit) => update({ energyUnit })} />
      </div>
      <div>
        <div className="rounded-lg border border-line bg-surface" data-testid="label-panel">
          <div className="grid grid-cols-[1fr_7.5rem_4rem] items-end gap-2 px-3 py-2.5 text-xs font-medium sm:px-4">
            <span className="sr-only">Nutrient</span>
            <span className="col-start-2">{columns[draft.basis]}</span>
            <span className="text-right font-normal text-muted">{columns[draft.basis === '100' ? 'serve' : '100']}</span>
          </div>
          {row('energy')}
          {[...PANEL_KEYS, ...extras].map(row)}
          <div className="border-t border-line px-3 py-2.5 sm:px-4">
            <select
              aria-label="Add another nutrient"
              value=""
              onChange={(e) => {
                const key = EXTRA_KEYS.find((k) => k === e.target.value);
                if (!key) return;
                setAdded(key);
                update({ nutrients: { ...draft.nutrients, [key]: '' } });
              }}
              className="w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm"
            >
              <option value="">Add fibre, calcium, iron…</option>
              {EXTRA_GROUPS.map(([group, title]) => (
                <optgroup key={group} label={title}>
                  {EXTRA_KEYS.filter((k) => NUTRIENT_BY_KEY[k].group === group && !extras.includes(k)).map((k) => (
                    <option key={k} value={k}>
                      {NUTRIENT_BY_KEY[k].name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Leave a line blank if it is not on the label. The right-hand column is worked out from your numbers, so you can check it against the packet.
        </p>
      </div>
      <div className="space-y-4">
        {failure && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-4 py-2 text-sm">
            {failure}
          </p>
        )}
        <div className="flex gap-2 *:max-sm:flex-1">
          <button type="submit" className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-bg hover:opacity-90 max-sm:min-h-11">
            {food ? 'Save changes' : meal ? `Save and add to ${meal.name.toLowerCase()}` : 'Save food'}
          </button>
          <Link href={cancel} className="grid place-items-center rounded-md border border-line px-4 py-2 text-sm hover:border-accent max-sm:min-h-11">
            Cancel
          </Link>
        </div>
        <LabelWarnings warnings={warnings} />
      </div>
    </form>
  );
}
