import { expect, test, type Page } from '@playwright/test';

const results = (page: Page) => page.getByTestId('fast-food-results').getByRole('listitem');
const numbers = async (page: Page, column: 'kcal' | 'protein' | 'sodium') =>
  (await results(page).getByTestId(`row-${column}`).allInnerTexts()).map((t) => Number(/[\d,.]+/.exec(t)![0].replaceAll(',', '')));
const ascending = (n: number[]) => [...n].sort((a, b) => a - b);

test('the Fast food page starts with examples and the menus, not a list of items', async ({ page }) => {
  await page.goto('/chains');
  await expect(page.getByRole('link', { name: /KFC/ })).toBeVisible();
  await expect(page.getByTestId('fast-food-results')).toHaveCount(0);
  await page.getByRole('button', { name: 'Under 600 kcal with 30 g protein' }).click();
  await expect(page).toHaveURL(/\/chains\?kcal=600&protein=30$/);
  await expect(page.getByLabel('Max kcal')).toHaveValue('600');
  await expect(results(page).first()).toBeVisible();
});

test('under 600 kcal, at least 30 g protein, lowest sodium', async ({ page }) => {
  await page.goto('/chains');
  await page.getByLabel('Max kcal').fill('600');
  await page.getByLabel('Min protein (g)').fill('30');
  await page.getByLabel('Min protein (g)').press('Enter');
  await expect(page).toHaveURL(/kcal=600&protein=30/);
  await expect(results(page).first()).toBeVisible();
  await expect(page.getByLabel('Sort by')).toHaveValue('sodium');
  const kcal = await numbers(page, 'kcal');
  expect(kcal.length).toBeGreaterThan(3);
  expect(Math.max(...kcal)).toBeLessThanOrEqual(600);
  expect(Math.min(...(await numbers(page, 'protein')))).toBeGreaterThanOrEqual(30);
  const sodium = await numbers(page, 'sodium');
  expect(sodium).toEqual(ascending(sodium));
});

test('results follow typing without leaving the field, and unusable text is ignored', async ({ page }) => {
  await page.goto('/chains?kcal=abc&chain=nope&sort=price');
  await expect(page.getByTestId('fast-food-results')).toHaveCount(0);
  const sodium = page.getByLabel('Max sodium (mg)');
  await sodium.pressSequentially('500');
  await expect(page).toHaveURL(/\?sodium=500$/);
  await expect(sodium).toBeFocused();
  expect(Math.max(...(await numbers(page, 'sodium')))).toBeLessThanOrEqual(500);
  await sodium.fill('lots');
  await sodium.blur();
  await expect(sodium).toHaveValue('500');
  await sodium.fill('');
  await expect(page).toHaveURL(/\/chains$/);
  await expect(page.getByTestId('fast-food-results')).toHaveCount(0);
});

test('typing a limit then choosing a chain straight away keeps both', async ({ page }) => {
  await page.goto('/chains?protein=10');
  await page.getByLabel('Max kcal').fill('700');
  await page.getByLabel('Chain').selectOption({ label: 'KFC' });
  await page.getByLabel('Sort by').selectOption({ label: 'Lowest energy' });
  await expect(page).toHaveURL(/kcal=700&protein=10&chain=kfc-au&sort=kcal$/);
  await expect(results(page).first()).toBeVisible();
  expect(await results(page).filter({ hasNotText: 'KFC' }).count()).toBe(0);
  const kcal = await numbers(page, 'kcal');
  expect(kcal).toEqual(ascending(kcal));
});

test('the food page and My day use the size that fits', async ({ page }) => {
  await page.goto('/chains?kcal=600&chain=kfc-au&sort=protein');
  const wings = results(page).filter({ hasText: 'Wicked Wings' });
  const size = await wings.getByTestId('portion').innerText();
  const [kcal] = /\d+/.exec(await wings.getByTestId('row-kcal').innerText())!;
  expect(size).not.toBe('1 wing');
  await wings.getByRole('button', { name: 'Add Wicked Wings to My day' }).click();
  await expect(page.getByText(`Added Wicked Wings (${size})`)).toBeVisible();
  await wings.getByRole('link').click();
  await expect(page.getByTestId('kcal')).toHaveText(kcal);
  await expect(page.getByLabel('Serving').locator('option:checked')).toContainText(size);
  await page.goBack();
  await expect(page.getByLabel('Max kcal')).toHaveValue('600');
  await expect(wings).toBeVisible();
});

test('a food link with an unknown size opens at the usual serve', async ({ page }) => {
  await page.goto('/food?id=kfc-au-wicked-wings&g=9999');
  await expect(page.getByTestId('kcal')).toHaveText('131');
});

test('when nothing fits, offers the limits worth removing', async ({ page }) => {
  await page.goto('/chains?kcal=600&sodium=0');
  await expect(page.getByTestId('nothing-fits')).toContainText('No menu item fits all of these limits.');
  await page.getByRole('button', { name: /^Remove max sodium/ }).click();
  await expect(page).toHaveURL(/\?kcal=600$/);
  await expect(results(page).first()).toBeVisible();
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page).toHaveURL(/\/chains$/);
  await expect(page.getByLabel('Max kcal')).toHaveValue('');
});

test('a long list can be shown in full', async ({ page }) => {
  await page.goto('/chains?sort=density');
  const total = parseInt(await page.getByTestId('fast-food-count').innerText(), 10);
  await page.getByRole('button', { name: `Show all ${total} items` }).click();
  await expect(results(page)).toHaveCount(total);
});

for (const query of ['', '?kcal=600&protein=30&sodium=900', '?sort=density', '?kcal=1&protein=500'])
  test(`finder ${query || 'start'} fits a 360px phone`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    await page.goto(`/chains${query}`);
    await expect(page.getByLabel('Max kcal')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const controls = page.getByTestId('fast-food-finder').locator('button, input, select, li a');
    const heights = await controls.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(40);
    await page.close();
  });
