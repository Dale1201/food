import { expect, test } from '@playwright/test';

test('inside the Android app, saved data goes to device storage and not localStorage', async ({ page }) => {
  await page.addInitScript(() => {
    const saved = new Map([['food:appearance', '"dark"']]);
    window.NutriStorage = {
      getItem: (k) => saved.get(k) ?? null,
      setItem: (k, v) => void saved.set(k, v),
      removeItem: (k) => void saved.delete(k),
    };
  });
  await page.goto('/profile');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('Diet').selectOption('vegan');
  await expect(page.getByLabel('Diet')).toHaveValue('vegan');
  expect(await page.evaluate(() => window.NutriStorage!.getItem('food:profile'))).toContain('vegan');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});
