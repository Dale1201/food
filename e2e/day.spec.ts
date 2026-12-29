import { expect, test } from '@playwright/test';

const kcalOf = async (page: import('@playwright/test').Page, name: string) =>
  Number((await page.getByTestId('day-item').filter({ hasText: name }).getByTestId('item-kcal').innerText()).replace(/[^\d.]/g, ''));

test('search groups egg results into families with preparation chips', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('egg');
  const ingredients = page.getByTestId('section-ingredients');
  await expect(ingredients.getByText('Egg, chicken', { exact: true })).toBeVisible();
  await expect(ingredients.getByRole('link', { name: 'Egg, chicken, whole, poached', exact: true })).toHaveText('poached');
  await expect(page.getByTestId('section-dishes')).toBeVisible();
});

test('quick add from search, edit quantity, totals update', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('egg');
  await page.getByRole('button', { name: 'Add Egg, chicken, whole, poached to My day' }).click();
  await expect(page.getByRole('status')).toContainText('Added Egg, chicken, whole, poached');
  await page.goto('/day');
  await expect(page.getByTestId('day-item').filter({ hasText: 'poached' }).getByTestId('item-kcal')).toContainText('kcal');
  const one = await kcalOf(page, 'poached');
  const qty = page.getByLabel('Quantity of Egg, chicken, whole, poached');
  await qty.fill('2');
  await qty.blur();
  await expect.poll(() => kcalOf(page, 'poached')).toBeCloseTo(one * 2, 0);
  await qty.fill('abc');
  await qty.blur();
  await expect(qty).toHaveValue('2');
  await expect(page.getByTestId('day-totals')).toBeVisible();
});

test('add from food page with chosen meal and serving', async ({ page }) => {
  await page.goto('/food?id=kfc-au-wicked-wings');
  await page.getByLabel('Serving').selectOption({ label: '3 wings (114 g)' });
  await page.getByLabel('Meal').selectOption('dinner');
  await page.getByRole('button', { name: 'Add to My day' }).click();
  await expect(page.getByRole('status')).toContainText('to Dinner');
  await page.goto('/day');
  await expect(page.getByTestId('meal-dinner').getByLabel('Portion of Wicked Wings')).toHaveValue('3 wings|114');
  await expect(page.getByTestId('meal-dinner').getByTestId('meal-totals')).toContainText('393 kcal');
});

test('save a meal, clear the day, add the saved meal back', async ({ page }) => {
  await page.goto('/day');
  await page.getByLabel('Add food to Breakfast').fill('wicked wings');
  await page.getByRole('button', { name: /Wicked Wings/ }).first().click();
  await expect(page.getByTestId('meal-breakfast').getByTestId('day-item')).toHaveCount(1);
  await page.getByTestId('meal-breakfast').getByRole('button', { name: 'Save meal' }).click();
  await page.getByLabel('Saved meal name').fill('Wing breakfast');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Clear day' }).click();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByTestId('day-item')).toHaveCount(0);
  await page.getByLabel('Add saved meal to Lunch').selectOption({ label: 'Wing breakfast' });
  await expect(page.getByTestId('meal-lunch').getByTestId('day-item')).toHaveCount(1);
});

test('a stored item whose food is gone does not break the day', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem(
      'food:day',
      JSON.stringify({
        breakfast: [{ uid: 'x', foodId: 'gone-food', name: 'Old food', qty: 1, portion: { label: '100 g', grams: 100 } }],
        lunch: [{ uid: 'y', foodId: 'kfc-au-wicked-wings', name: 'Wicked Wings', qty: 1, portion: { label: '1 wing', grams: 38 } }],
        dinner: 'junk',
      }),
    ),
  );
  await page.goto('/day');
  await expect(page.getByText('food not found in the current data')).toBeVisible();
  await expect(page.getByTestId('day-totals')).toContainText('131');
  await page.getByRole('button', { name: 'Remove Old food' }).click();
  await expect(page.getByText('Old food')).toHaveCount(0);
});

const seed = (page: import('@playwright/test').Page, day: object) =>
  page.evaluate((d) => localStorage.setItem('food:day', JSON.stringify(d)), day);
const item = (uid: string, foodId: string, name: string, qty = 1, portion = { label: '100 g', grams: 100 }) => ({ uid, foodId, name, qty, portion });

test('meal header marks partial totals and unknown macros', async ({ page }) => {
  await page.goto('/');
  await seed(page, { lunch: [item('a', 'kfc-au-wicked-wings', 'Wicked Wings'), item('b', 'fsanz-F001973', 'Butter, plain, salted', 10, { label: 'g', grams: 1 })] });
  await page.goto('/day');
  await expect(page.getByTestId('meal-lunch').getByTestId('meal-totals')).toContainText('kcal');
  await expect(page.getByTestId('meal-lunch').getByTestId('meal-totals')).not.toContainText('NaN');
});

test('failed detail load shows retry and recovers', async ({ page }) => {
  await page.goto('/');
  await seed(page, { breakfast: [item('a', 'kfc-au-wicked-wings', 'Wicked Wings', 1, { label: '1 wing', grams: 38 })] });
  let fail = true;
  await page.route('**/food.db', (route) => (fail ? route.abort() : route.continue()));
  await page.goto('/day');
  await expect(page.getByText("Couldn't load food details")).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByTestId('day-totals')).toContainText('131');
});

test('clear-day confirmation does not come back by itself', async ({ page }) => {
  await page.goto('/');
  await seed(page, { breakfast: [item('a', 'kfc-au-wicked-wings', 'Wicked Wings')] });
  await page.goto('/day');
  await page.getByRole('button', { name: 'Clear day' }).click();
  await page.getByRole('button', { name: 'Remove Wicked Wings' }).click();
  await page.getByLabel('Add food to Lunch').fill('wicked wings');
  await page.getByRole('button', { name: /Wicked Wings/ }).first().click();
  await expect(page.getByRole('button', { name: 'Clear day' })).toBeVisible();
  await expect(page.getByText('Clear all meals?')).toHaveCount(0);
});

test('switching a large amount to grams is capped, not ignored', async ({ page }) => {
  await page.goto('/');
  await seed(page, { snacks: [item('a', 'fsanz-F001973', 'Butter, plain, salted', 200)] });
  await page.goto('/day');
  await page.getByLabel('Portion of Butter, plain, salted').selectOption('g|1');
  await expect(page.getByLabel('Quantity of Butter, plain, salted')).toHaveValue('10000');
});

test('meal search dropdown closes when clicking elsewhere', async ({ page }) => {
  await page.goto('/day');
  await page.getByLabel('Add food to Lunch').fill('egg');
  await expect(page.getByTestId('meal-search-results')).toBeVisible();
  await page.getByRole('heading', { name: 'My day' }).click();
  await expect(page.getByTestId('meal-search-results')).toHaveCount(0);
});

test('day total splits protein into complete, incomplete and unknown', async ({ page }) => {
  await page.goto('/');
  await seed(page, {
    breakfast: [item('a', 'usda-171287', 'Egg', 100), item('b', 'usda-168935', 'Rice', 100)].map((x) => ({ ...x, qty: 1 })),
  });
  await page.goto('/day');
  const split = page.getByTestId('day-totals').getByTestId('protein-split');
  await expect(split).toContainText('Complete');
  await expect(split).toContainText('Incomplete');
});

test('day total sums other nutrients and marks partial and estimated ones', async ({ page }) => {
  await page.goto('/');
  await seed(page, { dinner: [item('a', 'fsanz-F009571', 'Wine, red'), item('b', 'kfc-au-wicked-wings', 'Wicked Wings')] });
  await page.goto('/day');
  const row = (name: string) => page.getByTestId('other-nutrients').getByRole('listitem').filter({ hasText: name });
  await expect(row('Alcohol')).toHaveText('Alcohol≥ 11 g1 item no data');
  await expect(row('Water')).toHaveText('Waterestimated124 g');
});
