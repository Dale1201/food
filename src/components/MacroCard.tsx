import { formatAmount } from '@/lib/format';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import { kcal } from '@/lib/serving';
import type { Quality } from '@/lib/types';
import type { Warning } from '@/lib/warnings';

const HIGH_LABEL: Partial<Record<NutrientKey, string>> = { sodium: 'sodium', sat_fat: 'saturated fat', sugars: 'sugar' };

const MARKS: Partial<Record<Quality, [text: string, cls: string, title: string]>> = {
  estimated: ['est.', 'text-warn', 'Estimated from a similar food'],
  label: ['label', 'text-muted', 'Typed in from a packet label'],
};

function Mark({ quality }: { quality: Quality | undefined }) {
  const mark = quality && MARKS[quality];
  if (!mark) return null;
  const [text, cls, title] = mark;
  return (
    <span className={`inline-block whitespace-nowrap align-middle text-[11px] ${cls}`} title={title}>
      {text}
    </span>
  );
}

const CELLS: [string, NutrientKey][] = [
  ['Protein', 'protein'],
  ['Carbs', 'carbs'],
  ['Fat', 'fat'],
  ['Fibre', 'fibre'],
  ['Sugars', 'sugars'],
  ['Saturated fat', 'sat_fat'],
  ['Sodium', 'sodium'],
];

export function MacroCard({
  amounts,
  qualities,
  warnings,
  missing = {},
  proteinNote,
}: {
  amounts: Partial<Record<NutrientKey, number>>;
  qualities: Partial<Record<NutrientKey, Quality>>;
  warnings: Warning[];
  missing?: Partial<Record<NutrientKey, number>>;
  proteinNote?: React.ReactNode;
}) {
  const { protein: p, carbs: c, fat: f } = amounts;
  const known = p !== undefined && c !== undefined && f !== undefined;
  const total = known ? p * 17 + c * 17 + f * 37 : 0;
  const split = known && total > 0 ? [p * 17, c * 17, f * 37].map((e) => (e / total) * 100) : null;
  return (
    <section className="rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-3xl font-semibold tabular-nums" data-testid="kcal">
          {amounts.energy_kj === undefined ? '-' : `${missing.energy_kj ? '≥ ' : ''}${formatAmount(kcal(amounts.energy_kj))}`}
        </span>
        <span className="text-muted">kcal</span>
        {amounts.energy_kj !== undefined && <span className="ml-2 text-sm text-muted">{formatAmount(amounts.energy_kj)} kJ</span>}
        <Mark quality={qualities.energy_kj} />
        {missing.energy_kj ? (
          <span className="ml-2 text-xs text-muted">
            ({missing.energy_kj} item{missing.energy_kj > 1 ? 's' : ''} no data)
          </span>
        ) : null}
      </div>
      {split && (
        <div className="mt-4">
          <div className="flex h-2 overflow-hidden rounded-full" aria-label="Energy split between protein, carbs and fat">
            <div className="bg-accent" style={{ width: `${split[0]}%` }} />
            <div className="bg-warn" style={{ width: `${split[1]}%` }} />
            <div className="bg-danger" style={{ width: `${split[2]}%` }} />
          </div>
          <div className="mt-1.5 flex gap-4 text-xs text-muted">
            <span><span className="mr-1 inline-block size-2 rounded-full bg-accent" />Protein {Math.round(split[0])}%</span>
            <span><span className="mr-1 inline-block size-2 rounded-full bg-warn" />Carbs {Math.round(split[1])}%</span>
            <span><span className="mr-1 inline-block size-2 rounded-full bg-danger" />Fat {Math.round(split[2])}%</span>
          </div>
        </div>
      )}
      <dl className="mt-5 grid grid-cols-3 gap-x-4 sm:grid-cols-4 sm:gap-x-6 gap-y-4">
        {CELLS.map(([label, key]) => (
          <div key={key}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-lg tabular-nums">
              <span className="mr-1.5 whitespace-nowrap">
                {amounts[key] === undefined ? '-' : `${missing[key] ? '≥ ' : ''}${formatAmount(amounts[key]!)} ${NUTRIENT_BY_KEY[key].unit}`}
              </span>
              <Mark quality={qualities[key]} />
              {key === 'protein' && proteinNote}
              {missing[key] ? (
                <span className="block text-[11px] text-muted">
                  {missing[key]} item{missing[key]! > 1 ? 's' : ''} no data
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
      {warnings.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {warnings.map((w) => (
            <span
              key={`${w.key}-${w.level}`}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${w.level === 'high' ? 'bg-warn/15 text-warn' : 'bg-danger/15 text-danger'}`}
            >
              {w.level === 'high' ? `High in ${HIGH_LABEL[w.key] ?? NUTRIENT_BY_KEY[w.key].name}` : `Above safe upper limit: ${NUTRIENT_BY_KEY[w.key].name}`}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
