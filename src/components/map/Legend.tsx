import { isLimitMeasure, type Measure } from '@/lib/food-map';

const GRADES = [
  ['a', '80 or more'],
  ['b', '60'],
  ['c', '40'],
  ['d', '20'],
  ['e', '0'],
] as const;

export function GradeLegend() {
  return (
    <ul aria-label="Grades by score" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {GRADES.map(([grade, from]) => (
        <li key={grade} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-full" style={{ background: `var(--grade-${grade})` }} />
          <span className="font-medium text-ink">{grade.toUpperCase()}</span>
          {grade === 'a' ? from : `from ${from}`}
        </li>
      ))}
    </ul>
  );
}

export function Legend({ measure }: { measure: Measure }) {
  if (measure === 'score') return <GradeLegend />;
  return (
    <p className="flex items-center gap-2 text-xs text-muted">
      none
      <span aria-hidden className="h-2.5 w-28 rounded-full" style={{ background: `linear-gradient(90deg in oklab, var(--dot-empty), var(${isLimitMeasure(measure) ? '--grade-e' : '--yolk'}))` }} />
      half a day or more in one serve
    </p>
  );
}
