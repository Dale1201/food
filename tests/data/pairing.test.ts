import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { openDb } from '@/lib/db';
import { PAIRING_PARTNERS, pairingFor } from '@/lib/pairing';
import { aminoScore, mixtureScore, parseEaaProfile } from '@/lib/protein';
import { getFood, getPairingPartners } from '@/lib/queries';

const db = await openDb(new Uint8Array(readFileSync('public/food.db')));
const partners = getPairingPartners(db);

test.each(PAIRING_PARTNERS.map((p) => [p.name, p.id]))('%s (%s) exists with a measured profile', (name, id) => {
  expect(partners.map((p) => p.id)).toContain(id);
  const words = name.toLowerCase().match(/lentil|chickpea|kidney|rice|pita|quinoa|cashew|pistachio|pumpkin|milk|yogh?urt|cheddar|egg|tuna|chicken|tofu/)![0];
  expect(getFood(db, id)!.name.toLowerCase().replace('yogurt', 'yoghurt')).toContain(words);
});

test('stored profiles reproduce the stored score and weakest amino acid', () => {
  const rows = db.all<{ profile: string; score: number; weakest: string }>(
    'SELECT amino_profile AS profile, amino_score AS score, weakest_aa AS weakest FROM foods WHERE amino_profile IS NOT NULL',
  );
  expect(rows.length).toBeGreaterThan(4000);
  const off = rows.filter((r) => Math.abs(aminoScore(parseEaaProfile(r.profile)!).score - r.score) > 0.01);
  expect(off).toEqual([]);
});

test('only foods with measured amino acids have a profile', () => {
  const [{ n }] = db.all<{ n: number }>("SELECT count(*) AS n FROM foods WHERE (amino_profile IS NOT NULL) != (protein_basis IS 'amino_acids')");
  expect(n).toBe(0);
});

test.each([
  ['white rice', 'usda-168935', 158],
  ['wholemeal pita', 'fsanz-F001404', 66],
  ['almonds', 'fsanz-F006081', 30],
])('%s gets several partners, and each pair really is complete', (_, id, grams) => {
  const food = getFood(db, id)!;
  const pairing = pairingFor(food, grams, 'omnivore', partners);
  if (pairing?.kind !== 'measured') throw new Error('expected a measured pairing');
  expect(pairing.suggestions.length).toBeGreaterThanOrEqual(3);
  expect(pairing.suggestions.map((s) => s.name)).toContain('Cooked lentils');
  for (const s of pairing.suggestions) {
    const partner = getFood(db, s.id)!;
    const mix = mixtureScore([
      { profile: food.aminoProfile!, protein: (food.proteinPer100! * grams) / 100 },
      { profile: partner.aminoProfile!, protein: (partner.proteinPer100! * s.amount.grams) / 100 },
    ]);
    expect(mix.score).toBeGreaterThanOrEqual(0.9);
  }
});

const idOf = (name: string) => db.all<{ id: string }>('SELECT id FROM foods WHERE name = @name', { name })[0].id;

test('a whole USDA fruit gets sweet partners, though its category also holds juices', () => {
  const pairing = pairingFor(getFood(db, idOf('Nectarines, raw'))!, 300, 'omnivore', partners);
  expect(pairing?.kind).toBe('measured');
  expect(pairingFor(getFood(db, idOf('Pineapple juice, frozen concentrate, unsweetened, undiluted'))!, 300, 'omnivore', partners)).toBeNull();
});

test.each(['Mushroom, common, fresh, raw', 'Pumpkin, peeled, fresh, baked, no added fat'])('%s is a vegetable, so it gets partners without measured amino acids', (name) => {
  const food = { ...getFood(db, idOf(name))!, proteinType: 'incomplete' as const, proteinBasis: 'food_type' as const, weakestAa: null, aminoProfile: null };
  expect(pairingFor(food, 300, 'omnivore', partners)?.kind).toBe('typical');
});

test('a savoury pie is not limited to sweet partners', () => {
  const pita = getFood(db, 'fsanz-F001404')!;
  const names = (name: string) => {
    const pairing = pairingFor({ ...pita, name, category: 'Savoury pastry products, pies, rolls and envelopes' }, 66, 'omnivore', partners);
    return pairing?.kind === 'measured' ? pairing.suggestions.map((s) => s.name) : [];
  };
  expect(names('Pie, savoury, vegetable, homemade')).toContain('Cooked lentils');
  expect(names('Pie, sweet, apple, homemade')).not.toContain('Cooked lentils');
});

test('peanut butter on bread is not offered: both are short on lysine', () => {
  const bread = getFood(db, 'fsanz-F001404')!;
  const peanutButter = getFood(db, 'usda-172470')!;
  const parts = [bread, peanutButter].map((f) => ({ profile: f.aminoProfile!, protein: f.proteinPer100! }));
  expect(mixtureScore(parts)).toMatchObject({ complete: false, weakest: 'lys' });
});

test.each([
  ['a raw apple', 'usda-171688', 182],
  ['a lettuce leaf', 'fsanz-F005192', 15],
  ['beef mince', 'usda-171794', 85],
])('%s gets no pairing', (_, id, grams) => {
  expect(pairingFor(getFood(db, id)!, grams, 'omnivore', partners)).toBeNull();
});
