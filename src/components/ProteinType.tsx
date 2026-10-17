import { EAA_NAMES } from '@/lib/protein';
import type { FoodSummary } from '@/lib/types';

const BASIS_NOTE = {
  amino_acids: 'from measured amino acids',
  food_type: 'typical for this food type',
  estimated: 'estimated from a similar food',
} as const;

export function proteinTypeText(f: Pick<FoodSummary, 'proteinType' | 'weakestAa' | 'aminoScore'>): string | null {
  if (!f.proteinType) return null;
  const pct = f.aminoScore !== null ? ` ${Math.round(f.aminoScore * 100)}%` : '';
  if (f.proteinType === 'complete') return `Complete${pct}`;
  return f.weakestAa ? `Incomplete${pct} · low in ${EAA_NAMES[f.weakestAa]}` : 'Incomplete';
}

export function ProteinType({ food }: { food: Pick<FoodSummary, 'proteinType' | 'proteinBasis' | 'weakestAa' | 'aminoScore'> }) {
  const text = proteinTypeText(food);
  if (!text || !food.proteinBasis) return null;
  const title =
    `${food.proteinType === 'complete' ? 'All 9 essential amino acids reach at least 90% of the WHO adult reference.' : 'At least one essential amino acid is below 90% of the WHO adult reference.'}` +
    (food.weakestAa ? ` Weakest: ${EAA_NAMES[food.weakestAa]}.` : '') +
    ` Basis: ${BASIS_NOTE[food.proteinBasis]}.`;
  return (
    <span
      data-testid="protein-type"
      title={title}
      className={`block text-[11px] ${food.proteinType === 'complete' ? 'text-accent' : 'text-warn'}`}
    >
      {text}
      {food.proteinBasis !== 'amino_acids' && <span className="text-muted"> ({food.proteinBasis === 'food_type' ? 'typical' : 'est.'})</span>}
    </span>
  );
}
