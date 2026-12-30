import { expect, test, type Page } from '@playwright/test';

const bar = {
  id: 'custom-bar',
  name: 'Apricot muesli bar',
  basis: '100',
  serving: { amount: 40, unit: 'g' },
  energy: { amount: 1700, unit: 'kJ' },
  nutrients: { protein: 7.5, fat: 14, carbs: 60 },
};
const seed = (page: Page, stores: Record<string, unknown>) =>
  page.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(s)) localStorage.setItem(`food:${k}`, JSON.stringify(v));
  }, stores);
const logged = { uid: 'u1', foodId: bar.id, name: bar.name, qty: 1, portion: { label: '1 serve', grams: 40 } };
const amount = (page: Page, name: string) => page.getByTestId('label-panel').getByLabel(name);

test('a search that finds nothing leads to a prefilled form, and the food then works like any other', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('zorblatt crisps');
  await page.getByRole('link', { name: 'Add this food' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('zorblatt crisps');
  await page.getByLabel('Serving size').fill('50');
  await page.getByText('Per serve', { exact: true }).first().click();
  await page.getByText('kcal (Cal)').click();
  await amount(page, 'Energy (kcal)').fill('250');
  await amount(page, 'Protein (g)').fill('3');
  await amount(page, 'Sugars (g)').fill('0');
  await page.getByLabel('Add another nutrient').selectOption({ label: 'Fibre' });
  await expect(amount(page, 'Fibre (g)')).toBeFocused();
  await amount(page, 'Fibre (g)').fill('2');
  await page.getByRole('button', { name: 'Save food' }).click();

  await expect(page.getByRole('heading', { name: 'zorblatt crisps' })).toBeVisible();
  await expect(page.getByText('Your food', { exact: true })).toBeVisible();
  await expect(page.getByTestId('kcal')).toHaveText('250');
  await page.getByLabel('Serving', { exact: true }).selectOption({ label: '100 g' });
  await expect(page.getByTestId('kcal')).toHaveText('500');
  const cell = (name: string) => page.locator('dl > div').filter({ has: page.getByText(name, { exact: true }) }).locator('dd');
  await expect(cell('Protein')).toContainText('6 g');
  await expect(cell('Sugars')).toContainText('0 g');
  await expect(cell('Fibre')).toContainText('4 g');
  await expect(cell('Sodium')).toHaveText('-');
  await page.getByRole('button', { name: '+ Compare' }).click();
  await page.getByRole('button', { name: '☆ Favourite' }).click();

  await page.goBack();
  await expect(page.getByLabel('Search foods')).toHaveValue('zorblatt crisps');
  await expect(page.getByTestId('section-custom').getByText('zorblatt crisps')).toBeVisible();
  await page.getByRole('button', { name: 'Add zorblatt crisps to My day' }).click();
  await page.getByRole('link', { name: 'Compare (1)' }).click();
  await expect(page.getByRole('row', { name: /^Protein 6 g/ })).toBeVisible();
  await page.goto('/day');
  await expect(page.getByTestId('item-kcal')).toHaveText('250 kcal');
});

test('required fields and typing slips are explained', async ({ page }) => {
  await page.goto('/custom');
  await page.getByRole('button', { name: 'Save food' }).click();
  await expect(page.getByText('Enter a name.')).toBeVisible();
  await expect(page.getByLabel('Name')).toBeFocused();
  await page.getByLabel('Name').fill('Odd bar');
  await page.getByLabel('Serving size').fill('40');
  await amount(page, 'Energy (kJ)').fill('406');
  await amount(page, 'Protein (g)').fill('7.5');
  await amount(page, 'Fat, total (g)').fill('14');
  await amount(page, 'Saturated (g)').fill('<1');
  await amount(page, 'Carbohydrate (g)').fill('60');
  await page.getByRole('button', { name: 'Save food' }).click();
  await expect(page.getByText('Enter a number, or leave it blank.')).toBeVisible();
  await expect(amount(page, 'Saturated (g)')).toBeFocused();
  await amount(page, 'Saturated (g)').fill('41');
  await amount(page, 'Saturated (g)').blur();
  await expect(page.getByTestId('label-warnings')).toContainText('More saturated fat than total fat');
  await expect(page.getByTestId('label-warnings')).toContainText('looks like kcal, not kJ');
  await page.getByRole('button', { name: 'Save food' }).click();
  await expect(page.getByRole('heading', { name: 'Odd bar' })).toBeVisible();
  await expect(page.getByTestId('label-warnings')).toContainText('More saturated fat than total fat');
});

test('from My day, a new food goes straight into the meal', async ({ page }) => {
  await page.goto('/day');
  await page.getByLabel('Add food to Lunch').fill('zorblatt milk');
  await page.getByTestId('meal-search-results').getByRole('link').click();
  await page.getByLabel('Serving size').fill('250');
  await page.getByLabel('Serving unit').selectOption('mL');
  await expect(page.getByText('1 mL is counted as 1 g')).toBeVisible();
  await amount(page, 'Energy (kJ)').fill('200');
  await page.getByRole('button', { name: 'Save and add to lunch' }).dblclick();
  await expect(page.getByTestId('meal-lunch').getByTestId('item-kcal')).toHaveText('120 kcal');
  await expect(page.getByLabel('Portion of zorblatt milk')).toHaveValue('250 mL serve|250');
  await page.getByLabel('Add food to Dinner').fill('zorblatt');
  await page.getByTestId('meal-search-results').getByRole('button', { name: /zorblatt milk Your food/ }).click();
  await page.getByTestId('meal-dinner').getByRole('link', { name: 'zorblatt milk' }).click();
  await expect(page.getByTestId('serving-visual')).toContainText('About 1 cup');
});

test('after an edit, My day follows the new values and keeps the logged grams', async ({ page }) => {
  await seed(page, { customFoods: [bar], favourites: [{ id: bar.id, name: bar.name }], day: { lunch: [logged] } });
  await page.goto('/day');
  await expect(page.getByTestId('item-kcal')).toHaveText('163 kcal');
  await page.getByRole('link', { name: bar.name }).click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(amount(page, 'Protein (g)')).toHaveValue('7.5');
  await page.getByLabel('Name').fill('Oat bar');
  await page.getByLabel('Serving size').fill('30');
  await amount(page, 'Energy (kJ)').fill('850');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Oat bar' })).toBeVisible();
  await page.goto('/day');
  await expect(page.getByTestId('item-kcal')).toHaveText('81 kcal');
  await expect(page.getByLabel('Portion of Oat bar')).toHaveValue('1 serve|40');
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Oat bar' })).toHaveCount(3);
});

test('a deleted food behaves like one that left the database', async ({ page }) => {
  await seed(page, { customFoods: [bar], favourites: [{ id: bar.id, name: bar.name }], day: { lunch: [logged] } });
  await page.goto(`/food?id=${bar.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('group', { name: 'Confirm delete' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'That food does not exist.' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to search' }).click();
  await expect(page.getByRole('link', { name: bar.name })).toHaveCount(0);
  await page.goto('/day');
  await expect(page.getByText('(food not found in the current data)')).toBeVisible();
});

test('says when the device is full, and keeps what was typed', async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (Object.hasOwn(window, 'full')) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, k, v);
    };
  });
  await page.goto('/custom?name=Bar');
  await page.getByLabel('Serving size').fill('40');
  await amount(page, 'Energy (kJ)').fill('1700');
  await page.evaluate(() => Object.assign(window, { full: true }));
  await page.getByRole('button', { name: 'Save food' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Not saved' })).toBeVisible();
  await expect(amount(page, 'Energy (kJ)')).toHaveValue('1700');
  await page.evaluate(() => delete (window as { full?: boolean }).full);
  await page.getByRole('button', { name: 'Save food' }).click();
  await expect(page.getByRole('heading', { name: 'Bar' })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('food:customFoods')!).length)).toBe(1);
});

test('custom food pages fit a 360px phone with finger-sized controls', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await seed(page, { customFoods: [{ ...bar, name: 'Superlongunbrokenproductnamefromapacketlabelthatneverends bar', nutrients: { ...bar.nutrients, sat_fat: 41, retinol: 5 } }] });
  for (const url of ['/custom', `/custom?id=${bar.id}`, `/food?id=${bar.id}`, '/', '/?q=superlong', '/?q=zzzz']) {
    await page.goto(url);
    await expect(page.getByRole('main').locator('input').first()).toBeVisible();
    if (url.startsWith('/custom')) await page.getByRole('button', { name: /^Save/ }).click();
    const problems = await page.evaluate(() => [
      ...(document.documentElement.scrollWidth > innerWidth ? ['page scrolls sideways'] : []),
      ...[...document.querySelectorAll('main *')].filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5 && !el.closest('.sr-only')).map((el) => `wide ${el.className}`),
      ...[...document.querySelectorAll('main button, main input:not([type=radio]), main select')].filter((el) => el.checkVisibility() && el.getBoundingClientRect().height < 40).map((el) => `short ${el.outerHTML}`),
    ]);
    expect(problems, url).toEqual([]);
  }
});
