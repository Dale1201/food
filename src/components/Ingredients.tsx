import Link from 'next/link';
import { formatAmount } from '@/lib/format';
import { foodHref } from '@/lib/routes';
import { scale } from '@/lib/serving';
import type { Ingredient } from '@/lib/types';

function weightChange(ingredients: Ingredient[]): string {
  const pct = Math.round((100 / ingredients.reduce((sum, i) => sum + i.per100, 0) - 1) * 100);
  if (pct === 0) return '';
  return pct < 0 ? ` The amounts are before cooking or drying, which takes off ${-pct}% of the weight.` : ` The amounts are before cooking or soaking, which adds ${pct}% to the weight.`;
}

export function Ingredients({ ingredients, grams }: { ingredients: Ingredient[]; grams: number }) {
  if (ingredients.length === 0) return null;
  return (
    <section data-testid="ingredients">
      <h2 className="font-medium">What&apos;s in this</h2>
      <p className="my-1 md:mb-3 max-w-prose text-sm text-muted">
        This is FSANZ&apos;s standard recipe for {formatAmount(grams)} g.{weightChange(ingredients)}
      </p>
      <ul className="grid gap-x-12 text-sm md:grid-cols-2 md:gap-y-3">
        {ingredients.map((i) => (
          <li key={i.id} className="flex items-baseline justify-between gap-4">
            <Link href={foodHref(i.id)} className="min-w-0 flex-1 underline decoration-line underline-offset-4 max-md:py-3">
              {i.plainName}
            </Link>
            <span className="shrink-0 tabular-nums text-muted">{formatAmount(scale(i.per100, grams))} g</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
