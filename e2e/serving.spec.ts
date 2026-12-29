import { expect, test } from '@playwright/test';

test('the serving drawing follows the grams', async ({ page }) => {
  await page.goto('/food?id=fsanz-F006577');
  const visual = page.getByTestId('serving-visual');
  await expect(visual).toContainText('About 1 tablespoon');
  await page.getByLabel('Custom grams').fill('50');
  await expect(visual).toContainText('About 2 tablespoons');
  await page.getByLabel('Custom grams').fill('300');
  await expect(visual).toContainText('About 1 cup');
});

test('a food with no usable size has no serving drawing', async ({ page }) => {
  await page.goto('/food?id=fsanz-F006725');
  await page.getByLabel('Custom grams').fill('3000');
  await expect(page.getByTestId('kcal')).toBeVisible();
  await expect(page.getByTestId('serving-visual')).toHaveCount(0);
});
