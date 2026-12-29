import type { Totals } from '@/lib/totals';
import { otherRows } from './micro-rows';
import { NutrientAmount } from './NutrientAmount';

export function OtherNutrients(totals: Totals) {
  return (
    <section className="pt-2">
      <h2 className="mb-3 font-medium">Other nutrients</h2>
      <ul className="grid gap-x-12 gap-y-3 md:grid-cols-2" data-testid="other-nutrients">
        {otherRows(totals).map((r) => (
          <li key={r.key} className="flex items-baseline gap-2 text-sm">
            <NutrientAmount row={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}
