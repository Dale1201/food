import { expect, test } from '@playwright/test';

test('search -> food page -> change serve rescales, estimated badges visible', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('wicked wings');
  await page.getByTestId('results').getByRole('link', { name: /Wicked Wings/ }).first().click();
  await expect(page).toHaveURL(/\/food\/kfc-au-wicked-wings/);
  await expect(page.getByTestId('kcal')).toHaveText('131');
  await page.getByLabel('Serving').selectOption({ label: '3 wings (114 g)' });
  await expect(page.getByTestId('kcal')).toHaveText('393');
  await expect(page.getByTestId('micros').getByText('estimated').first()).toBeVisible();
});

test('invalid custom grams are ignored, valid ones apply', async ({ page }) => {
  await page.goto('/food/kfc-au-wicked-wings');
  await page.getByLabel('Custom grams').fill('abc');
  await expect(page.getByTestId('kcal')).toHaveText('131');
  await expect(page.getByText('NaN')).toHaveCount(0);
  await page.getByLabel('Custom grams').fill('76');
  await expect(page.getByTestId('kcal')).toHaveText('262');
});

test('profile change reorders micros on the food page', async ({ page }) => {
  await page.goto('/profile');
  await page.getByLabel('Sex').selectOption('female');
  await page.getByLabel('Age', { exact: true }).fill('30');
  await page.getByLabel('Age', { exact: true }).blur();
  await expect(page.getByTestId('profile-order').locator('li').first()).toContainText('Iron');
  await page.goto('/food/fsanz-F008761');
  await expect(page.getByTestId('micros').locator('li').first()).toContainText('Iron');
});

test('corrupt stored profile falls back to defaults', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('food:profile', '{broken'));
  await page.goto('/food/fsanz-F008761');
  await expect(page.getByTestId('micros').locator('li')).toHaveCount(12);
});

test('compare three foods', async ({ page }) => {
  for (const id of ['kfc-au-wicked-wings', 'mcdonalds-au-cheeseburger', 'fsanz-F008761']) {
    await page.goto(`/food/${id}`);
    await page.getByRole('button', { name: '+ Compare' }).click();
    await expect(page.getByRole('button', { name: '✓ In compare' })).toBeVisible();
  }
  await page.goto('/compare');
  await expect(page).toHaveURL(/ids=/);
  await expect(page.locator('thead th')).toHaveCount(4);
});

test('favourite shows on the home page', async ({ page }) => {
  await page.goto('/food/kfc-au-wicked-wings');
  await page.getByRole('button', { name: '☆ Favourite' }).click();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Favourites' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Wicked Wings' }).first()).toBeVisible();
});

test('finder iron per 100 kcal', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100kcal');
  await expect(page.getByTestId('finder-results').locator('li')).toHaveCount(50);
});

test('punctuation-only search shows no results, no error', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('"*');
  await expect(page.getByText(/No foods match/)).toBeVisible();
});

test('unknown food shows not found', async ({ page }) => {
  await page.goto('/food/nope');
  await expect(page.getByText('That food does not exist.')).toBeVisible();
});

test('clearing the age keeps the previous age', async ({ page }) => {
  await page.goto('/profile');
  const age = page.getByLabel('Age', { exact: true });
  await age.fill('45');
  await age.blur();
  await age.fill('');
  await age.blur();
  await expect(age).toHaveValue('45');
  await age.fill('200');
  await age.blur();
  await expect(age).toHaveValue('100');
});

test('removing from compare never re-adds a food', async ({ page }) => {
  await page.goto('/compare?ids=kfc-au-wicked-wings,fsanz-F008761');
  await page.getByRole('button', { name: 'remove' }).first().click();
  await expect(page.getByRole('link', { name: 'Compare' })).toHaveText('Compare');
});

test('profile banner disappears once a profile is saved', async ({ page }) => {
  await page.goto('/profile');
  await page.getByLabel('Diet').selectOption('omnivore');
  await page.goto('/');
  await expect(page.getByLabel('Search foods')).toBeVisible();
  await expect(page.getByText('Targets use a default adult profile.')).toHaveCount(0);
});

test('finder dropdown matches the resolved nutrient and labels the serve', async ({ page }) => {
  await page.goto('/finder?n=bogus&b=serve');
  await expect(page.getByLabel('Nutrient')).toHaveValue('iron');
  await expect(page.getByTestId('finder-results').locator('li').first()).toContainText('per ');
  await expect(page.getByTestId('finder-results').locator('li').first()).not.toContainText('per serve');
});

test('dark mode native controls use the dark color scheme', async ({ browser }) => {
  const page = await browser.newPage({ colorScheme: 'dark' });
  await page.goto('/profile');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toContain('dark');
  await page.close();
});

test('expanded US section resets for a new search; chips have full-name labels', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('egg');
  await page.getByRole('button', { name: /results from US data/ }).click();
  await expect(page.getByRole('button', { name: /results from US data/ })).toHaveCount(0);
  await page.getByLabel('Search foods').fill('milk');
  await expect(page.getByRole('button', { name: /results from US data/ })).toBeVisible();
  await page.getByLabel('Search foods').fill('egg');
  await expect(page.getByRole('link', { name: 'Egg, chicken, whole, poached' })).toBeVisible();
});
