import { describe, expect, test } from 'vitest';
import { AFCD_MAP, AUSNUT_MAP, fsanzProfile, mapFsanzRow, mapUsdaNutrients, normalizeHeader, toNum, usdaProfile } from './maps';
import { NUTRIENTS } from '@/lib/nutrients';

describe('normalizeHeader', () => {
  test('collapses CRLF and whitespace', () => {
    expect(normalizeHeader('Energy with dietary fibre, equated \r\n(kJ)')).toBe('Energy with dietary fibre, equated (kJ)');
  });
});

describe('toNum', () => {
  test.each([[3, 3], ['2.5', 2.5], [null, null], ['', null], ['n/a', null], [Number.NaN, null]])('%s', (v, want) => {
    expect(toNum(v)).toBe(want);
  });
});

describe('maps', () => {
  test('every mapped key is a registry key', () => {
    const keys = new Set<string>(NUTRIENTS.map((n) => n.key));
    for (const m of [AFCD_MAP, AUSNUT_MAP]) for (const v of Object.values(m)) expect(keys.has(v.key)).toBe(true);
  });

  test('mapFsanzRow maps known columns, converts trans fat mg to g, keeps raw extras, skips %T and mg/gN', () => {
    const headers = ['Public Food Key', 'Classification', 'Derivation', 'Food Name', 'Iron (Fe) (mg)', 'Total trans fatty acids, imputed (mg)', 'Lutein (ug)', 'C4 (%T)', 'Alanine (mg/gN)', 'Calcium (Ca) (mg)'];
    const row = ['F1', 1, 'Analysed', 'Thing', 3.2, 500, 12, 1, 2, null];
    const { mapped, raw } = mapFsanzRow(headers, row, AFCD_MAP, 4);
    expect(mapped).toEqual({ iron: 3.2, trans_fat: 0.5 });
    expect(raw).toEqual({ 'Lutein (ug)': 12 });
  });
});

describe('mapUsdaNutrients', () => {
  test('derives available carbs, energy kJ fallback, omega-3 sum in mg', () => {
    const raw = new Map<number, number>([
      [1008, 100], [1005, 20], [1079, 5], [1278, 0.1], [1272, 0.2], [1280, 0.05], [1270, 0.4], [1093, 300],
    ]);
    const out = mapUsdaNutrients(raw);
    expect(out.energy_kj).toBeCloseTo(418.4);
    expect(out.carbs).toBe(15);
    expect(out.lc_omega3).toBeCloseTo(350);
    expect(out.ala).toBe(0.4);
    expect(out.sodium).toBe(300);
  });

  test('maps preformed retinol', () => {
    expect(mapUsdaNutrients(new Map([[1105, 120]])).retinol).toBe(120);
    expect(AFCD_MAP['Retinol (preformed vitamin A) (ug)']).toEqual({ key: 'retinol' });
    expect(AUSNUT_MAP['Preformed vitamin A (retinol) (ug)']).toEqual({ key: 'retinol' });
  });

  test('maps alcohol and water, and prefers linoleic acid over undifferentiated 18:2', () => {
    expect(mapUsdaNutrients(new Map([[1018, 10.6], [1051, 86.5], [1316, 0.4], [1269, 0.9]]))).toEqual({ alcohol: 10.6, water: 86.5, omega6: 0.4 });
    expect(mapUsdaNutrients(new Map([[1269, 0.9]]))).toEqual({ omega6: 0.9 });
    expect(mapUsdaNutrients(new Map([[1003, 10]]))).toEqual({ protein: 10 });
  });

  test('prefers measured kJ and ALA c,c,c; carbs never negative', () => {
    const out = mapUsdaNutrients(new Map([[1062, 1100], [1008, 263], [1404, 0.3], [1270, 0.9], [1005, 1], [1079, 3]]));
    expect(out.energy_kj).toBe(1100);
    expect(out.ala).toBe(0.3);
    expect(out.carbs).toBe(0);
  });

  test('omits omega-3 when no component present', () => {
    expect(mapUsdaNutrients(new Map([[1003, 10]])).lc_omega3).toBeUndefined();
  });
});

describe('amino acid profiles', () => {
  const afcdRaw = {
    'Histidine (mg)': 340, 'Isoleucine (mg)': 460, 'Leucine (mg)': 800, 'Lysine (mg)': 840, 'Methionine (mg)': 260,
    'Cystine plus cysteine (mg)': 120, 'Phenylalanine (mg)': 400, 'Tyrosine (mg)': 400, 'Threonine (mg)': 440,
    'Tryptophan (mg)': 110, 'Valine (mg)': 500,
  };

  test('FSANZ mg per 100 g becomes mg per g protein', () => {
    expect(fsanzProfile(afcdRaw, 10)).toEqual({ his: 34, ile: 46, leu: 80, lys: 84, saa: 38, aaa: 80, thr: 44, trp: 11, val: 50 });
  });

  test('USDA g per 100 g becomes mg per g protein', () => {
    const raw = new Map([[1221, 0.34], [1212, 0.46], [1213, 0.8], [1214, 0.84], [1215, 0.26], [1216, 0.12], [1217, 0.4], [1218, 0.4], [1211, 0.44], [1210, 0.11], [1219, 0.5]]);
    const p = usdaProfile(raw, 10)!;
    expect(p.lys).toBeCloseTo(84);
    expect(p.saa).toBeCloseTo(38);
  });

  test('missing any essential amino acid or protein gives null', () => {
    const noLysine: Record<string, number> = { ...afcdRaw };
    delete noLysine['Lysine (mg)'];
    expect(fsanzProfile(noLysine, 10)).toBeNull();
    expect(fsanzProfile(afcdRaw, 0)).toBeNull();
    expect(usdaProfile(new Map([[1214, 1]]), 10)).toBeNull();
  });
});
