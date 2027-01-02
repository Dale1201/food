import { expect, test } from '@playwright/test';

test('a food says what it is and what goes into it, for the chosen grams', async ({ page }) => {
  await page.goto('/food?id=fsanz-F002800');
  await expect(page.getByText('Coated in breadcrumbs or batter and cooked with added fat.')).toBeVisible();
  const section = page.getByTestId('ingredients');
  const amounts = section.getByRole('listitem');
  await expect(section.getByRole('heading', { name: "What's in this" })).toBeVisible();
  await expect(section).toContainText('standard recipe for 139 g. The amounts are before cooking or drying, which takes off 25% of the weight.');
  await expect(amounts).toHaveText([/^Raw chicken thigh .*145 g$/, /^Uncooked batter .*18 g$/, /^Uncooked breadcrumbs .*18 g$/, /^Fat or oil .*5\.6 g$/]);

  await page.getByLabel('Custom grams').fill('300');
  await expect(section).toContainText('standard recipe for 300 g.');
  await expect(amounts).toHaveText([/^Raw chicken thigh .*312 g$/, /^Uncooked batter .*38 g$/, /^Uncooked breadcrumbs .*38 g$/, /^Fat or oil .*12 g$/]);

  await section.getByRole('link', { name: 'Uncooked breadcrumbs for coating food' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Uncooked breadcrumbs for coating food' })).toBeVisible();
});

test('the note covers foods that gain weight or keep it', async ({ page }) => {
  await page.goto('/food?id=fsanz-F002882&g=100');
  const section = page.getByTestId('ingredients');
  await expect(section).toContainText('standard recipe for 100 g. The amounts are before cooking or soaking, which adds 175% to the weight.');
  await expect(section.getByRole('listitem')).toHaveText(['Dried chickpeas36 g']);
  await page.goto('/food?id=fsanz-F008936&g=100');
  await expect(section).toContainText('standard recipe for 100 g.');
});

test('a food without a recipe has no ingredients section', async ({ page }) => {
  await page.goto('/food?id=fsanz-F008761');
  await expect(page.getByTestId('kcal')).toBeVisible();
  await expect(page.getByTestId('ingredients')).toHaveCount(0);
});

test('ingredient links are finger-sized on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/food?id=fsanz-F002800');
  const links = page.getByTestId('ingredients').getByRole('link');
  await expect(links).toHaveCount(4);
  for (const link of await links.all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(40);
});
