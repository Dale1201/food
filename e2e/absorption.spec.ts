import { expect, test } from '@playwright/test';

test('tips follow the food, the serving and the diet, and link their source', async ({ page }) => {
  await page.goto('/food?id=usda-168463');
  const tips = page.getByTestId('absorption-tips');
  await expect(tips.getByRole('listitem')).toHaveCount(3);
  await expect(tips).toContainText('Spinach is high in oxalate');
  await expect(tips).toContainText('milk, yoghurt or tofu set with calcium');
  await expect(tips.getByRole('link').first()).toHaveAttribute('href', /^https:\/\//);
  await expect(tips.getByRole('link').first()).toHaveAttribute('target', '_blank');

  await page.getByLabel('Custom grams').fill('50');
  await expect(tips.getByRole('listitem')).toHaveCount(2);
  await expect(tips).not.toContainText('oxalate');

  await page.evaluate(() => localStorage.setItem('food:profile', JSON.stringify({ age: 30, sex: 'male', lifeStage: 'none', diet: 'vegan' })));
  await page.reload();
  await expect(tips).toContainText('fortified soy drink');
  await expect(tips).not.toContainText('yoghurt');
});

test('a food with nothing useful to say has no tips section', async ({ page }) => {
  await page.goto('/food?id=fsanz-F000738');
  await expect(page.getByTestId('kcal')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Absorption tips' })).toHaveCount(0);
});

test('tips fit a phone and their links are finger-sized', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/food?id=usda-168463');
  for (const link of await page.getByTestId('absorption-tips').getByRole('link').all()) {
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
