import { expect, test, type Locator, type Page } from '@playwright/test';

const loaded = (img: Locator) => expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(320);
const left = (l: Locator) => l.evaluate((el) => Math.round(el.getBoundingClientRect().left));
const expectFits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('a food page shows an example photo that leads to its credit', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('egg poached');
  await page.getByRole('link', { name: /^Egg, chicken, whole, poached/ }).first().click();
  const photo = page.getByTestId('food-photo');
  await expect(photo).toContainText('Example photo');
  await loaded(photo.getByRole('img', { name: 'Example of this type of food: Poached eggs' }));
  await photo.click();
  await expect(page).toHaveURL(/\/photo-credits#egg-poached$/);
  const credit = page.locator('#egg-poached');
  await expect(credit).toBeInViewport();
  await loaded(credit.locator('img'));
  await expect(credit.getByRole('link', { name: /^(CC|Public domain)/ })).toHaveAttribute('href', /^https:\/\/creativecommons\.org\//);
  await expect(credit.locator('a[href^="https://commons.wikimedia.org/wiki/File:"]')).toBeVisible();
});

test('a food of an unsure type has no photo', async ({ page }) => {
  await page.goto('/food?id=subway-au-veggie-delite-avo');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId('food-photo')).toHaveCount(0);
});

for (const width of [360, 1280]) {
  test(`menu rows with and without a photo line up at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/chains?c=mcdonalds-au');
    const withPhoto = page.getByRole('link', { name: /^Big Mac/ });
    const without = page.getByRole('link', { name: /^McFlurry Oreo/ });
    await loaded(withPhoto.getByTestId('photo-thumb'));
    await expect(without.getByTestId('photo-thumb')).toHaveCount(0);
    expect(await left(withPhoto.getByText('Big Mac', { exact: true }))).toBe(await left(without.getByText('McFlurry Oreo', { exact: true })));
    await expectFits(page);
  });
}

test('credits open from Profile, fit a phone, and stay beside the data credits', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/profile');
  await expect(page.getByText('FSANZ does not endorse this app')).toBeVisible();
  await page.getByRole('link', { name: 'Photo credits' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Photo credits' })).toBeVisible();
  await expect(page.getByTestId('photo-credits').getByRole('listitem').first()).toBeVisible();
  await expectFits(page);
  await page.getByRole('link', { name: 'Back to Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
});
