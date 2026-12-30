import { formatUnit, inSentence } from './format';
import { shownAmount } from './goals';
import { isLimit, referenceTarget } from './nrv';
import { isNutrientKey, NUTRIENT_BY_KEY, type NutrientKey } from './nutrients';
import type { Basis } from './queries';
import { kj } from './serving';

export type ConditionOp = 'min' | 'max';

export interface Condition {
  key: NutrientKey;
  op: ConditionOp;
  /** In the nutrient's unit, so energy is in kJ. People see and type energy in kcal. */
  amount: number;
}

export const MAX_CONDITIONS = 4;
export const OP_LABEL: Record<ConditionOp, string> = { min: 'at least', max: 'at most' };

const MAX_AMOUNT = 100_000;
// The share of the reference intake that Australian labelling asks for before a "source of" claim.
export const SOURCE_SHARE = 0.1;

// Nutrients without a reference intake, in their own unit.
const DEFAULTS: Partial<Record<NutrientKey, Omit<Condition, 'key'>>> = {
  trans_fat: { op: 'max', amount: 0.5 },
  added_sugars: { op: 'max', amount: 5 },
  omega6: { op: 'min', amount: 1 },
  retinol: { op: 'max', amount: 300 },
  cholesterol: { op: 'max', amount: 30 },
  caffeine: { op: 'max', amount: 10 },
  alcohol: { op: 'max', amount: 0.5 },
  water: { op: 'min', amount: 50 },
};

const SUGGESTED: NutrientKey[] = ['protein', 'sodium', 'fibre', 'sat_fat', 'energy_kj', 'sugars', 'iron'];

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const toStored = (key: NutrientKey, shown: number) => round3(key === 'energy_kj' ? kj(shown) : shown);

function parseNumber(text: string, op: ConditionOp): number | null {
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  const n = round3(Number(text));
  return n <= MAX_AMOUNT && (op === 'max' || n > 0) ? n : null;
}

/** Reads what a person typed, in the unit shown to them. */
export function parseConditionAmount({ key, op }: Pick<Condition, 'key' | 'op'>, input: string): number | null {
  const shown = parseNumber(input.trim(), op);
  return shown === null ? null : parseNumber(String(toStored(key, shown)), op);
}

export const isFree = (others: readonly Condition[], key: NutrientKey, op: ConditionOp) => !others.some((c) => c.key === key && c.op === op);

/** The URL form: `protein-min-5 sodium-max-120`. Malformed and repeated parts are ignored. */
export function parseConditions(raw: string | null): Condition[] {
  const out: Condition[] = [];
  for (const part of (raw ?? '').split(' ')) {
    const [key, op, text, ...rest] = part.split('-');
    if (rest.length || !isNutrientKey(key) || (op !== 'min' && op !== 'max') || text === undefined) continue;
    const amount = parseNumber(text, op);
    if (amount !== null && isFree(out, key, op)) out.push({ key, op, amount });
  }
  return out.slice(0, MAX_CONDITIONS);
}

export const formatConditions = (list: readonly Condition[]) => list.map((c) => `${c.key}-${c.op}-${c.amount}`).join(' ');

export function defaultCondition(key: NutrientKey): Condition {
  const preset = DEFAULTS[key];
  if (preset) return { key, ...preset };
  const share = shownAmount(key, (referenceTarget(key) ?? 0) * SOURCE_SHARE);
  return { key, op: isLimit(key) ? 'max' : 'min', amount: toStored(key, Number(share.toPrecision(2))) };
}

/** The condition to add next, or null when the list is full. */
export function suggestCondition(list: readonly Condition[], mainKey: NutrientKey | null): Condition | null {
  if (list.length >= MAX_CONDITIONS) return null;
  const used = new Set([mainKey, ...list.map((c) => c.key)]);
  const key = SUGGESTED.find((k) => !used.has(k));
  return key ? defaultCondition(key) : null;
}

export function withOp(c: Condition, op: ConditionOp): Condition {
  const amount = op === 'min' && c.amount === 0 ? defaultCondition(c.key).amount : c.amount;
  return { key: c.key, op, amount };
}

export function withNutrient(others: readonly Condition[], key: NutrientKey): Condition {
  const c = defaultCondition(key);
  return isFree(others, key, c.op) ? c : withOp(c, c.op === 'min' ? 'max' : 'min');
}

/** Every food has 100 kcal per 100 kcal, so there an energy condition is about energy per 100 g. */
export const conditionBasis = (key: NutrientKey, basis: Basis): Basis => (key === 'energy_kj' && basis === '100kcal' ? '100g' : basis);

export const shownUnit = (key: NutrientKey) => (key === 'energy_kj' ? 'kcal' : formatUnit(NUTRIENT_BY_KEY[key].unit));
export const shownConditionAmount = (c: Condition) => round3(shownAmount(c.key, c.amount));

export const describeCondition = (c: Condition) =>
  `${OP_LABEL[c.op]} ${shownConditionAmount(c).toLocaleString('en-AU')} ${shownUnit(c.key)} ${inSentence(NUTRIENT_BY_KEY[c.key].name)}`;
