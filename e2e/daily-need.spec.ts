import { expect, test, type Page } from '@playwright/test';

const as = (page: Page, profile: Record<string, unknown>) =>
  page.addInitScript((p) => localStorage.setItem('food:profile', JSON.stringify(p)), profile);
const woman = { age: 30, sex: 'female', lifeStage: 'none', diet: 'omnivore' };
const picker = (page: Page) => page.getByLabel('Daily target to reach');
const section = (page: Page) => page.getByTestId('daily-need');

test('how much boiled spinach has the daily iron, then use it as the serving', async ({ page }) => {
  await as(page, woman);
  await page.goto('/food?id=fsanz-F008760');
  await page.getByLabel('Custom grams').fill('50');
  await picker(page).selectOption('Iron');
  await expect(section(page)).toContainText('About 505 g of this has your daily iron, 18 mg.');
  await expect(section(page)).toContainText('That is 117 kcal, 6% of a day');
  await expect(section(page)).toContainText('About 4⅓ cups');

  await section(page).getByRole('button', { name: 'Set serving to 505 g' }).click();
  await expect(section(page).getByRole('button', { name: 'Serving set to 505 g' })).toBeVisible();
  await expect(page.getByLabel('Custom grams')).toHaveValue('505');
  await expect(page.getByLabel('Serving', { exact: true }).locator('option:checked')).toHaveText('Custom (505 g)');
  await expect(page.getByTestId('serving-visual')).toContainText('About 4⅓ cups');
  await expect(page.getByTestId('kcal')).toHaveText('117');
  await expect(page.getByTestId('micros-mineral').getByRole('listitem').filter({ hasText: 'Iron' })).toContainText('100%');

  await page.getByLabel('Serving', { exact: true }).selectOption({ index: 0 });
  await expect(page.getByLabel('Custom grams')).toHaveValue('');
  await expect(section(page).getByRole('button', { name: 'Set serving to 505 g' })).toBeVisible();
});

test('it starts on the nutrient the food has the most of and never offers a limit', async ({ page }) => {
  await page.goto('/food?id=fsanz-F006277');
  await expect(picker(page).locator('option:checked')).toHaveText('Vitamin C');
  const names = await picker(page).locator('option').allTextContents();
  for (const limit of ['Sodium', 'Sugars', 'Saturated fat', 'Energy']) expect(names).not.toContain(limit);
});

test('liver warns about vitamin A and gives the amount that stays within the limit', async ({ page }) => {
  await as(page, woman);
  await page.goto('/food?id=fsanz-F000620');
  await picker(page).selectOption('Iron');
  await expect(section(page)).toContainText('More than is safe in a day');
  await expect(section(page)).toContainText('Preformed vitamin A (retinol): 53,760 µg, upper limit 3,000 µg a day');
  await expect(section(page)).toContainText('Up to about 15 g stays within the limit and has 5% of your daily iron.');
  await expect(section(page)).toContainText('There is no data to check the upper limit for copper and molybdenum.');
  await expect(section(page).getByRole('button')).toHaveCount(0);
});

test('an amount no one eats says so and gives the usual serving instead', async ({ page }) => {
  await page.goto('/food?id=fsanz-F006277');
  await picker(page).selectOption('Protein');
  await expect(section(page)).toContainText('About 6.4 kg of this has your daily protein');
  await expect(section(page)).toContainText('Too much for one day');
  await expect(section(page)).toContainText('1 fruit small/medium (123 g) has 2% of your daily protein.');
  await expect(section(page).getByRole('button')).toHaveCount(0);
});

test('wine is never suggested as a source', async ({ page }) => {
  await page.goto('/food?id=fsanz-F009571');
  await expect(section(page)).toContainText('It would also go over the limit for alcohol.');
  await expect(section(page)).not.toContainText(/bottle|stays within/);
});

test('a few drinks are compared with the weekly alcohol guideline as a daily amount', async ({ page }) => {
  await page.goto('/food?id=fsanz-F010135');
  await picker(page).selectOption('Vitamin C');
  await expect(section(page)).toContainText('Too much alcohol to have every day');
  await expect(section(page)).toContainText('2.4 standard drinks a day, recommended limit 10 a week');
});

test('values that are not measured are badged', async ({ page }) => {
  await page.goto('/food?id=kfc-au-wicked-wings');
  await picker(page).selectOption('Niacin (B3)');
  await expect(section(page).getByText('estimated', { exact: true })).toBeVisible();
  await expect(section(page).getByText(/^(3rd-party|official)$/)).toBeVisible();
});

test.describe('on a 360px phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  for (const [name, id, option] of [['cups', 'fsanz-F008760', 'Folate (B9)'], ['a warning', 'fsanz-F006285', 'Protein'], ['long names', 'kfc-au-wicked-wings', 'Omega-3 EPA+DHA+DPA']] as const) {
    test(`${name} fit, with finger-sized controls`, async ({ page }) => {
      await page.goto(`/food?id=${id}`);
      await picker(page).selectOption(option);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      for (const control of await section(page).locator('select, button').all()) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    });
  }
});
