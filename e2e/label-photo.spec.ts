import { expect, test, type Page } from '@playwright/test';

const ROWS = [
  ['Energy', '357 kJ', '1428 kJ'],
  ['Protein', '6.48 g', '25.9 g'],
  ['Fat, total', '6.38 g', '25.5 g'],
  ['- saturated', '4.25 g', '17.0 g'],
  ['Carbohydrate', '0.55 g', '2.2 g'],
  ['- sugars', '&lt;0.1 g', '&lt;0.1 g'],
  ['Sodium', '144 mg', '574 mg'],
];

/** Draws a packet label and photographs it at an angle. */
async function takePhoto(page: Page, { rows = ROWS, turn = 0 } = {}): Promise<Buffer> {
  const label = await page.context().newPage();
  await label.setViewportSize({ width: 1100, height: 1100 });
  await label.setContent(`
    <body style="margin:0;height:1100px;display:grid;place-items:center;background:#7a6a58">
      <div style="transform:rotate(${turn}deg);background:#fdf6e3;padding:30px;font:30px Arial">
        <b>NUTRITION INFORMATION</b><br>Servings per package: 40<br>Serving size: 25 g
        <table cellpadding="6" style="margin-top:12px;border-top:3px solid">
          <tr><td width="240"><td width="200">Per serving<td>Per 100 g
          ${rows.map((r) => `<tr>${r.map((c) => `<td>${c}`).join('')}`).join('')}
        </table>
      </div>`);
  const photo = await label.screenshot({ type: 'jpeg', quality: 85 });
  await label.close();
  return photo;
}

const choose = (page: Page, buffer: Buffer, name = 'label.jpg') => page.getByLabel('Label photo', { exact: true }).setInputFiles({ name, mimeType: 'image/jpeg', buffer });
const amount = (page: Page, name: string) => page.getByTestId('label-panel').getByLabel(name);
const status = (page: Page) => page.getByTestId('label-photo').getByRole('status');

test('a tilted photo fills in the form, on this device only, and the food can be saved', async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(baseURL!)) elsewhere.push(r.url());
  });
  await page.goto('/custom?name=Pizza cheese');
  await choose(page, await takePhoto(page, { turn: 6 }));
  await expect(status(page)).toContainText('Filled in from the photo');
  await expect(page.getByLabel('Name')).toHaveValue('Pizza cheese');
  await expect(page.getByLabel('Serving size')).toHaveValue('25');
  await expect(amount(page, 'Energy (kJ)')).toHaveValue('1428');
  await expect(amount(page, 'Protein (g)')).toHaveValue('25.9');
  await expect(amount(page, 'Fat, total (g)')).toHaveValue('25.5');
  await expect(amount(page, 'Saturated (g)')).toHaveValue('17');
  await expect(amount(page, 'Carbohydrate (g)')).toHaveValue('2.2');
  await expect(amount(page, 'Sodium (mg)')).toHaveValue('574');

  const sugars = amount(page, 'Sugars (g)');
  await expect(sugars).toHaveValue('0.1');
  await expect(sugars).toHaveAccessibleDescription('The label says less than 0.1.');
  await sugars.fill('0');
  await expect(page.getByText('The label says less than 0.1.')).toHaveCount(0);

  await page.getByRole('button', { name: 'Save food' }).click();
  await expect(page.getByRole('heading', { name: 'Pizza cheese' })).toBeVisible();
  await expect(page.getByTestId('kcal')).toHaveText('85');
  expect(elsewhere).toEqual([]);
});

for (const turn of [90, 180, 270]) {
  test(`a photo turned ${turn} degrees is read, and what is missing from it is named`, async ({ page }) => {
    await page.goto('/custom');
    await choose(page, await takePhoto(page, { turn, rows: ROWS.filter(([name]) => name !== 'Protein') }));
    await expect(status(page)).toContainText('Not found in the photo: protein.');
    await expect(amount(page, 'Protein (g)')).toHaveValue('');
    await expect(amount(page, 'Sodium (mg)')).toHaveValue('574');
  });
}

test('a name typed while the photo is read stays, and so do lines the photo does not have', async ({ page }) => {
  await page.goto('/custom');
  await page.getByLabel('Add another nutrient').selectOption({ label: 'Fibre' });
  await amount(page, 'Fibre (g)').fill('2');
  await choose(page, await takePhoto(page));
  await page.getByLabel('Name').fill('Typed meanwhile');
  await expect(status(page)).toContainText('Filled in from the photo');
  await expect(page.getByLabel('Name')).toHaveValue('Typed meanwhile');
  await expect(amount(page, 'Fibre (g)')).toHaveValue('2');
  await expect(amount(page, 'Energy (kJ)')).toHaveValue('1428');
});

test('a screenshot can be pasted', async ({ page }) => {
  await page.goto('/custom');
  const photo = await takePhoto(page);
  await page.evaluate((base64) => {
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], 'shot.jpg', { type: 'image/jpeg' }));
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, photo.toString('base64'));
  await expect(amount(page, 'Energy (kJ)')).toHaveValue('1428');
});

test('says why a photo did not work, and keeps what was typed', async ({ page }) => {
  await page.goto('/custom');
  await amount(page, 'Protein (g)').fill('7.5');
  const alert = page.getByTestId('label-photo').getByRole('alert');
  await choose(page, await takePhoto(page, { rows: [] }));
  await expect(alert).toContainText('No nutrition panel could be read');
  await choose(page, Buffer.from('not a photo'));
  await expect(alert).toContainText('could not be opened as a photo');
  await expect(amount(page, 'Protein (g)')).toHaveValue('7.5');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('the camera is offered and the filled form fits the screen', async ({ page }) => {
    await page.goto('/custom');
    await expect(page.getByRole('button', { name: 'Take a photo' })).toBeVisible();
    await choose(page, await takePhoto(page));
    await expect(status(page)).toContainText('Filled in from the photo');
    await page.getByRole('button', { name: 'Make the photo larger' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });
});
