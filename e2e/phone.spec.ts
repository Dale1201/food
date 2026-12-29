import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

const item = (uid: string, foodId: string, name: string) => ({ uid, foodId, name, qty: 1, portion: { label: '100 g', grams: 100 } });

const expectFits = async (page: Page) =>
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5 && !el.closest('.sr-only'))
        .map((el) => `${el.tagName}.${el.className}`),
    ),
  ).toEqual([]);

const PAGES: [name: string, url: string, ready: (page: Page) => ReturnType<Page['locator']>][] = [
  ['home', '/', (p) => p.getByLabel('Search foods')],
  ['search', '/?q=egg', (p) => p.getByTestId('section-ingredients')],
  ['food', '/food?id=kfc-au-wicked-wings', (p) => p.getByTestId('micros-mineral')],
  ['food with alcohol', '/food?id=fsanz-F009571', (p) => p.getByTestId('other-nutrients')],
  ['incomplete protein', '/food?id=usda-168935', (p) => p.getByTestId('protein-type')],
  ['chains', '/chains', (p) => p.getByRole('heading', { name: 'Fast food' })],
  ['serving in cups', '/food?id=usda-171265', (p) => p.getByTestId('serving-visual')],
  ['serving on a plate', '/food?id=usda-171477', (p) => p.getByText('dinner plate')],
  ['chain menu', '/chains?c=mcdonalds-au', (p) => p.getByRole('heading', { level: 1 })],
  ['finder', '/finder?n=protein_incomplete&b=serve&r=all', (p) => p.getByTestId('finder-results')],
  ['finder water', '/finder?n=water&b=100g', (p) => p.getByTestId('finder-results')],
  ['finder overall', '/finder?n=overall', (p) => p.getByTestId('finder-results')],
  ['compare four', '/compare?ids=kfc-au-wicked-wings,mcdonalds-au-cheeseburger,fsanz-F008761,usda-168935', (p) => p.getByRole('row', { name: /Protein type/ })],
  ['day', '/day', (p) => p.getByTestId('other-nutrients')],
  ['profile', '/profile', (p) => p.getByTestId('profile-order')],
];

for (const [name, url, ready] of PAGES) {
  test(`${name} fits a 360px phone`, async ({ page }) => {
    await page.addInitScript(
      (day) => localStorage.setItem('food:day', JSON.stringify(day)),
      { breakfast: [item('a', 'kfc-au-wicked-wings', 'Wicked Wings')], dinner: [item('b', 'usda-168935', 'Rice, white, long-grain, regular, unenriched, cooked without salt')] },
    );
    await page.goto(url);
    await expect(ready(page)).toBeVisible();
    await expectFits(page);
  });
}

test('the tab bar moves between pages without reloading the app', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => Object.assign(window, { sameLoad: true }));
  for (const [tab, url] of [['Fast food', /\/chains$/], ['High in…', /\/finder$/], ['Compare', /\/compare$/], ['My day', /\/day$/], ['Profile', /\/profile$/]] as const) {
    await page.getByRole('link', { name: tab, exact: true }).tap();
    await expect(page).toHaveURL(url);
  }
  expect(await page.evaluate(() => 'sameLoad' in window)).toBe(true);
});

test('opening the app does not focus the search field', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Search foods')).not.toBeFocused();
});

test('opened "Other components" fits a 360px phone', async ({ page }) => {
  await page.goto('/food?id=fsanz-F009571');
  await page.getByText(/^Other components/).tap();
  await expect(page.getByText('Ash (g)', { exact: true })).toBeVisible();
  await expectFits(page);
});
