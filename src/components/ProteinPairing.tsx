import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';
import type { Db } from '@/lib/db';
import { formatAmount } from '@/lib/format';
import { pairingFor, type Pairing } from '@/lib/pairing';
import type { Diet } from '@/lib/profile';
import { EAA_NAMES } from '@/lib/protein';
import { getPairingPartners } from '@/lib/queries';
import { foodHref } from '@/lib/routes';
import type { FoodDetail } from '@/lib/types';

const TYPICAL_LABEL = { food_type: 'typical', estimated: 'est.' } as const;

function headline(p: Pairing): string {
  if (p.kind === 'typical') return p.gap ? `Low in ${EAA_NAMES[p.gap]}` : 'Other protein foods fill the gaps';
  const [first] = p.suggestions;
  return first ? `Try ${first.name.toLowerCase()}, ${first.amount.label} (${first.amount.grams} g)` : 'Needs more than one other food';
}

function intro(p: Pairing, grams: number): string {
  if (p.kind === 'measured') {
    const serving = `${formatAmount(grams)} g`;
    return p.suggestions.length
      ? `This food is low in ${EAA_NAMES[p.gap]}. Any one of these makes the protein complete together with ${serving} of it.`
      : `This food is low in ${EAA_NAMES[p.gap]}. No usual portion of one other food makes the protein in ${serving} of it complete.`;
  }
  if (!p.gap) return 'The amino acids in this food have not been measured. These foods have complete protein.';
  const from = p.basis === 'estimated' ? 'A similar food is' : 'Foods of this type are usually';
  return `${from} low in ${EAA_NAMES[p.gap]}. These foods have plenty of it.`;
}

const Row = ({ id, name, children }: { id: string; name: string; children?: ReactNode }) => (
  <li>
    <Link href={foodHref(id)} className="flex min-h-11 items-center justify-between gap-4 py-1.5">
      <span className="min-w-0 underline decoration-line underline-offset-4">{name}</span>
      {children}
    </Link>
  </li>
);

export function ProteinPairing({ db, food, grams, diet }: { db: Db; food: FoodDetail; grams: number; diet: Diet }) {
  const partners = useMemo(() => getPairingPartners(db), [db]);
  const pairing = useMemo(() => pairingFor(food, grams, diet, partners), [food, grams, diet, partners]);
  if (!pairing) return null;
  return (
    <details className="group rounded-lg border border-line bg-surface text-sm" data-testid="protein-pairing">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium">Complete the protein</span>
          <span className="block text-muted">
            {headline(pairing)}
            {pairing.kind === 'typical' && ` (${TYPICAL_LABEL[pairing.basis]})`}
          </span>
        </span>
        <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0 fill-none stroke-muted group-open:rotate-180" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6 8 11 13 6" />
        </svg>
      </summary>
      <div className="space-y-2 px-4 pb-4 sm:px-5">
        <p>{intro(pairing, grams)}</p>
        <ul className="max-w-xl divide-y divide-line">
          {pairing.kind === 'measured'
            ? pairing.suggestions.map((s) => (
                <Row key={s.id} id={s.id} name={s.name}>
                  <span className="shrink-0 text-right tabular-nums">
                    {s.amount.label} ({s.amount.grams} g)
                    <span className="block text-[11px] text-accent">Complete {Math.round(s.score * 100)}%</span>
                  </span>
                </Row>
              ))
            : pairing.partners.map((p) => <Row key={p.id} id={p.id} name={p.name} />)}
        </ul>
        {/* https://www.betterhealth.vic.gov.au/health/healthyliving/vegetarian-and-vegan-eating */}
        <p className="text-xs text-muted">Foods do not need to be eaten in the same meal. A variety of protein foods over the day is enough.</p>
      </div>
    </details>
  );
}
