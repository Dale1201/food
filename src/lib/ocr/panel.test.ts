import { expect, test } from 'vitest';
import { readPanel, type TextLine } from './panel';

const HEIGHT = 40;
const COLUMNS = [150, 500, 700, 900];

type Cell = string | null | undefined;

/** Lays the cells out as a panel. `bend` lowers each row towards the right, as on a jar seen from above. */
function photo(rows: Cell[][], bend = 0): TextLine[] {
  return rows.flatMap((cells, row) =>
    cells.flatMap((text, column) => {
      const x = COLUMNS[column];
      if (!text) return [];
      return [{ text, score: 0.95, x, y: 100 + row * 50 + bend * x * x, width: text.length * 16, height: HEIGHT, angle: Math.atan(2 * bend * x) }];
    }),
  );
}

const HEADER = [
  ['Serving size: 25g'],
  [null, 'per serving', null, 'per 100g'],
];
const CHEESE = [
  ...HEADER,
  ['Energy', '357kJ', '4%', '1428kJ'],
  ['Protein', '6.48g', '13%', '25.9g'],
  ['Fat, total', '6.38g', '9%', '25.5g'],
  ['- saturated', '4.25g', '18%', '17g'],
  ['Carbohydrate', '0.55g', '<1%', '2.2g'],
  ['- sugars', '0.15g', '<1%', '0.60g'],
  ['Sodium', '144mg', '6%', '574mg'],
];
const CHEESE_DRAFT = {
  serving: '25',
  unit: 'g',
  basis: '100',
  energy: '1428',
  energyUnit: 'kJ',
  nutrients: { protein: '25.9', fat: '25.5', sat_fat: '17', carbs: '2.2', sugars: '0.6', sodium: '574' },
};

/** The cheese panel with some rows changed. */
const withRows = (changes: Record<string, Cell[]>) => CHEESE.map((row) => (row[0] && changes[row[0]] ? [row[0], ...changes[row[0]]] : row));

test('takes the per 100 g column and leaves out the daily intake', () => {
  expect(readPanel(photo(CHEESE))).toEqual({ draft: CHEESE_DRAFT, checks: {}, mixedUp: false });
});

test('follows rows that bend around a jar', () => {
  expect(readPanel(photo(CHEESE, 0.00012))?.draft).toEqual(CHEESE_DRAFT);
});

test('reads a panel with the per 100 g column first', () => {
  const swapped = CHEESE.map(([name, serve, , per100]) => [name, per100, null, serve]);
  expect(readPanel(photo(swapped))?.draft).toEqual(CHEESE_DRAFT);
});

test('uses the serving size to undo a "g" read as "9" and a lost decimal point', () => {
  const reading = readPanel(photo(withRows({ Protein: ['6.489', null, '25.99'], '- saturated': ['4.25g', null, '179'], Carbohydrate: ['0.55g', null, '22 g'] })));
  expect(reading).toEqual({ draft: CHEESE_DRAFT, checks: {}, mixedUp: false });
});

test('marks a value when the two columns do not agree', () => {
  const reading = readPanel(photo(withRows({ Sodium: ['144mg', null, '874mg'] })));
  expect(reading?.draft.nutrients.sodium).toBe('874');
  expect(reading?.checks).toEqual({ sodium: expect.stringContaining('do not agree') });
});

test('says when values have slipped to another row', () => {
  const reading = readPanel(photo(withRows({ Protein: ['6.48g', null, '1g'], 'Fat, total': ['6.38g', null, '99g'], Sodium: ['144mg', null, '874mg'] })));
  expect(reading?.mixedUp).toBe(true);
});

test('says when the label only gives an upper limit', () => {
  const reading = readPanel(photo(withRows({ '- sugars': ['<0.1g', null, 'LESS THAN 1g'] })));
  expect(reading?.draft.nutrients.sugars).toBe('1');
  expect(reading?.checks).toEqual({ sugars: 'The label says less than 1.' });
});

test('leaves a value it cannot find blank, never 0', () => {
  const reading = readPanel(photo(withRows({ Protein: [null, null, null], Energy: [null, null, null] })));
  expect(reading?.draft.energy).toBe('');
  expect(reading?.draft.nutrients).not.toHaveProperty('protein');
});

test('works the serving size out from the columns, and says so', () => {
  const reading = readPanel(photo(CHEESE.slice(1)));
  expect(reading?.draft).toEqual(CHEESE_DRAFT);
  expect(reading?.checks).toEqual({ serving: expect.stringContaining('Worked out') });
});

test('does not take kilocalories for another nutrient or for kilojoules', () => {
  const rows = CHEESE.flatMap((row) => (row[0] === 'Energy' ? [row, [null, '(85 Cal)', null, '(341 Cal)']] : [row]));
  expect(readPanel(photo(rows))?.draft).toEqual(CHEESE_DRAFT);
});

test('uses the serving column when it is the only one', () => {
  const reading = readPanel(photo(CHEESE.map(([name, serve]) => [name, serve])));
  expect(reading?.draft).toMatchObject({ basis: 'serve', serving: '25', energy: '357', nutrients: { protein: '6.48', sodium: '144' } });
});

test('reads vitamins, minerals and drinks in their own units', () => {
  const reading = readPanel(
    photo([
      ['Serving size: 250mL'],
      [null, 'per serve', null, 'per 100mL'],
      ['Energy', '834kJ', null, '334kJ'],
      ['Protein', '17.5g', null, '7.0g'],
      ['Sodium', '0.225g', null, '0.09g'],
      ['Calcium', '300mg (38%)', null, '120mg'],
      ['Vitamin B12', '0.4µg (20%)', null, '0.16µg'],
    ]),
  );
  expect(reading?.draft).toMatchObject({ unit: 'mL', serving: '250', nutrients: { sodium: '90', calcium: '120', vit_b12: '0.16' } });
});

test('an ingredients list is not a panel', () => {
  expect(readPanel(photo([['INGREDIENTS: Sugar, palm oil (20%),'], ['hazelnuts 13%, skim milk'], ['powder 8.7%, contains milk']]))).toBeNull();
  expect(readPanel([])).toBeNull();
});

test.each([
  ['Per 30g serve', 'serve'],
  ['Per slice', 'serve'],
  ['Per 100g', '100'],
])('a lone column headed "%s" is taken as that', (heading, basis) => {
  const rows = [['Serving size: 30g'], [null, heading], ['Energy', '450kJ'], ['Protein', '3.0g'], ['Fat, total', '1.2g'], ['Sodium', '90mg']];
  expect(readPanel(photo(rows))).toMatchObject({ draft: { basis, serving: '30', energy: '450' }, checks: {} });
});

test('asks which column it is when nothing says', () => {
  const reading = readPanel(photo([['Energy', '450kJ'], ['Protein', '3.0g'], ['Fat, total', '1.2g']]));
  expect(reading?.checks.energy).toContain('per serve or per 100');
});

test('skips a "with milk" column', () => {
  const rows = [
    ['Serving size: 30g'],
    [null, 'Per 30g serve', 'With milk', 'Per 100g'],
    ['Energy', '450kJ', '690kJ', '1500kJ'],
    ['Protein', '3.0g', '7.5g', '10.0g'],
    ['Fat, total', '1.2g', '1.4g', '4.0g'],
    ['Sodium', '90mg', '140mg', '300mg'],
  ];
  expect(readPanel(photo(rows))).toMatchObject({ draft: { basis: '100', energy: '1500', nutrients: { protein: '10', fat: '4', sodium: '300' } }, checks: {} });
});

test('a lost "m" does not turn milligrams into grams', () => {
  expect(readPanel(photo(withRows({ Sodium: ['5mg', null, '20g'] })))?.draft.nutrients.sodium).toBe('20');
  expect(readPanel(photo(withRows({ Sodium: ['144g', null, '574g'] })))?.draft.nutrients.sodium).toBe('574');
});

test('a serving in pieces is not a weight', () => {
  const rows = [['Serving size: 2 biscuits'], [null, 'per serving'], ['Energy', '450kJ'], ['Protein', '3.0g'], ['Fat, total', '1.2g']];
  expect(readPanel(photo(rows))?.draft.serving).toBe('');
});

test('reads a thousands separator, whatever it is', () => {
  for (const energy of ['1428kJ', '1,428kJ', '1 428kJ', '1, 428 kJ']) {
    expect(readPanel(photo(withRows({ Energy: ['357kJ', null, energy] })))?.draft.energy).toBe('1428');
  }
});

test('marks a number with no unit and no second column', () => {
  const reading = readPanel(photo([[null, 'per 100g'], ['Energy', '1428kJ'], ['Protein', '248'], ['Fat, total', '98'], ['Sodium', '574mg'], ['Carbohydrate', '2.2g']]));
  expect(reading?.checks.fat).toContain('Hard to read');
});

test('keeps a real 9 when the panel gives no units', () => {
  const rows = [
    ['Serving size: 50g'],
    [null, 'per serve', null, 'per 100g'],
    ['Energy (kJ)', '900', null, '1799'],
    ['Protein', '1.0', null, '1.9'],
    ['Fat, total', '9.9', null, '19.9'],
    ['Sodium', '100', null, '199'],
  ];
  expect(readPanel(photo(rows))).toMatchObject({ draft: { energy: '1799', nutrients: { protein: '1.9', fat: '19.9', sodium: '199' } }, checks: {} });
});

test('marks a small amount in grams that may be milligrams', () => {
  const reading = readPanel(photo([...withRows({ Sodium: ['5g', null, '20g'] }), ['Iron', '0.6g', null, '2.4g']]));
  expect(reading?.draft.nutrients.iron).toBe('2.4');
  expect(reading?.checks).toEqual({ sodium: expect.stringContaining('Hard to read'), iron: expect.stringContaining('Hard to read') });
});

test('energy that lost its unit keeps a final 9', () => {
  const reading = readPanel(photo([[null, 'per 100g'], ['Energy', '1799'], ['Protein', '2.4g'], ['Fat, total', '9.8g'], ['Sodium', '574mg']]));
  expect(reading).toMatchObject({ draft: { energy: '1799' }, checks: { energy: expect.stringContaining('Hard to read') } });
});

test('asking which column it is does not hide that the label gives an upper limit', () => {
  const reading = readPanel(photo([['Energy', '<40kJ'], ['Protein', '3.0g'], ['Fat, total', '1.2g']]));
  expect(reading?.checks.energy).toContain('less than 40');
  expect(reading?.checks.energy).toContain('per serve or per 100');
});
