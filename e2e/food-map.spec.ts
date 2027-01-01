import { expect, test, type Page } from '@playwright/test';

const groups = (page: Page) => page.getByTestId('food-map').getByRole('link');
const tile = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('the map ranks groups by health, and by a nutrient when one is picked', async ({ page }) => {
  await page.goto('/map');
  await expect(groups(page)).toHaveCount(31);
  const scores = (await groups(page).allInnerTexts()).map((text) => Number(text.match(/(\d+) [A-E]$/)![1]));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));

  await tile(page, 'Vitamin B12').click();
  await expect(page).toHaveURL(/m=vit_b12$/);
  await expect(groups(page).first()).toContainText(/Organ meats\s*\d+% of a day/);
  await expect(page.getByText(/Keeps nerves and blood cells working/)).toBeVisible();

  await tile(page, 'Vitamin B12').click();
  await expect(groups(page).first()).toContainText(/\d+ A$/);
});

test('a group opens with its nutrients, foods and reasons, and Back returns to the same place on the map', async ({ page }) => {
  await page.goto('/map?m=iron');
  const juice = page.getByRole('link', { name: /^Juice/ });
  await juice.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => scrollY);
  expect(scrolled).toBeGreaterThan(0);
  await juice.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Juice' })).toBeInViewport();
  await expect(page.getByRole('heading', { name: /^Iron in \d+ foods$/ })).toBeVisible();

  await tile(page, 'Iron, 3% of a day').click();
  await expect(page.getByRole('heading', { name: /^\d+ foods by health score$/ })).toBeVisible();
  await expect(page.getByTestId('score-reasons')).toContainText(/Free sugars\s*−\d+/);

  const foods = page.getByTestId('group-foods').getByRole('listitem');
  await expect(foods).toHaveCount(10);
  const best = await foods.first().innerText();
  await page.getByRole('button', { name: 'Lowest' }).click();
  await expect(foods.first()).not.toHaveText(best);
  await page.getByRole('button', { name: /^Show all \d+ foods$/ }).click();
  expect(await foods.count()).toBeGreaterThan(50);

  await page.goBack();
  await expect(page.getByTestId('food-map')).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scrolled);
});

test('pointing at a dot names the food, and clicking it keeps the link open', async ({ page }) => {
  await page.goto('/map?g=alcohol');
  const scale = page.getByTestId('food-scale');
  await expect(scale.locator('canvas')).toBeVisible();
  await scale.scrollIntoViewIfNeeded();
  const box = (await scale.locator('canvas').boundingBox())!;
  const [x, y] = [box.x + 6, box.y + box.height - 8];
  await page.mouse.move(x, y);
  await expect(scale.getByRole('link')).toBeVisible();
  await page.mouse.move(x + 500, y - 60);
  await expect(scale.getByRole('link')).toHaveCount(0);

  await page.mouse.click(x, y);
  const name = await scale.getByRole('link').innerText();
  await scale.getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
});

test('mixing plants leaves vitamin B12 empty until an animal food goes in', async ({ page }) => {
  await page.goto('/map');
  await page.getByRole('button', { name: 'Mix and match' }).click();
  const totals = page.getByTestId('mix-totals');
  await expect(totals).toContainText('0 of 22 full');
  await page.getByRole('button', { name: 'Plants only' }).click();
  await expect(totals.getByRole('button', { name: /^Vitamin B12, (0|<1)% of a day$/ })).toBeVisible();

  await totals.getByRole('button', { name: /^Vitamin B12/ }).click();
  const rows = page.getByTestId('mix-groups').getByRole('listitem');
  await expect(rows.first()).toContainText('Organ meats');
  await page.getByRole('button', { name: 'Add a serve of Shellfish' }).click();
  await expect(totals.getByRole('button', { name: /^Vitamin B12, 1\d\d% of a day$/ })).toBeVisible();

  await page.getByRole('link', { name: 'Shellfish' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Shellfish' })).toBeVisible();
  await page.getByRole('link', { name: '‹ Food map' }).click();
  await expect(page.getByRole('group', { name: 'Serves of Shellfish' })).toContainText('1');
  await page.reload();
  await expect(page.getByRole('group', { name: 'Serves of Shellfish' })).toContainText('1');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(totals).toContainText('0 of 22 full');
});

test('shares of a day use the saved profile', async ({ page }) => {
  const iron = async () => Number((await page.getByRole('link', { name: /^Red meat/ }).innerText()).match(/(\d+)% of a day/)![1]);
  await page.goto('/map?m=iron');
  const man = await iron();
  await page.evaluate(() => localStorage.setItem('food:profile', JSON.stringify({ age: 30, sex: 'female', lifeStage: 'none', diet: 'omnivore' })));
  await page.reload();
  expect(await iron()).toBeLessThan(man / 2);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('the home page leads to the map, and the arrows step through nutrients while it scrolls', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Food map' }).tap();
    await expect(groups(page)).toHaveCount(31);
    await groups(page).nth(20).scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: 'Next', exact: true }).tap();
    await expect(page.getByLabel('Show')).toHaveValue('vit_a');
    await expect(page.getByLabel('Show')).toBeInViewport();
  });

  test('a tapped dot shows its food', async ({ page }) => {
    await page.goto('/map?g=alcohol');
    const canvas = page.getByTestId('food-scale').locator('canvas');
    await expect(canvas).toBeVisible();
    const { height } = (await canvas.boundingBox())!;
    await canvas.tap({ position: { x: 6, y: height - 6 } });
    await expect(page.getByTestId('food-scale').getByRole('link')).toBeVisible();
  });
});
