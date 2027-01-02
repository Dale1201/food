import { expect, test, type Page } from '@playwright/test';
import { GAP_FOODS } from '../src/lib/gap-foods';
import { plainNames } from '../src/lib/plain-name';
import { BY_HAND } from '../src/lib/plain-names-by-hand';

const item = (foodId: string, grams: number) => ({ uid: foodId, foodId, name: foodId, qty: 1, portion: { label: `${grams} g`, grams } });
const FAST_FOOD = { lunch: [item('mcdonalds-au-big-mac', 201), item('mcdonalds-au-fries-medium', 113)] };
const FULL_DAY = [
  item('fsanz-F005614', 780), // milk
  item('fsanz-F007826', 196), // salmon
  item('fsanz-F005968', 96), // mussels
  item('fsanz-F001900', 330), // broccoli
  item('fsanz-F008749', 170), // spinach
  item('fsanz-F006081', 84), // almonds
  item('fsanz-F005177', 410), // lentils
  item('fsanz-F004816', 156), // kiwifruit
  item('fsanz-F005945', 164), // mushroom
  item('fsanz-F000738', 150), // beef
  item('fsanz-F008210', 28), // linseed
  item('fsanz-F001844', 34), // Weet-Bix
];
const PEANUTS = item('fsanz-F006110', 36);

const openDay = async (page: Page, saved: Record<string, unknown>) => {
  await page.goto('/');
  await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(`food:${k}`, JSON.stringify(v))), saved);
  await page.goto('/day');
};
const namesOf = (page: Page) => page.getByTestId('gap-food').getByRole('link').allInnerTexts();

test('a fast food day lists its gaps and foods that fill them', async ({ page }) => {
  await openDay(page, { day: FAST_FOOD });
  const section = page.getByTestId('fill-gaps');
  await expect(section.getByTestId('gap-list').getByRole('listitem')).toHaveCount(6);
  await expect(section.getByTestId('gap-list')).toContainText('Fibre');
  await expect(section.getByTestId('gap-food')).toHaveCount(5);
  await expect(section.getByTestId('gap-food').first()).toContainText(/\d+ g\).*\d+ kcal/);
  await expect(section.getByTestId('gap-food').first()).toContainText(/\d+% →/);
  await expect(section).toContainText('so the gap may be smaller');
  await expect(section).toContainText('Not counted');
});

test('adding a suggestion replaces its row and leaves the rest where they were', async ({ page }) => {
  await openDay(page, { day: FAST_FOOD });
  await expect(page.getByTestId('gap-food')).toHaveCount(5);
  const before = await namesOf(page);
  await page.getByTestId('gap-food').nth(1).getByRole('button').dblclick();
  await expect(page.getByRole('status')).toContainText(`Added ${before[1]}`);
  await expect(page.getByTestId('day-item')).toHaveCount(3);
  await expect(page.getByTestId('day-item').filter({ hasText: before[1] })).toHaveCount(1);
  const after = await namesOf(page);
  expect(after).toHaveLength(5);
  expect(after).not.toContain(before[1]);
  expect(after.filter((_, i) => i !== 1)).toEqual(before.filter((_, i) => i !== 1));
});

test('two quick taps add one food, though touch clicks may not count taps', async ({ page }) => {
  await openDay(page, { day: FAST_FOOD });
  await page.getByTestId('gap-food').first().getByRole('button').evaluate(async (button) => {
    (button as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 150));
    (button as HTMLElement).click();
  });
  await expect(page.getByTestId('day-item')).toHaveCount(3);
  await page.waitForTimeout(500);
  await expect(page.getByTestId('day-item')).toHaveCount(3);
  await page.getByTestId('gap-food').first().getByRole('button').click();
  await expect(page.getByTestId('day-item')).toHaveCount(4);
});

test('a result that rests on missing data is marked as a minimum, like the amount it starts from', async ({ page }) => {
  const day = { breakfast: [item('fsanz-F006143', 60), item('fsanz-F005634', 250)], lunch: [item('hungry-jacks-au-whopper', 270)], dinner: [item('usda-168462', 80)] };
  await openDay(page, { day });
  const partial = page.getByTestId('gap-food').getByRole('listitem').filter({ hasText: /≥ \d+% →/ });
  await expect(partial.filter({ hasText: /to ≥ \d+%/ }).first()).toBeVisible();
  for (const text of await partial.allTextContents()) expect(text).toMatch(/to (≥ \d+%|100%\+)/);
});

test('a suggestion opens at the serve it shows, listed for that food or not', async ({ page }) => {
  await openDay(page, { day: FAST_FOOD });
  for (const [name, grams] of [['Fried kale', 72], ['Sardines canned', 125]] as const) {
    const row = page.getByTestId('gap-food').filter({ hasText: name });
    await expect(row).toContainText(`(${grams} g)`);
    const kcal = /(\d+) kcal/.exec((await row.textContent())!)![1];
    await row.getByRole('link').click();
    await expect(page.getByLabel('Serving', { exact: true }).locator('option:checked')).toContainText(`(${grams} g)`);
    await expect(page.getByTestId('kcal')).toHaveText(kcal);
    await page.goBack();
  }
});

test('"Show others" swaps the whole list and comes back round', async ({ page }) => {
  await openDay(page, { day: FAST_FOOD });
  await expect(page.getByTestId('gap-food')).toHaveCount(5);
  const first = await namesOf(page);
  const others = page.getByRole('button', { name: 'Show others' });
  await others.click();
  const second = await namesOf(page);
  expect(second.filter((n) => first.includes(n))).toEqual([]);
  for (let i = 0; i < 40 && (await namesOf(page))[0] !== first[0]; i++) await others.click();
  expect(await namesOf(page)).toEqual(first);
});

test('a food passed over with "Show others" and then eaten still counts as its kind', async ({ page }) => {
  const shown = plainNames(GAP_FOODS.map(({ name }) => ({ id: name, name })), BY_HAND);
  const kindOf = (name: string) => GAP_FOODS.find((f) => shown.get(f.name) === name)!.kind;
  await openDay(page, { day: FAST_FOOD });
  await expect(page.getByTestId('gap-food')).toHaveCount(5);
  const passedOver = await page.getByTestId('gap-food').getByRole('link').evaluateAll((links) =>
    links.map((a) => ({ name: a.textContent!, id: new URL((a as HTMLAnchorElement).href).searchParams.get('id')! })),
  );
  await page.getByRole('button', { name: 'Show others' }).click();
  await expect(page.getByTestId('gap-food').getByRole('link', { name: passedOver[0].name })).toHaveCount(0);
  await page.evaluate(
    (day) => {
      localStorage.setItem('food:day', JSON.stringify(day));
      window.dispatchEvent(new Event('food-store'));
    },
    { lunch: [...FAST_FOOD.lunch, ...passedOver.map((f) => item(f.id, 5))] },
  );
  await expect(page.getByTestId('day-item')).toHaveCount(7);
  const kinds = (await namesOf(page)).map(kindOf);
  expect(kinds.length).toBeGreaterThan(0);
  expect(kinds.filter((k) => passedOver.some((f) => kindOf(f.name) === k))).toEqual([]);
});

test('a vegan is offered no animal foods', async ({ page }) => {
  await openDay(page, { day: { breakfast: [item('fsanz-F001463', 66)] }, profile: { age: 35, sex: 'female', lifeStage: 'none', diet: 'vegan' } });
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId('gap-food').first()).toBeVisible();
    for (const name of await namesOf(page)) expect(name).not.toMatch(/\begg\b|(reduced fat|skim|full cream) milk|yoghurt|cheese|fillet|canned in water|sardine|mussel|beef|lamb|pork|chicken|honey/i);
    await page.getByRole('button', { name: 'Show others' }).click();
  }
});

test('past the energy goal, only light serves are offered', async ({ page }) => {
  await openDay(page, { day: FAST_FOOD, goals: { energy_kj: 3000 } });
  await expect(page.getByTestId('fill-gaps')).toContainText('You have reached your energy goal, so each serve here has 60 kcal or less.');
  const text = await page.getByTestId('gap-food').allInnerTexts();
  expect(text.length).toBeGreaterThan(0);
  for (const t of text) expect(Number(/(\d+) kcal/.exec(t)![1])).toBeLessThanOrEqual(60);
});

test('says so when no gaps are left, and when nothing suitable fills the last one', async ({ page }) => {
  await openDay(page, { day: { lunch: FULL_DAY } });
  await expect(page.getByTestId('fill-gaps')).toContainText('No food fills enough of these gaps');
  await openDay(page, { day: { lunch: [...FULL_DAY, PEANUTS] } });
  await expect(page.getByTestId('fill-gaps')).toContainText('No gaps left');
  await expect(page.getByTestId('fill-gaps')).toContainText('no data: Vitamin K');
});

test('hidden on an empty day, and when no food on the day is in the database', async ({ page }) => {
  await page.goto('/day');
  await expect(page.getByTestId('meal-lunch')).toBeVisible();
  await expect(page.getByTestId('fill-gaps')).toHaveCount(0);
  await openDay(page, { day: { lunch: [item('gone-food', 100)] } });
  await expect(page.getByTestId('day-totals')).toBeVisible();
  await expect(page.getByTestId('fill-gaps')).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 780 } });
  test('nothing scrolls sideways, buttons are finger-sized, and the list stays put after adding', async ({ page }) => {
    await openDay(page, { day: FAST_FOOD });
    const add = page.getByTestId('gap-food').nth(2).getByRole('button');
    await add.scrollIntoViewIfNeeded();
    expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const row = page.getByTestId('gap-food').first();
    const before = (await row.boundingBox())!.y;
    await add.click();
    await expect(page.getByTestId('day-item')).toHaveCount(3);
    expect(Math.abs((await row.boundingBox())!.y - before)).toBeLessThan(5);
  });
});
