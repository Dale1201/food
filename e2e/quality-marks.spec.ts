import { expect, test, type Page } from '@playwright/test';

const COMPARE = '/compare?ids=hungry-jacks-au-whopper,bettys-burgers-au-bettys-classic,fsanz-F008761';
const cells = (page: Page, nutrient: string) => page.getByRole('row', { name: new RegExp(`^${nutrient}`) }).getByRole('cell');
const fact = (page: Page, name: string) => page.locator('dl > div').filter({ has: page.getByText(name, { exact: true }) });

test('compare marks every value that was not measured', async ({ page }) => {
  await page.goto(COMPARE);
  const sodium = cells(page, 'Sodium');
  await expect(sodium.nth(0)).toContainText('3rd-party');
  await expect(sodium.nth(1)).toContainText('official');
  await expect(sodium.nth(2)).not.toContainText(/3rd-party|official|est\.|label/);
  await expect(cells(page, 'Iron').nth(0)).toContainText('est.');
  await expect(cells(page, 'Iron').nth(2)).not.toContainText('est.');
});

test('compare does not mark a value that is missing', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'food:customFoods',
      JSON.stringify([{ id: 'custom-1', name: 'Bar', basis: '100', serving: { amount: 50, unit: 'g' }, energy: { amount: 1000, unit: 'kJ' }, nutrients: { protein: 10 } }]),
    ),
  );
  await page.goto('/compare?ids=custom-1,fsanz-F008761');
  await expect(cells(page, 'Protein').nth(0)).toContainText('label');
  await expect(cells(page, 'Iron').nth(0)).toHaveText('-');
});

test('the nutrition card marks official and 3rd-party values', async ({ page }) => {
  await page.goto('/food?id=bettys-burgers-au-bettys-classic');
  await expect(fact(page, 'Protein')).toContainText('official');
  await page.goto('/food?id=hungry-jacks-au-whopper');
  await expect(fact(page, 'Protein')).toContainText('3rd-party');
  await expect(fact(page, 'Fibre')).toContainText('est.');
  await page.goto('/food?id=fsanz-F008761');
  await expect(fact(page, 'Sodium')).not.toContainText(/3rd-party|official|est\./);
});

test('the My day total marks the least certain source', async ({ page }) => {
  await page.addInitScript(() => {
    const item = (uid: string, foodId: string) => ({ uid, foodId, name: foodId, qty: 1, portion: { label: '100 g', grams: 100 } });
    localStorage.setItem('food:day', JSON.stringify({ lunch: [item('a', 'bettys-burgers-au-bettys-classic'), item('b', 'hungry-jacks-au-whopper')] }));
  });
  await page.goto('/day');
  await expect(page.getByTestId('day-totals').locator('dl > div').first()).toContainText('3rd-party');
});

test('compare does not highlight an estimate as the best value', async ({ page }) => {
  await page.goto(COMPARE);
  const highlighted = (nutrient: string) => page.getByRole('row', { name: new RegExp(`^${nutrient}`) }).locator('.font-semibold');
  await expect(highlighted('Sodium')).toHaveText(/21 mg/);
  await expect(cells(page, 'Iron').nth(0)).toContainText('4.6 mg');
  await expect(highlighted('Iron')).toHaveCount(0);
});
