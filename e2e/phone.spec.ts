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
  ['food with ingredients', '/food?id=fsanz-F003806', (p) => p.getByTestId('ingredients')],
  ['incomplete protein', '/food?id=usda-168935', (p) => p.getByTestId('protein-type')],
  ['chains', '/chains', (p) => p.getByRole('heading', { name: 'Fast food' })],
  ['serving in cups', '/food?id=usda-171265', (p) => p.getByTestId('serving-visual')],
  ['serving on a plate', '/food?id=usda-171477', (p) => p.getByTestId('serving-visual').getByText('dinner plate')],
  ['chain menu', '/chains?c=mcdonalds-au', (p) => p.getByRole('heading', { level: 1 })],
  ['finder', '/finder?n=protein_incomplete&b=serve&r=all', (p) => p.getByTestId('finder-results')],
  ['finder water', '/finder?n=water&b=100g', (p) => p.getByTestId('finder-results')],
  ['finder overall', '/finder?n=overall', (p) => p.getByTestId('finder-results')],
  ['finder all by score', '/finder?s=all', (p) => p.getByTestId('finder-results')],
  ['food map', '/map?m=lc_omega3', (p) => p.getByTestId('food-map')],
  ['food map group', '/map?g=meals&m=vit_b12', (p) => p.getByTestId('score-reasons')],
  ['food map mix', '/map?v=mix&p=refined-9.takeaway-9.alcohol-9', (p) => p.getByTestId('mix-groups')],
  ['compare four', '/compare?ids=kfc-au-wicked-wings,mcdonalds-au-cheeseburger,fsanz-F008761,usda-168935', (p) => p.getByRole('row', { name: /Protein type/ })],
  ['day', '/day', (p) => p.getByTestId('other-nutrients')],
  ['profile', '/profile', (p) => p.getByTestId('profile-order')],
];

for (const [name, url, ready] of PAGES) {
  test(`${name} fits a 360px phone`, async ({ page }) => {
    await page.addInitScript(
      ([day, goals]) => {
        localStorage.setItem('food:day', JSON.stringify(day));
        localStorage.setItem('food:goals', JSON.stringify(goals));
      },
      [
        { breakfast: [item('a', 'kfc-au-wicked-wings', 'Wicked Wings')], dinner: [item('b', 'usda-168935', 'Rice, white, long-grain, regular, unenriched, cooked without salt')] },
        { energy_kj: 41840, protein: 1000, carbs: 2000, fat: 10 },
      ],
    );
    await page.goto(url);
    await expect(ready(page)).toBeVisible();
    await expectFits(page);
  });
}

test('goals sit above the meals and the energy estimate fits a 360px phone', async ({ page }) => {
  await page.goto('/day');
  await expectFits(page);
  await page.getByRole('link', { name: 'Set daily goals' }).tap();
  await expect(page.getByRole('heading', { name: 'Daily goals' })).toBeInViewport();
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Weight (kg)').fill('80');
  await page.getByLabel('Activity').selectOption({ label: 'Very hard exercise or a physical job' });
  await page.getByRole('button', { name: 'Use as energy goal' }).tap();
  await expect(page.getByText('Energy goal set to 3,380 kcal')).toBeVisible();
  await expectFits(page);
  await page.getByRole('link', { name: 'My day', exact: true }).tap();
  await expect(page.getByTestId('goal-energy_kj')).toBeInViewport();
  await expectFits(page);
});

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
