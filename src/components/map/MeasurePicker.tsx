'use client';
import { MAP_NUTRIENTS, type MapNutrient, type MapNutrientDef, type Measure } from '@/lib/food-map';
import { formatPct } from '@/lib/format';
import { NutrientTile } from './NutrientTile';
import { showMeasure } from './map-url';

const KINDS: [MapNutrientDef['kind'], string][] = [
  ['vitamin', 'Vitamins'],
  ['mineral', 'Minerals'],
  ['more', 'Omega-3, protein and fibre'],
  ['limit', 'To limit'],
];
const KEYS = Object.keys(MAP_NUTRIENTS) as MapNutrient[];
const ofKind = (kind: MapNutrientDef['kind']) => KEYS.filter((key) => MAP_NUTRIENTS[key].kind === kind);
const MEASURES: Measure[] = ['score', ...KEYS];

export const measureName = (measure: Measure) => (measure === 'score' ? 'Health score' : MAP_NUTRIENTS[measure].name);

function Step({ measure, by, label }: { measure: Measure; by: 1 | -1; label: string }) {
  const next = MEASURES[(MEASURES.indexOf(measure) + by + MEASURES.length) % MEASURES.length];
  return (
    <button type="button" aria-label={label} onClick={() => showMeasure(next)} className="grid size-11 shrink-0 place-items-center rounded-md border border-line bg-surface hover:border-accent">
      <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
        <path d={by === 1 ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'} />
      </svg>
    </button>
  );
}

/** One line for phones. The arrows step through the nutrients while the map stays in view. */
export function MeasureSelect({ measure }: { measure: Measure }) {
  return (
    <div className="flex gap-2">
      <Step measure={measure} by={-1} label="Previous" />
      <select aria-label="Show" value={measure} onChange={(e) => showMeasure(MEASURES.find((m) => m === e.target.value) ?? 'score')} className="min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-sm">
        <option value="score">Health score</option>
        {KINDS.map(([kind, title]) => (
          <optgroup key={kind} label={title}>
            {ofKind(kind).map((key) => (
              <option key={key} value={key}>
                {MAP_NUTRIENTS[key].name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <Step measure={measure} by={1} label="Next" />
    </div>
  );
}

const ring = (active: boolean) => (active ? 'outline-2 outline-offset-1 outline-ink' : 'hover:outline-2 hover:outline-offset-1 hover:outline-line');

/** Every nutrient as a tile. With `percents`, each tile also shows how much of a day it is. */
export function MeasureTiles({ measure, percents }: { measure: Measure; percents?: Record<MapNutrient, number> }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-4">
      {!percents && (
        <button
          type="button"
          aria-pressed={measure === 'score'}
          onClick={() => showMeasure('score')}
          className={`relative mt-auto h-14 overflow-hidden rounded bg-dot-empty/45 px-5 text-sm font-medium ${ring(measure === 'score')}`}
        >
          Health score
          <span aria-hidden className="absolute inset-x-0 bottom-0 flex h-1.5">
            {['e', 'd', 'c', 'b', 'a'].map((grade) => (
              <span key={grade} className="flex-1" style={{ background: `var(--grade-${grade})` }} />
            ))}
          </span>
        </button>
      )}
      {KINDS.map(([kind, title]) => (
        <div key={kind} role="group" aria-label={title} className="min-w-0 max-sm:w-full">
          <p className="mb-1.5 text-xs text-muted">{title}</p>
          <div className="flex flex-wrap gap-1 max-sm:grid max-sm:grid-cols-5">
            {ofKind(kind).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={measure === key}
                aria-label={percents ? `${MAP_NUTRIENTS[key].name}, ${formatPct(percents[key] / 100)} of a day` : MAP_NUTRIENTS[key].name}
                title={MAP_NUTRIENTS[key].name}
                onClick={() => showMeasure(measure === key ? 'score' : key)}
                className={`rounded text-sm ${ring(measure === key)}`}
              >
                <NutrientTile nutrient={key} percent={percents?.[key]} caption={percents ? formatPct(percents[key] / 100) : MAP_NUTRIENTS[key].short} className="h-14 w-full sm:w-[3.55rem]" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
