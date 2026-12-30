import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const food = (id: string, name: string) => ({ id, name });
const item = { uid: '1', foodId: 'kfc-au-wicked-wings', name: 'Wicked Wings', qty: 2, portion: { label: '100 g', grams: 100 } };
const SAVED = {
  profile: { age: 44, sex: 'female', lifeStage: 'none', diet: 'vegan' },
  goals: { energy_kj: 8368, protein: 120 },
  favourites: [food('usda-171265', 'Milk'), food('kfc-au-wicked-wings', 'Wicked Wings')],
  savedMeals: [{ id: 'm', name: 'Usual lunch', items: [item] }],
  customFoods: [{ id: 'custom-1', name: 'Muesli bar', basis: '100', serving: { amount: 40, unit: 'g' }, energy: { amount: 1700, unit: 'kJ' }, nutrients: { protein: 8, sugars: 0 } }],
  day: { breakfast: [], lunch: [item], dinner: [], snacks: [] },
  appearance: 'dark',
};

const stored = (page: Page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('food:'))));

const seed = async (page: Page, saved: Record<string, unknown>) => {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    Object.entries(s).forEach(([k, v]) => localStorage.setItem(`food:${k}`, JSON.stringify(v)));
  }, saved);
  await page.goto('/profile');
  await expect(page.getByLabel('Diet')).toHaveValue((saved.profile as typeof SAVED.profile | undefined)?.diet ?? 'omnivore');
};

const choose = async (page: Page, text: string, name = 'nutri-backup-2026-12-30.json') => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore a backup' }).click()]);
  await chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
};

const backupOf = (data: unknown, version = 1) => JSON.stringify({ format: 'nutri-backup', version, savedAt: '2026-12-30T03:15:00Z', data });

test('save a backup, clear the browser, then restore it', async ({ page }) => {
  await seed(page, SAVED);
  const before = await stored(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^nutri-backup-\d{4}-\d\d-\d\d\.json$/);
  await expect(page.getByTestId('backup').getByRole('status')).toContainText('Check that it is in your downloads');
  const file = await readFile(await download.path(), 'utf8');

  await seed(page, {});
  await choose(page, file, download.suggestedFilename());
  const confirm = page.getByRole('group', { name: 'Replace the data on this device?' });
  await expect(confirm).toContainText('Profile, 2 daily goals, 2 favourites, 1 saved meal, 1 food of your own, 1 food in My day and appearance setting.');
  await expect(confirm).toContainText('Nothing saved.');
  expect(await stored(page)).toEqual({});
  await confirm.getByRole('button', { name: 'Replace my data' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByTestId('backup').getByRole('status')).toContainText('Restored: profile, 2 daily goals');
  await expect(page.getByLabel('Diet')).toHaveValue('vegan');
  await expect(page.getByLabel('Protein (g)')).toHaveValue('120');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await stored(page)).toEqual(before);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Wicked Wings' })).toBeVisible();
});

test('nothing changes until the replacement is confirmed, and Cancel keeps the current data', async ({ page }) => {
  await seed(page, { favourites: [food('usda-171265', 'Milk')], goals: { fat: 50 } });
  const before = await stored(page);
  await choose(page, backupOf({ favourites: SAVED.favourites, profile: SAVED.profile }));
  const confirm = page.getByTestId('restore-confirm');
  await expect(confirm.getByRole('heading')).toBeFocused();
  await expect(confirm).toContainText('1 favourite.');
  await expect(confirm).toContainText('Current data on this device will be replaced.');
  await expect(confirm).toContainText(/left as it is\s*Daily goals, saved meals/);
  expect(await stored(page)).toEqual(before);
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByRole('button', { name: 'Restore a backup' })).toBeFocused();
  expect(await stored(page)).toEqual(before);
});

test('a file that is not a usable backup is refused in plain words', async ({ page }) => {
  await seed(page, SAVED);
  const before = await stored(page);
  for (const [text, message] of [
    ['holiday photos', 'not a Nutri backup'],
    [backupOf(SAVED, 9), 'newer version of Nutri'],
    [backupOf({ favourites: 'gone' }), 'damaged'],
    [backupOf({}), 'nothing in this backup'],
  ]) {
    await choose(page, text);
    await expect(page.getByTestId('backup').getByRole('alert')).toContainText(message);
    await expect(page.getByTestId('restore-confirm')).toBeHidden();
  }
  expect(await stored(page)).toEqual(before);
});

test('a restore that runs out of space says so and keeps the old data', async ({ page }) => {
  await seed(page, { favourites: [food('usda-171265', 'Milk')], profile: SAVED.profile });
  const before = await stored(page);
  await choose(page, backupOf({ profile: { ...SAVED.profile, diet: 'vegetarian' }, favourites: [food('a', 'x'.repeat(6_000_000))] }));
  await page.getByRole('button', { name: 'Replace my data' }).click();
  await expect(page.getByTestId('backup').getByRole('alert')).toContainText('Your data has not changed');
  await expect(page.getByLabel('Diet')).toHaveValue('vegan');
  expect(await stored(page)).toEqual(before);
});

test('with nothing saved there is no empty backup file', async ({ page }) => {
  await seed(page, {});
  await page.getByRole('button', { name: 'Save a backup' }).click();
  await expect(page.getByTestId('backup').getByRole('status')).toHaveText('Nothing is saved on this device yet.');
});

for (const [outcome, message, role] of [
  ['saved', 'Backup saved.', 'status'],
  ['cancelled', '', 'status'],
  ['failed', 'could not be saved', 'alert'],
] as const) {
  test(`in the Android app the file goes through FileSaver, and "${outcome}" is reported as it is`, async ({ page }) => {
    await page.addInitScript((outcome) => {
      const calls: unknown[] = [];
      Object.assign(window, {
        androidBridge: {},
        nativeCalls: calls,
        Capacitor: {
          PluginHeaders: [{ name: 'FileSaver', methods: [{ name: 'save', rtype: 'promise' }] }],
          nativePromise: async (plugin: string, method: string, options: unknown) => {
            calls.push({ plugin, method, options });
            if (outcome === 'failed') throw new Error('Could not write the file');
            return { saved: outcome === 'saved' };
          },
        },
      });
    }, outcome);
    let downloads = 0;
    page.on('download', () => downloads++);
    await seed(page, SAVED);
    const save = page.getByRole('button', { name: 'Save a backup' });
    await save.click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { nativeCalls: unknown[] }).nativeCalls)).toHaveLength(1);
    await expect(save).toBeEnabled();
    const section = page.getByTestId('backup');
    if (message) await expect(section.getByRole(role)).toContainText(message);
    if (outcome !== 'saved') await expect(section.getByRole('status')).toBeEmpty();
    if (outcome !== 'failed') await expect(section.getByRole('alert')).toBeEmpty();
    const [call] = await page.evaluate(() => (window as unknown as { nativeCalls: { method: string; options: { name: string; text: string } }[] }).nativeCalls);
    expect(call).toMatchObject({ plugin: 'FileSaver', method: 'save' });
    expect(JSON.parse(call.options.text).data.profile).toEqual(SAVED.profile);
    expect(downloads).toBe(0);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('the confirmation fits 360px with full-size buttons', async ({ page }) => {
    await seed(page, SAVED);
    await choose(page, backupOf({ ...SAVED, extra: 1 }), `${'nutri-backup'.repeat(8)}.json`);
    await expect(page.getByRole('button', { name: 'Replace my data' })).toBeInViewport({ ratio: 1 });
    const section = page.getByTestId('backup');
    await expect(section).toContainText('Some of this file could not be read');
    for (const button of await section.getByRole('button').all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    const { x, width } = (await page.getByTestId('restore-confirm').boundingBox())!;
    expect(x + width).toBeLessThanOrEqual(360);
  });
});
