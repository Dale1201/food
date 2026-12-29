import Database from 'better-sqlite3';
import { expect, test } from 'vitest';
import { needFor, needOptions, type Need } from '@/lib/need';
import type { NutrientKey } from '@/lib/nutrients';
import { targetsFor } from '@/lib/nrv';
import { DEFAULT_PROFILE, type Profile } from '@/lib/profile';
import { getFood } from '@/lib/queries';
import { amountsFor } from '@/lib/serving';
import { ulAmount } from '@/lib/warnings';

const sqlite = new Database('public/food.db', { readonly: true, fileMustExist: true });
const db = {
  all: <T>(sql: string, params?: unknown): T[] => {
    const s = sqlite.prepare(sql);
    return (params === undefined ? s.all() : Array.isArray(params) ? s.all(...params) : s.all(params)) as T[];
  },
};
const woman: Profile = { ...DEFAULT_PROFILE, sex: 'female' };
const need = (id: string, key: NutrientKey, profile = DEFAULT_PROFILE): Need | null => needFor(getFood(db, id)!, key, profile);

test.each([
  ['raw spinach', 'fsanz-F008761', 'vit_a', 'realistic'],
  ['oysters', 'fsanz-F006285', 'zinc', 'realistic'],
  ['orange', 'fsanz-F006277', 'vit_c', 'realistic'],
  ['milk', 'fsanz-F005634', 'calcium', 'realistic'],
  ['iodised salt', 'fsanz-F007878', 'iodine', 'realistic'],
  ['one Brazil nut', 'fsanz-F006087', 'selenium', 'realistic'],
  ['fortified cereal', 'fsanz-F001720', 'iron', 'realistic'],
  ['rice', 'fsanz-F007661', 'iron', 'too_much'],
  ['dried oregano', 'fsanz-F006281', 'iron', 'too_much'],
  ['tap water', 'fsanz-F009527', 'calcium', 'too_much'],
  ['olive oil', 'fsanz-F006177', 'ala', 'too_much'],
  ['tea', 'fsanz-F009125', 'potassium', 'too_much'],
  ['wings', 'kfc-au-wicked-wings', 'iron', 'too_much'],
] as const)('%s is judged as a person would', (_, id, key, kind) => {
  expect(need(id, key)?.kind).toBe(kind);
});

test('iron from liver, copper from Brazil nuts and anything from wine meet the right limit first', () => {
  expect(need('fsanz-F000620', 'iron', woman)).toMatchObject({ kind: 'over_limit', limits: [{ key: 'retinol' }] });
  expect(need('fsanz-F006087', 'copper')).toMatchObject({ kind: 'over_limit', limits: [{ key: 'selenium' }] });
  expect(need('fsanz-F009571', 'magnesium')).toMatchObject({ kind: 'too_much', limits: [{ key: 'alcohol' }], serving: null });
});

test('no amount offered for any food passes an upper limit or falls short of the target', () => {
  const ids = sqlite.prepare('SELECT id FROM foods').pluck().all() as string[];
  const problems: string[] = [];
  for (const profile of [DEFAULT_PROFILE, { ...woman, lifeStage: 'pregnant' as const }]) {
    const targets = targetsFor(profile);
    for (const id of ids) {
      const food = getFood(db, id)!;
      for (const { key } of needOptions(food, profile)) {
        const n = needFor(food, key, profile)!;
        const grams = n.kind === 'realistic' ? n.grams : n.kind === 'over_limit' ? n.within?.grams : n.serving?.grams;
        if (grams === undefined) continue;
        const amounts = amountsFor(food.nutrients, grams);
        if (n.kind === 'realistic' && amounts[key]! < targets[key]!.amount * 0.9999) problems.push(`${id} ${key} falls short`);
        for (const [k, t] of Object.entries(targets) as [NutrientKey, { ul?: number }][]) {
          if (t.ul !== undefined && (ulAmount(k, amounts) ?? 0) > t.ul * 1.0001) problems.push(`${id} ${key} passes ${k} at ${grams} g`);
        }
      }
    }
  }
  expect(problems).toEqual([]);
}, 120_000);
