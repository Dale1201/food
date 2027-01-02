import { expect, test } from '@playwright/test';

test('search -> food page -> change serve rescales, estimated badges visible', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('wicked wings');
  await page.getByTestId('results').getByRole('link', { name: /Wicked Wings/ }).first().click();
  await expect(page).toHaveURL(/\/food\?id=kfc-au-wicked-wings/);
  await expect(page.getByTestId('kcal')).toHaveText('131');
  await page.getByLabel('Serving').selectOption({ label: '3 wings (114 g)' });
  await expect(page.getByTestId('kcal')).toHaveText('393');
  await expect(page.getByTestId('micros-vitamin').getByText('estimated').first()).toBeVisible();
});

test('invalid custom grams are ignored, valid ones apply', async ({ page }) => {
  await page.goto('/food?id=kfc-au-wicked-wings');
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
  await page.goto('/food?id=fsanz-F008761');
  await expect(page.getByTestId('micros-mineral').locator('li').first()).toContainText('Iron');
});

test('corrupt stored profile falls back to defaults', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('food:profile', '{broken'));
  await page.goto('/food?id=fsanz-F008761');
  await expect(page.getByTestId('micros-vitamin').locator('li')).toHaveCount(13);
});

test('compare three foods', async ({ page }) => {
  for (const id of ['kfc-au-wicked-wings', 'mcdonalds-au-cheeseburger', 'fsanz-F008761']) {
    await page.goto(`/food?id=${id}`);
    await page.getByRole('button', { name: '+ Compare' }).click();
    await expect(page.getByRole('button', { name: '✓ In compare' })).toBeVisible();
  }
  await page.goto('/compare');
  await expect(page).toHaveURL(/ids=/);
  await expect(page.locator('thead th')).toHaveCount(4);
});

test('favourite shows on the home page', async ({ page }) => {
  await page.goto('/food?id=kfc-au-wicked-wings');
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
  await page.goto('/food?id=nope');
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
  await page.getByRole('button', { name: /^Remove / }).first().click();
  await expect(page.getByRole('link', { name: 'Compare' })).toHaveText('Compare');
});

test('profile banner disappears once a profile is saved', async ({ page }) => {
  await page.goto('/profile');
  await page.getByLabel('Diet').selectOption('omnivore');
  await page.goto('/');
  await expect(page.getByLabel('Search foods')).toBeVisible();
  await expect(page.getByText('Targets use a default adult profile.')).toHaveCount(0);
});

test('finder dropdown matches the resolved ranking and labels the serve', async ({ page }) => {
  await page.goto('/finder?n=bogus&b=serve');
  await expect(page.getByLabel('Nutrient')).toHaveValue('overall');
  await page.getByLabel('Nutrient').selectOption('iron');
  await expect(page.getByRole('heading', { name: 'Foods highest in iron' })).toBeVisible();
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
  await expect(page.getByRole('link', { name: 'Poached egg' })).toBeVisible();
});

test('finder can sort a nutrient by health score', async ({ page }) => {
  await page.goto('/finder?n=iron&b=serve');
  await page.getByRole('group', { name: 'Sort by' }).getByText('Health score').click();
  await expect(page.getByRole('radio', { name: 'Health score' })).toBeChecked();
  await expect(page).toHaveURL(/s=score/);
  const grades = await page.getByTestId('finder-grade').allInnerTexts();
  expect(grades.length).toBeGreaterThan(5);
  expect(grades).toEqual([...grades].sort());
  await expect(page.getByText('at least 10% of an average adult')).toBeVisible();
});

test('finder opens on the healthiest foods overall', async ({ page }) => {
  await page.goto('/finder');
  await expect(page.getByLabel('Nutrient')).toHaveValue('overall');
  await expect(page.getByRole('heading', { name: 'Healthiest foods overall' })).toBeVisible();
  await expect(page.getByLabel('Basis')).toHaveCount(0);
  await expect(page.getByTestId('finder-grade').first()).toHaveText('A');
});

test('food page labels protein as complete or incomplete', async ({ page }) => {
  await page.goto('/food?id=usda-168935');
  await expect(page.getByTestId('protein-type')).toContainText('Incomplete');
  await expect(page.getByTestId('protein-type')).toContainText('lysine');
  await page.goto('/food?id=usda-171287');
  await expect(page.getByTestId('protein-type')).toContainText('Complete');
});

test('compare shows protein type', async ({ page }) => {
  await page.goto('/compare?ids=usda-168935,usda-171287');
  await expect(page.getByRole('row', { name: /Protein type/ })).toContainText('Incomplete');
  await expect(page.getByRole('row', { name: /Protein type/ })).toContainText('Complete');
});

test('finder has separate complete and incomplete protein options', async ({ page }) => {
  await page.goto('/finder?b=100g&r=all');
  await page.getByLabel('Nutrient').selectOption('protein_complete');
  await expect(page.getByRole('heading', { name: 'Foods highest in complete protein' })).toBeVisible();
  await expect(page.getByTestId('finder-results').getByText(/Incomplete/)).toHaveCount(0);
  await expect(page.getByTestId('finder-results').getByText(/Complete/).first()).toBeVisible();
  await page.getByLabel('Nutrient').selectOption('protein_incomplete');
  await expect(page.getByRole('heading', { name: 'Foods highest in incomplete protein' })).toBeVisible();
  await expect(page.getByTestId('finder-results').getByText(/low in/).first()).toBeVisible();
});

test('food page lists vitamins, minerals and omega-3 fats separately', async ({ page }) => {
  await page.goto('/food?id=fsanz-F008761');
  const vitamins = page.getByTestId('micros-vitamin');
  const minerals = page.getByTestId('micros-mineral');
  await expect(page.getByRole('heading', { name: 'Vitamins' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Minerals' })).toBeVisible();
  await expect(vitamins.locator('li')).toHaveCount(13);
  await expect(minerals.locator('li')).toHaveCount(12);
  await expect(page.getByTestId('micros-fatty_acid').locator('li')).toHaveCount(2);
  await expect(vitamins).toContainText('Vitamin C');
  await expect(vitamins).not.toContainText('Iron');
  await expect(minerals).toContainText('Iron');
  await expect(minerals).not.toContainText('Vitamin');
});

test('going back from a food returns to the same search, and Search clears it', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('egg');
  await page.getByRole('link', { name: 'Poached egg', exact: true }).click();
  await expect(page).toHaveURL(/\/food\?id=/);
  await page.goBack();
  await expect(page.getByLabel('Search foods')).toHaveValue('egg');
  await expect(page.getByTestId('results').getByRole('link', { name: 'Poached egg', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Search', exact: true }).click();
  await expect(page.getByLabel('Search foods')).toHaveValue('');
});

test('a failed database load can be retried', async ({ page }) => {
  let fail = true;
  await page.route('**/food.db', (route) => (fail ? route.fulfill({ status: 500 }) : route.continue()));
  await page.goto('/food?id=kfc-au-wicked-wings');
  await expect(page.getByText("Couldn't load the food data.")).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByTestId('kcal')).toHaveText('131');
});

test('unknown menu shows not found', async ({ page }) => {
  await page.goto('/chains?c=nope');
  await expect(page.getByText('That menu does not exist.')).toBeVisible();
});

test('appearance choice overrides the device and survives a reload', async ({ browser }) => {
  const page = await browser.newPage({ colorScheme: 'light' });
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.goto('/profile');
  const light = await background();
  await page.getByLabel('Appearance').selectOption('dark');
  await expect.poll(background).not.toBe(light);
  await page.reload();
  await expect(page.getByLabel('Appearance')).toHaveValue('dark');
  expect(await background()).not.toBe(light);
  await page.getByLabel('Appearance').selectOption('system');
  await expect.poll(background).toBe(light);
  await page.close();
});

test('the FSANZ and NHMRC credits are on the Profile page', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByTestId('data-sources')).toContainText('© Food Standards Australia New Zealand');
  await expect(page.getByTestId('data-sources')).toContainText('Source: National Health and Medical Research Council');
  const licences = page.getByTestId('data-sources').getByRole('link', { name: 'CC BY 4.0' });
  await expect(licences).toHaveCount(2);
  for (const licence of await licences.all()) await expect(licence).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
});

test('fast food is Australian only; estimates link out to their US source', async ({ page }) => {
  await page.goto('/chains');
  await expect(page.getByRole('main').getByRole('link')).toHaveCount(9);
  await expect(page.getByText(/US menus|\(US\)/)).toHaveCount(0);
  await page.goto('/food?id=mcdonalds-au-cheeseburger');
  await expect(page.getByRole('link', { name: "McDONALD'S, Cheeseburger (US data)" })).toHaveAttribute('href', /fdc\.nal\.usda\.gov/);
});

test('finder hides the region choice for fast food and ignores a US filter', async ({ page }) => {
  await page.goto('/finder?n=protein&r=us');
  await page.getByLabel('Kind').selectOption('fast_food');
  await expect(page.getByLabel('Region')).toHaveCount(0);
  await expect(page.getByTestId('finder-results').getByText('KFC').first()).toBeVisible();
});

test('opening a saved food that no longer exists clears it from the saved lists', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const saved = JSON.stringify([{ id: 'usda-170320', name: 'Gone burger' }, { id: 'kfc-au-wicked-wings', name: 'Wicked Wings' }]);
    for (const key of ['favourites', 'recents', 'compare']) localStorage.setItem(`food:${key}`, saved);
  });
  await page.reload();
  await page.getByRole('link', { name: 'Gone burger' }).first().click();
  await expect(page.getByText('That food does not exist.')).toBeVisible();
  await page.getByRole('link', { name: 'Back to search' }).click();
  await expect(page.getByRole('link', { name: 'Wicked Wings' })).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Gone burger' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('food:compare'))).not.toContain('Gone burger');
});

test('compare forgets saved foods that no longer exist', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem('food:compare', JSON.stringify([{ id: 'usda-170320', name: 'Gone burger' }, { id: 'kfc-au-wicked-wings', name: 'Wicked Wings' }])),
  );
  await page.goto('/compare');
  await expect(page.getByRole('columnheader', { name: /Wicked Wings/ })).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link', { name: /Compare/ })).toHaveText('Compare (1)');
});

test('food page shows other nutrients: scaled, estimated, or no data', async ({ page }) => {
  const row = (name: string) => page.getByTestId('other-nutrients').getByRole('listitem').filter({ hasText: name });
  await page.goto('/food?id=fsanz-F009571');
  await expect(page.getByTestId('other-nutrients').getByRole('listitem')).toHaveCount(7);
  await page.getByLabel('Custom grams').fill('200');
  await expect(row('Alcohol')).toHaveText('Alcohol22 g');
  await expect(row('Water')).toHaveText('Water172 g');
  await expect(row('Caffeine')).toHaveText('Caffeine0 mg');
  await expect(page.getByText(/^Moisture/)).toHaveCount(0);
  await page.goto('/food?id=kfc-au-wicked-wings');
  await expect(row('Water')).toContainText('estimated');
  await expect(row('Trans fat')).toHaveText('Trans fatno data');
});

test('finder lists only foods that contain the nutrient', async ({ page }) => {
  await page.goto('/finder?b=100g&k=dish');
  await page.getByLabel('Nutrient').selectOption('Alcohol');
  await expect(page.getByRole('heading', { name: 'Foods highest in alcohol' })).toBeVisible();
  await expect(page.getByTestId('finder-results')).not.toContainText(/(^|\D)0 g/);
  await page.getByRole('group', { name: 'Sort by' }).getByText('Health score').click();
  await expect(page).toHaveURL(/s=score/);
  await expect(page.getByTestId('finder-results')).not.toContainText(/(^|\D)0 g/);
  await page.getByLabel('Nutrient').selectOption('Omega-6 (linoleic acid)');
  await expect(page.getByRole('heading', { name: 'Foods highest in omega-6 (linoleic acid)' })).toBeVisible();
});
