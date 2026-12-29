import Link from 'next/link';
import { formatAmount } from '@/lib/format';
import type { GoalKey, GoalProgress } from '@/lib/goals';
import type { DbState } from '@/lib/useDb';
import { Badge } from '../Badge';
import { NutrientBar } from '../NutrientBar';

const NAME: Record<GoalKey, string> = { energy_kj: 'Energy', protein: 'Protein', carbs: 'Carbs', fat: 'Fat' };
const BOUND = { left: 'up to ', over: 'at least ' } as const;

function remainder(p: Exclude<GoalProgress, { kind: 'no_data' }>, unit: string) {
  if (p.partial && p.amount === 0) return 'goal reached or over';
  return `${p.partial ? BOUND[p.kind] : ''}${formatAmount(p.amount)} ${unit} ${p.kind}`;
}

export function DayGoals({ progress, foods }: { progress: GoalProgress[]; foods: DbState['status'] }) {
  if (!progress.length) {
    return (
      <p className="text-sm text-muted">
        No daily goals set.{' '}
        <Link href="/profile#daily-goals" className="underline hover:text-ink">
          Set goals in Profile
        </Link>
      </p>
    );
  }
  return (
    <section className="rounded-lg border border-line bg-surface p-4 sm:px-5" data-testid="day-goals">
      <h2 className="font-medium">Daily goals</h2>
      <ul className="mt-3 grid gap-x-10 gap-y-4 sm:grid-cols-2">
        {progress.map((p) => {
          const unit = p.key === 'energy_kj' ? 'kcal' : 'g';
          const known = p.kind !== 'no_data';
          return (
            <li key={p.key} className="text-sm" data-testid={`goal-${p.key}`}>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  {NAME[p.key]}
                  {known && p.quality !== 'measured' && <Badge kind={p.quality} />}
                </span>
                <span className="text-right tabular-nums">
                  {known ? `${p.partial ? '≥ ' : ''}${formatAmount(p.eaten)}` : foods === 'loading' ? '…' : '-'}
                  <span className="text-muted">
                    {' '}
                    of {formatAmount(p.goal)} {unit}
                  </span>
                </span>
              </div>
              <NutrientBar fraction={known ? p.fraction : null} />
              <p className="mt-1 min-h-4 text-right text-xs tabular-nums text-muted">
                {known ? remainder(p, unit) : foods === 'ready' && 'no data'}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
