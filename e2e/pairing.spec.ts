import { expect, test, type Page } from '@playwright/test';

const RICE = '/food?id=usda-168935';
const WHITE_BREAD = '/food?id=fsanz-F001463';

const pairing = (page: Page) => page.getByTestId('protein-pairing');
const setProfile = (page: Page, diet: string) =>
  page.addInitScript((d) => localStorage.setItem('food:profile', JSON.stringify({ age: 30, sex: 'male', lifeStage: 'none', diet: d })), diet);

test('rice suggests lentils in an amount that follows the serving', async ({ page }) => {
  await page.goto(RICE);
  await expect(pairing(page)).toContainText('Try cooked lentils, ½ cup (100 g)');
  await pairing(page).getByText('Complete the protein').click();
  await expect(pairing(page)).toContainText('low in lysine');
  await expect(pairing(page).getByRole('link', { name: /Boiled egg.*1 egg/ })).toBeVisible();
  await page.getByLabel('Custom grams').fill('2000');
  await expect(pairing(page).getByRole('link', { name: /Cooked lentils/ })).toContainText('1 cup (200 g)');
  await page.getByLabel('Custom grams').fill('20');
  await expect(pairing(page)).toHaveCount(0);
});

test('a partner opens its own page, which has no pairing when it is complete', async ({ page }) => {
  await page.goto(RICE);
  await pairing(page).getByText('Complete the protein').click();
  await pairing(page).getByRole('link', { name: /Cooked lentils/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Boiled lentils');
  await expect(page.getByTestId('kcal')).toBeVisible();
  await expect(pairing(page)).toHaveCount(0);
});

test('suggestions follow the diet', async ({ page }) => {
  await setProfile(page, 'vegan');
  await page.goto(RICE);
  await pairing(page).getByText('Complete the protein').click();
  await expect(pairing(page).getByRole('link', { name: /tofu/ })).toBeVisible();
  await expect(pairing(page).getByRole('link', { name: /milk|yoghurt|cheddar|egg|tuna|chicken/i })).toHaveCount(0);
});

test('a food typed by its kind shows typical partners without amounts', async ({ page }) => {
  await page.goto(WHITE_BREAD);
  await expect(pairing(page)).toContainText('Low in lysine (typical)');
  await pairing(page).getByText('Complete the protein').click();
  await expect(pairing(page).getByRole('link').first()).toHaveText('Cooked lentils');
  await expect(pairing(page)).toContainText('The foods do not need to be in the same meal.');
});

test('gelatine is beyond the help of one other food', async ({ page }) => {
  await page.goto('/food?id=fsanz-F004196');
  await pairing(page).getByText('Complete the protein').click();
  await expect(pairing(page)).toContainText('A usual portion of one other food is not enough');
  await expect(pairing(page).getByRole('link')).toHaveCount(0);
});

test('an apple gets no pairing', async ({ page }) => {
  await page.goto('/food?id=usda-171688');
  await expect(page.getByTestId('kcal')).toBeVisible();
  await expect(pairing(page)).toHaveCount(0);
});

test('the opened pairing fits a 360px phone with finger-sized links', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(RICE);
  await pairing(page).getByText('Complete the protein').click();
  const links = pairing(page).getByRole('link');
  await expect(links.first()).toBeVisible();
  for (const link of await links.all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
