import { NUTRIENTS, type NutrientKey } from './nutrients';
import { normalizeQuery } from './search';
import { kcal, kj } from './serving';
import type { FoodDetail } from './types';

export type LabelKey = Exclude<NutrientKey, 'energy_kj'>;
export type ServingUnit = 'g' | 'mL';
export type PanelBasis = '100' | 'serve';
export type EnergyUnit = 'kJ' | 'kcal';

/** A Nutrition Information Panel exactly as typed, so editing shows the same numbers again. */
export interface PacketLabel {
  name: string;
  serving: { amount: number; unit: ServingUnit };
  /** The column of the panel the amounts come from. */
  basis: PanelBasis;
  energy: { amount: number; unit: EnergyUnit };
  /** A nutrient that is not on the label is absent, never 0. */
  nutrients: Partial<Record<LabelKey, number>>;
}

export interface CustomFood extends PacketLabel {
  id: string;
}

export const PANEL_KEYS = ['protein', 'fat', 'sat_fat', 'carbs', 'sugars', 'sodium'] as const satisfies readonly LabelKey[];
export const LABEL_KEYS = NUTRIENTS.map((n) => n.key).filter((k): k is LabelKey => k !== 'energy_kj');
export const EXTRA_KEYS = LABEL_KEYS.filter((k) => !PANEL_KEYS.some((p) => p === k));

export const MAX_NAME = 80;
const MAX_AMOUNT = 1_000_000;
const ID_PREFIX = 'custom-';

export const isCustomId = (id: string) => id.startsWith(ID_PREFIX);
export const newCustomId = () => `${ID_PREFIX}${crypto.randomUUID()}`;

const isAmount = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= MAX_AMOUNT;
const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

function parseCustomFood(raw: unknown): CustomFood | null {
  const { id, name, basis, ...rest } = record(raw);
  const serving = record(rest.serving);
  const energy = record(rest.energy);
  if (typeof id !== 'string' || !isCustomId(id) || typeof name !== 'string' || !name.trim()) return null;
  if (basis !== '100' && basis !== 'serve') return null;
  if (!isAmount(serving.amount) || serving.amount === 0 || (serving.unit !== 'g' && serving.unit !== 'mL')) return null;
  if (!isAmount(energy.amount) || (energy.unit !== 'kJ' && energy.unit !== 'kcal')) return null;
  const typed = record(rest.nutrients);
  const nutrients: CustomFood['nutrients'] = {};
  for (const key of LABEL_KEYS) {
    const v = typed[key];
    if (isAmount(v)) nutrients[key] = v;
  }
  return { id, name, basis, serving: { amount: serving.amount, unit: serving.unit }, energy: { amount: energy.amount, unit: energy.unit }, nutrients };
}

export function parseCustomFoods(raw: unknown): CustomFood[] {
  return Array.isArray(raw) ? raw.map(parseCustomFood).filter((f) => f !== null) : [];
}

export function upsertCustomFood(foods: CustomFood[], food: CustomFood): CustomFood[] {
  return foods.some((f) => f.id === food.id) ? foods.map((f) => (f.id === food.id ? food : f)) : [food, ...foods];
}

function per100(label: PacketLabel): Partial<Record<NutrientKey, number>> {
  const factor = label.basis === 'serve' ? 100 / label.serving.amount : 1;
  const out: Partial<Record<NutrientKey, number>> = {
    energy_kj: (label.energy.unit === 'kcal' ? kj(label.energy.amount) : label.energy.amount) * factor,
  };
  for (const key of LABEL_KEYS) {
    const v = label.nutrients[key];
    if (v !== undefined) out[key] = v * factor;
  }
  return out;
}

/** 1 mL counts as 1 g, so a serving in mL has the same number of grams. */
export function toFoodDetail(food: CustomFood): FoodDetail {
  const { amount, unit } = food.serving;
  const amounts = per100(food);
  const portion = { label: unit === 'g' ? '1 serve' : `${amount} mL serve`, grams: amount, isDefault: true };
  return {
    id: food.id,
    name: food.name,
    plainName: food.name,
    source: 'custom',
    kind: 'ingredient',
    region: 'au',
    chain: null,
    chainName: null,
    grade: null,
    score: null,
    proteinType: null,
    proteinBasis: null,
    weakestAa: null,
    aminoScore: null,
    aminoProfile: null,
    defaultPortion: portion,
    energyKjPer100: amounts.energy_kj ?? null,
    proteinPer100: amounts.protein ?? null,
    category: null,
    description: null,
    ingredients: [],
    sourceUrl: null,
    estimateRef: null,
    density: unit === 'mL' ? 1 : null,
    portions: [portion],
    nutrients: NUTRIENTS.flatMap(({ key }) => {
      const v = amounts[key];
      return v === undefined ? [] : [{ key, per100: v, quality: 'label' as const }];
    }),
  };
}

/** Matches the database search: every word of the query starts a word of the name, plural or not. */
export function searchCustomFoods<T extends { name: string }>(foods: readonly T[], q: string): T[] {
  const query = normalizeQuery(q);
  if (!query) return [];
  const stems = query.split(' ').map((t) => t.replace(/(?<=...)(ies|es|s)$/, ''));
  const rank = (name: string) => (name === query ? 0 : name.startsWith(query) ? 1 : 2);
  return foods
    .map((food) => ({ food, name: normalizeQuery(food.name) }))
    .filter(({ name }) => stems.every((s) => name.split(' ').some((word) => word.startsWith(s))))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
    .map(({ food }) => food);
}

/** Custom foods first, but in a short list they leave half the places for the database. */
export function mergeResults<T>(custom: T[], fromDb: T[], limit: number): T[] {
  return [...custom.slice(0, Math.max(Math.ceil(limit / 2), limit - fromDb.length)), ...fromDb].slice(0, limit);
}

const PART_OF: [part: LabelKey, whole: LabelKey, message: string][] = [
  ['sat_fat', 'fat', 'More saturated fat than total fat.'],
  ['trans_fat', 'fat', 'More trans fat than total fat.'],
  ['sugars', 'carbs', 'More sugars than carbohydrate.'],
  ['added_sugars', 'sugars', 'More added sugars than sugars.'],
];
const PURE_FAT_KJ = 3700;

/** Likely typing slips. They never block saving, because real labels are sometimes odd. */
export function labelWarnings(label: PacketLabel): string[] {
  const { energy_kj: energy = 0, ...n } = per100(label);
  const { protein, fat, carbs, fibre = 0, alcohol = 0 } = n;
  const out: string[] = [];
  const weight = (protein ?? 0) + (fat ?? 0) + (carbs ?? 0) + fibre + alcohol;
  // 100 mL of syrup can weigh 140 g.
  const max = label.serving.unit === 'mL' ? 140 : 100;
  if (weight > max * 1.01) {
    const of = label.basis === 'serve' ? 'the serving weighs' : `${max} g per 100 ${label.serving.unit}`;
    out.push(`Protein, fat and carbohydrate add up to more than ${of}.`);
  }
  for (const [part, whole, message] of PART_OF) {
    const [p, w] = [n[part], n[whole]];
    if (p !== undefined && w !== undefined && p > w) out.push(message);
  }
  if (protein !== undefined && fat !== undefined && carbs !== undefined) {
    const expected = protein * 17 + fat * 37 + carbs * 17 + fibre * 8 + alcohol * 29;
    const fits = (kjPer100: number) => Math.abs(kjPer100 - expected) <= Math.max(120, expected * 0.2);
    if (!fits(energy)) {
      const swap = label.energy.unit === 'kJ' ? { real: kj(energy), unit: 'kcal' } : { real: kcal(energy), unit: 'kJ' };
      const hint = fits(swap.real) ? ` The number looks like ${swap.unit}, not ${label.energy.unit}.` : ' Fibre, alcohol or sweeteners can explain a gap.';
      out.push(`Energy does not match the protein, fat and carbohydrate.${hint}`);
    }
  } else if (energy > PURE_FAT_KJ * 1.05 * (max / 100)) {
    out.push('Energy is higher than in pure fat.');
  }
  return out;
}

export interface LabelDraft {
  name: string;
  serving: string;
  unit: ServingUnit;
  basis: PanelBasis;
  energy: string;
  energyUnit: EnergyUnit;
  nutrients: Partial<Record<LabelKey, string>>;
}

export type DraftField = 'name' | 'serving' | 'energy' | LabelKey;
export type DraftErrors = Partial<Record<DraftField, string>>;

export const emptyDraft = (name = ''): LabelDraft => ({ name: name.slice(0, MAX_NAME), serving: '', unit: 'g', basis: '100', energy: '', energyUnit: 'kJ', nutrients: {} });

export function draftOf(label: PacketLabel): LabelDraft {
  return {
    name: label.name,
    serving: String(label.serving.amount),
    unit: label.serving.unit,
    basis: label.basis,
    energy: String(label.energy.amount),
    energyUnit: label.energy.unit,
    nutrients: Object.fromEntries(Object.entries(label.nutrients).map(([k, v]) => [k, String(v)])),
  };
}

export function parseAmount(input: string): number | null {
  const s = input.trim().replace(/^\d{1,3}(,\d{3})+(?=\.|$)/, (m) => m.replaceAll(',', ''));
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return isAmount(n) ? n : null;
}

function parseServing(input: string): number | null {
  const n = parseAmount(input);
  return n && n <= 5000 ? n : null;
}

/** The same amount in the panel's other column, to check against the packet. */
export function otherColumn(draft: LabelDraft, input: string): number | null {
  const serving = parseServing(draft.serving);
  const v = parseAmount(input);
  if (serving === null || v === null) return null;
  return draft.basis === '100' ? (v * serving) / 100 : (v * 100) / serving;
}

export function parseDraft(draft: LabelDraft): { ok: true; label: PacketLabel } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const name = draft.name.trim().replace(/\s+/g, ' ');
  if (!name) errors.name = 'Enter a name.';
  const serving = parseServing(draft.serving);
  if (serving === null) errors.serving = 'Enter a serving size above 0 and up to 5,000.';
  const energy = parseAmount(draft.energy);
  if (energy === null) errors.energy = 'Enter the energy as a number.';
  const nutrients: PacketLabel['nutrients'] = {};
  for (const key of LABEL_KEYS) {
    const input = draft.nutrients[key]?.trim();
    if (!input) continue;
    const v = parseAmount(input);
    if (v === null) errors[key] = 'Enter a number, or leave it blank.';
    else nutrients[key] = v;
  }
  if (serving === null || energy === null || Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    label: { name, serving: { amount: serving, unit: draft.unit }, basis: draft.basis, energy: { amount: energy, unit: draft.energyUnit }, nutrients },
  };
}
