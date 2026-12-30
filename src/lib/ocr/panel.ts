import type { DraftErrors, DraftField, LabelDraft, LabelKey, PanelBasis } from '../custom-foods';
import { NUTRIENT_BY_KEY } from '../nutrients';
import type { TextBox } from './text-boxes';

export interface TextLine extends TextBox {
  text: string;
  /** How sure the model is, from 0 to 1. */
  score: number;
}

export interface PanelReading {
  /** Everything the panel gave. A value that could not be read is absent. */
  draft: Omit<LabelDraft, 'name'>;
  /** Why a value that was filled in needs a second look. */
  checks: DraftErrors;
  /** So many rows disagree that values have probably moved to the row above or below, even those without a check. */
  mixedUp: boolean;
}

type RowKey = 'energy' | LabelKey;

const ROW_NAMES: Partial<Record<RowKey, string[]>> = {
  energy: ['ENERGY'],
  protein: ['PROTEIN', 'PROTEINTOTAL', 'TOTALPROTEIN'],
  fat: ['FAT', 'FATTOTAL', 'TOTALFAT'],
  sat_fat: ['SATURATED', 'SATURATEDFAT', 'FATSATURATED', 'SATURATES', 'OFWHICHSATURATES'],
  trans_fat: ['TRANS', 'TRANSFAT'],
  carbs: ['CARBOHYDRATE', 'CARBOHYDRATES', 'CARBOHYDRATETOTAL', 'TOTALCARBOHYDRATE', 'CARBS'],
  sugars: ['SUGARS', 'SUGAR', 'SUGARSTOTAL', 'TOTALSUGARS', 'OFWHICHSUGARS'],
  added_sugars: ['ADDEDSUGARS', 'ADDEDSUGAR', 'SUGARSADDED'],
  fibre: ['FIBRE', 'FIBER', 'DIETARYFIBRE', 'DIETARYFIBER', 'DIETARYFIBRETOTAL', 'TOTALDIETARYFIBRE'],
  sodium: ['SODIUM'],
  cholesterol: ['CHOLESTEROL'],
  calcium: ['CALCIUM'],
  iron: ['IRON'],
  magnesium: ['MAGNESIUM'],
  phosphorus: ['PHOSPHORUS'],
  potassium: ['POTASSIUM'],
  zinc: ['ZINC'],
  iodine: ['IODINE'],
  selenium: ['SELENIUM'],
  vit_a: ['VITAMINA'],
  thiamin: ['THIAMIN', 'THIAMINE', 'VITAMINB1'],
  riboflavin: ['RIBOFLAVIN', 'VITAMINB2'],
  niacin: ['NIACIN', 'VITAMINB3'],
  vit_b6: ['VITAMINB6'],
  folate: ['FOLATE', 'VITAMINB9'],
  vit_b12: ['VITAMINB12'],
  vit_c: ['VITAMINC'],
  vit_d: ['VITAMIND'],
  vit_e: ['VITAMINE'],
  caffeine: ['CAFFEINE'],
};
const KEY_BY_NAME = new Map((Object.entries(ROW_NAMES) as [RowKey, string[]][]).flatMap(([key, names]) => names.map((n) => [n, key] as const)));

const MIN_ROWS = 3;
/** This many rows have to agree before a serving size that was not read is worked out from the columns. */
const MIN_VOTES = 3;
const MIXED_UP_ROWS = 3;
const UNSURE_SCORE = 0.75;

const HARD_TO_READ = 'Hard to read in the photo.';
const COLUMNS_DISAGREE = 'The two columns in the photo do not agree.';
const WORKED_OUT = 'Worked out from the two columns.';
const WHICH_COLUMN = 'Check whether the label gives this per serve or per 100.';

interface Amount {
  /** The number as read, then what it could be if a letter was taken for a digit or a point was lost. Likeliest first. */
  options: number[];
  read: number;
  below: boolean;
  unsure: boolean;
  unit: string | null;
  x: number;
}

interface Row {
  key: RowKey;
  amounts: Amount[];
}

const AMOUNT = /(<|less than)?\s*(?<![a-z\d.])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)\s*(kcal|cal|k[ji1]?|mg|mcg|[µμup]g|g|q|ml|%)?/gi;
const isKcal = (a: Amount) => a.unit === 'kcal' || a.unit === 'cal';

const IN_MG = { g: 1000, mg: 1, ug: 0.001 };
const isMass = (unit: string | null): unit is keyof typeof IN_MG => unit !== null && unit in IN_MG;

const FIRST_AMOUNT = /(<|less than)?\s*(?<![a-z\d.])\d/i;

/** Undoes the misreadings that no real label could contain. */
const tidy = (text: string) =>
  text
    .replace(/(?<![a-z\d.])o(?=\s*(?:m?g|\.\d))/gi, '0')
    .replace(/(\d)\s*\.\s*(?=\d)/g, '$1.')
    .replace(/(?<![\d.,])0(?=\d)/g, '0.')
    .replace(/(\d) 9$/, '$1 g')
    .replace(/(?<![\d.])(\d{1,2}),?\s(?=\d{3}\s*kj)/gi, '$1');

function keyOf(text: string): RowKey | null {
  const name = tidy(text).split(FIRST_AMOUNT)[0].replace(/\([^)]*\)?/g, '').replace(/[^a-z\d]/gi, '').toUpperCase();
  const exact = KEY_BY_NAME.get(name);
  if (exact) return exact;
  if (name.length < 6 || name.startsWith('VITAMIN')) return null;
  for (const [known, key] of KEY_BY_NAME) if (known.length >= 6 && oneEditApart(name, known)) return key;
  return null;
}

function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [longer, shorter] = a.length >= b.length ? [a, b] : [b, a];
  return longer.slice(i + 1) === shorter.slice(a.length === b.length ? i + 1 : i);
}

function amountsIn(line: TextLine): Amount[] {
  const text = tidy(line.text);
  return [...text.matchAll(AMOUNT)].map((m) => {
    const digits = m[2].replaceAll(',', '');
    const unit = m[3]?.toLowerCase().replace(/^k[ji1]?$/, 'kj').replace('q', 'g').replace(/^(mcg|[µμp]g)$/, 'ug') ?? null;
    // "2.7 g" is often read as "2.79", and "916 kJ" as "9161".
    const cut = unit === null && digits.length > 1 ? digits.slice(0, -1).replace(/\.$/, '') : null;
    const point = (s: string) => (s.length > 1 && !s.includes('.') ? [Number(`${s.slice(0, -1)}.${s.slice(-1)}`)] : []);
    const asCut = cut === null ? [] : [Number(cut), ...point(cut)];
    const options = digits.endsWith('9') ? [...asCut, Number(digits)] : [Number(digits), ...asCut];
    return {
      options: [...options, ...point(digits)],
      read: Number(digits),
      below: !!m[1],
      unsure: line.score < UNSURE_SCORE,
      unit,
      x: line.x + line.width * ((m.index + m[0].length / 2) / text.length - 0.5),
    };
  });
}

/** How far `to` sits above or below the line of text that `from` starts, in line heights. */
function drift(from: TextLine, to: TextLine): number {
  const drop = to.y - from.y - (to.x - from.x) * Math.tan((from.angle + to.angle) / 2);
  return Math.abs(drop) / Math.min(from.height, to.height);
}

/** In line heights from the row names to the last column. Any more could slip a whole row. */
const SLIPS = [0, -0.25, 0.25, -0.5, 0.5];

/** On a curved or slanted packet the rows do not quite follow the angle of their own words. Finds the tilt that lines them up. */
function straighten(lines: TextLine[]): TextLine[] {
  const names = lines.filter((l) => keyOf(l.text));
  const values = lines.filter((l) => /^\W*[\do]/i.test(l.text));
  if (!names.length || !values.length) return lines;
  const step = median(names.map((l) => l.height)) / Math.max(1, ...values.map((v) => v.x - names[0].x));
  const misfit = (tilt: number) => {
    const tilted = values.map((v) => ({ ...v, angle: v.angle + 2 * tilt }));
    return names.reduce((sum, name) => sum + Math.min(1, ...tilted.filter((v) => v.x > name.x).map((v) => drift(name, v))), 0);
  };
  const best = SLIPS.map((slip) => ({ tilt: slip * step, misfit: misfit(slip * step) })).reduce((a, b) => (b.misfit < a.misfit ? b : a));
  return lines.map((l) => ({ ...l, angle: l.angle + best.tilt }));
}

/** The line and everything to its right, step by step, so a row that bends around a jar is still followed. */
function followRow(start: TextLine, lines: TextLine[]): TextLine[] {
  const row = [start];
  for (;;) {
    const from = row[row.length - 1];
    const column = lines.filter((l) => l !== from && Math.abs(l.x - from.x) < Math.max(l.width, from.width) / 2);
    const ahead = lines.filter((to) => to.x - to.width / 2 > from.x && drift(from, to) < 0.9 && !column.some((other) => drift(other, to) < drift(from, to)));
    const first = ahead.sort((a, b) => a.x - b.x)[0];
    const next = ahead.filter((l) => l.x - l.width / 2 < first.x).sort((a, b) => drift(from, a) - drift(from, b))[0];
    if (!next || keyOf(next.text)) return row;
    row.push(next);
  }
}

/** Panels that give both units stack them, with the word Energy beside either line or between the two. */
const kilojoules = (label: TextLine, lines: TextLine[]): Amount[] =>
  lines
    .filter((l) => l === label || (l.x > label.x && drift(label, l) < 2))
    .flatMap(amountsIn)
    .filter((a) => a.unit === 'kj')
    .sort((a, b) => a.x - b.x);

function readRows(lines: TextLine[]): Row[] {
  const rows = new Map<RowKey, Amount[]>();
  for (const line of lines) {
    const key = keyOf(line.text);
    if (!key) continue;
    const labelUnit = /\((kj|mg|g|[µμup]g|mcg)\)/i.exec(line.text)?.[1].toLowerCase().replace(/^(mcg|[µμp]g)$/, 'ug') ?? null;
    const amounts = followRow(line, lines)
      .flatMap(amountsIn)
      .filter((a) => (key === 'energy' ? a.unit === null || a.unit === 'kj' || isKcal(a) : isMass(a.unit) || a.unit === null))
      // A unit in the row's name means the numbers have none, so their last digit is not a misread letter.
      .map((a) => (a.unit === null && labelUnit ? { ...a, unit: labelUnit, options: [a.read] } : a))
      // Only a "g" is read as a 9, and energy has none.
      .map((a) => (key === 'energy' ? { ...a, options: [a.read, ...a.options.filter((o) => o !== a.read)] } : a))
      .sort((a, b) => a.x - b.x);
    const kj = key === 'energy' ? kilojoules(line, lines) : [];
    const best = kj.length ? kj : amounts;
    if (best.length > (rows.get(key)?.length ?? 0)) rows.set(key, best);
  }
  const all = [...rows.values()].flat();
  const unitsShown = all.filter((a) => a.unit !== null).length > all.length / 2;
  // Where the panel gives no units, there is no letter that could have been read as a digit.
  return [...rows].map(([key, amounts]) => ({ key, amounts: unitsShown ? amounts : amounts.map((a) => ({ ...a, options: [a.read] })) }));
}

const decimals = (n: number) => String(n).split('.')[1]?.length ?? 0;

/** Whether the two amounts are the same food, allowing for how both are rounded on the label. */
function agree(serve: number, per100: number, serving: number): boolean {
  const scale = 100 / serving;
  const rounding = 0.5 * (10 ** -decimals(serve) * scale + 10 ** -decimals(per100));
  return Math.abs(serve * scale - per100) <= rounding * 1.01 + 0.03 * per100;
}

interface Serving {
  amount: number;
  unit: 'g' | 'mL';
  /** False when the unit was not read, so the number could be something else. */
  sure: boolean;
}

function readServing(lines: TextLine[]): Serving | null {
  const serving = (m: RegExpExecArray | null, sure = true): Serving | null =>
    m && Number(m[1]) > 0 ? { amount: Number(m[1]), unit: /ml/i.test(m[2]) ? 'mL' : 'g', sure } : null;
  for (const line of lines) {
    const from = tidy(line.text).search(/serv\w*\s*[-.:]?\s*size/i);
    if (from < 0) continue;
    const text = [tidy(line.text).slice(from), ...followRow(line, lines).slice(1).map((l) => tidy(l.text)).filter((t) => !/per|qty|quan/i.test(t))].join(' ');
    const found = serving(/(\d+(?:\.\d+)?)\s*(g|q|ml)(?![a-z])/i.exec(text)) ?? serving(/size\D{0,4}(\d+)(9)$/i.exec(text), false) ?? serving(/size\D{0,4}(\d+(?:\.\d+)?)()$/i.exec(text), false);
    if (found) return found;
  }
  for (const line of lines) {
    const found = serving(/(?:serv|slice|biscuit|piece|per)[^\d]*(\d+(?:\.\d+)?)\s*(g|ml)(?![a-z])/i.exec(tidy(line.text)));
    if (found && found.amount !== 100) return found;
  }
  return null;
}

interface Pair {
  left: Amount;
  right: Amount;
}

interface Layout {
  serving: number | null;
  servingCheck?: string;
  serveFirst: boolean;
}

/** Picks the serving size and column order that make the most rows agree. What the label says comes first. */
function findLayout(pairs: Pair[], stated: Serving | null, headerServeFirst: boolean): Layout {
  const votes = (serving: number, serveFirst: boolean) =>
    pairs.filter(({ left, right }) => {
      const [serve, per100] = serveFirst ? [left, right] : [right, left];
      return serve.options[0] > 0 && agree(serve.options[0], per100.options[0], serving);
    }).length;
  const isRound = (n: number) => Number(n % 5 === 0);
  const best = (sizes: number[], serveFirst: boolean) =>
    sizes.map((serving) => ({ serving, serveFirst, votes: votes(serving, serveFirst) })).sort((a, b) => b.votes - a.votes || isRound(b.serving) - isRound(a.serving))[0];
  const orders = [headerServeFirst, !headerServeFirst];
  if (stated !== null) {
    const [asHeader, reversed] = orders.map((o) => best([stated.amount], o));
    const { serveFirst, votes } = reversed.votes > asHeader.votes ? reversed : asHeader;
    const servingCheck = stated.sure || votes >= MIN_VOTES ? undefined : HARD_TO_READ;
    if (votes >= MIN_VOTES || votes >= pairs.length / 2) return { serving: stated.amount, servingCheck, serveFirst };
  }
  for (const serveFirst of orders) {
    const sizes = pairs.map(({ left, right }) => (serveFirst ? left.options[0] / right.options[0] : right.options[0] / left.options[0]) * 100);
    const found = best(sizes.flatMap((n) => [Math.round(n), Math.round(n / 5) * 5]).filter((n) => n > 0 && n <= 1000 && n !== 100), serveFirst);
    if (found && found.votes >= MIN_VOTES) return { serving: found.serving, servingCheck: WORKED_OUT, serveFirst };
  }
  return { serving: stated?.amount ?? null, servingCheck: stated && !stated.sure ? HARD_TO_READ : undefined, serveFirst: headerServeFirst };
}

/** Where the words over each column are, or null when they were not read. */
function findHeader(lines: TextLine[]): { serve: number | null; per100: number | null } {
  const find = (pattern: RegExp) => {
    for (const l of lines) {
      const text = tidy(l.text);
      const at = text.search(pattern);
      if (at >= 0 && !/size|pack/i.test(text)) return l.x + l.width * (at / text.length - 0.5);
    }
    return null;
  };
  return {
    per100: find(/(?<!\d)100\s*(?:g|ml)/i),
    serve: find(/(?:per\s*(?:\d+\s*(?:g|ml)\s*)?|er\s*|^)(?:serv|slice|biscuit|piece|bar\b)/i),
  };
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

interface Reading {
  value: number;
  check?: string;
}

const readAlone = (amount: Amount): Reading => ({
  value: amount.options[0],
  check: amount.below ? `The label says less than ${amount.options[0]}.` : amount.unsure || amount.unit === null ? HARD_TO_READ : undefined,
});

/** Reads one amount with the other column as a witness. */
function readWith(amount: Amount, witness: Amount, matches: (value: number, other: number) => boolean): Reading {
  if (amount.below || witness.below) return readAlone(amount);
  const fits = amount.options.filter((value) => witness.options.some((other) => matches(value, other)));
  if (!fits.length) return { value: amount.options[0], check: COLUMNS_DISAGREE };
  const [value] = fits;
  const couldBeAsRead = fits.includes(amount.read) && Math.abs(amount.read - value) > 0.05 * value;
  return { value, check: couldBeAsRead ? HARD_TO_READ : undefined };
}

function columnAt(x: number, { serve, per100 }: ReturnType<typeof findHeader>): PanelBasis {
  if (per100 === null) return serve === null ? '100' : 'serve';
  return serve !== null && Math.abs(serve - x) < Math.abs(per100 - x) ? 'serve' : '100';
}

const nearest = (amounts: Amount[], x: number) => [...amounts].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];

function inColumns(amounts: Amount[], centre: { left: number; right: number } | null): Partial<Pair> {
  if (!amounts.length || !centre) return { left: amounts[0] };
  const gap = centre.right - centre.left;
  if (amounts.length === 2 && amounts[1].x - amounts[0].x > gap / 2) return { left: amounts[0], right: amounts[1] };
  const isLeft = (a: Amount) => Math.abs(a.x - centre.left) <= Math.abs(a.x - centre.right);
  return { left: nearest(amounts.filter(isLeft), centre.left), right: nearest(amounts.filter((a) => !isLeft(a)), centre.right) };
}

/** The most sodium a food can hold, in grams per 100 g. Salt is 39% sodium. */
const MOST_SODIUM = 40;

function convert(key: RowKey, { value, check }: Reading, { unit }: Amount, witness: Amount | undefined): Reading {
  const wanted = key === 'energy' ? null : NUTRIENT_BY_KEY[key].unit;
  if (!isMass(unit) || !isMass(wanted)) return { value, check };
  const converted = Number(((value * IN_MG[unit]) / IN_MG[wanted]).toPrecision(6));
  if (unit !== 'g' || wanted === 'g') return { value: converted, check };
  // The first letter of "mg" and "µg" is easily missed. Of these nutrients, only sodium is ever given in grams.
  const lostLetter = witness?.unit === wanted || value > MOST_SODIUM;
  if (lostLetter) return { value, check };
  return { value: key === 'sodium' ? converted : value, check: check ?? HARD_TO_READ };
}

export function readPanel(found: TextLine[]): PanelReading | null {
  const lines = straighten(found);
  const named = readRows(lines);
  if (named.length < MIN_ROWS) return null;

  const energyAmounts = named.find((r) => r.key === 'energy')?.amounts ?? [];
  const energyUnit = energyAmounts.length && energyAmounts.every(isKcal) ? 'kcal' : 'kJ';
  const rows = named.map(({ key, amounts }) => ({
    key,
    amounts: key === 'energy' && energyUnit === 'kJ' ? amounts.filter((a) => !isKcal(a)) : amounts,
  }));

  const header = findHeader(lines);
  // Some panels have a third column, such as "with milk", between the two.
  const twos = [2, 3].map((n) => rows.filter((r) => r.amounts.length === n).map(({ amounts }) => ({ left: amounts[0], right: amounts[n - 1] }))).find((r) => r.length) ?? [];
  const centre = twos.length ? { left: median(twos.map((p) => p.left.x)), right: median(twos.map((p) => p.right.x)) } : null;
  const split = rows.map(({ key, amounts }) => ({ key, ...inColumns(amounts, centre) }));
  const pairs = split.flatMap(({ left, right }) => (left && right ? [{ left, right }] : []));
  const stated = readServing(lines);
  const { serving, servingCheck, serveFirst } = findLayout(pairs, stated, header.serve === null || header.per100 === null || header.serve <= header.per100);
  const columns = split.map(({ key, left, right }) => ({ key, serve: serveFirst ? left : right, per100: serveFirst ? right : left }));
  const count = (side: 'serve' | 'per100') => columns.filter((c) => c[side]).length;
  const alone = centre === null ? median(rows.flatMap(({ amounts }) => amounts.slice(0, 1).map((a) => a.x))) : null;
  const basis = alone === null ? (count('per100') >= count('serve') ? '100' : 'serve') : columnAt(alone, header);

  const draft: PanelReading['draft'] = { serving: serving === null ? '' : String(serving), unit: stated?.unit ?? 'g', basis, energy: '', energyUnit, nutrients: {} };
  const checks: DraftErrors = {};
  if (servingCheck) checks.serving = servingCheck;
  for (const { key, serve, per100 } of columns) {
    const amount = centre === null ? (serve ?? per100) : basis === '100' ? per100 : serve;
    const witness = basis === '100' ? serve : per100;
    if (!amount) continue;
    const matches = (value: number, other: number) => (basis === '100' ? agree(other, value, serving!) : agree(value, other, serving!));
    const reading = witness && witness !== amount && serving !== null ? readWith(amount, witness, matches) : readAlone(amount);
    const { value, check } = convert(key, reading, amount, witness);
    if (basis === '100' && key !== 'energy' && NUTRIENT_BY_KEY[key].unit === 'g' && value > 100) continue;
    if (key === 'energy') draft.energy = String(value);
    else draft.nutrients[key] = String(value);
    const field: DraftField = key;
    if (check) checks[field] = check;
  }
  if (centre === null && header.serve === null && header.per100 === null && draft.energy) checks.energy = checks.energy ? `${checks.energy} ${WHICH_COLUMN}` : WHICH_COLUMN;
  return { draft, checks, mixedUp: Object.values(checks).filter((c) => c === COLUMNS_DISAGREE).length >= MIXED_UP_ROWS };
}
