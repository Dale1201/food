import { expect, test, type Page } from '@playwright/test';

const conditions = (page: Page) => page.getByTestId('finder-conditions').getByRole('listitem');
const results = (page: Page) => page.getByTestId('finder-results').locator(':scope > li');
const amount = (page: Page, n: number) => page.getByLabel(`Condition ${n} amount`);

test('build a list high in iron, with enough protein and little sodium', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g');
  const before = await results(page).allInnerTexts();
  await page.getByRole('button', { name: 'Add a condition' }).click();
  await expect(page.getByLabel('Condition 1 nutrient')).toHaveValue('protein');
  await expect(page.getByLabel('Condition 1 direction')).toHaveValue('min');
  await expect(amount(page, 1)).toHaveValue('5.5');
  await page.getByRole('button', { name: 'Add another condition' }).click();
  await expect(page.getByLabel('Condition 2 nutrient')).toHaveValue('sodium');
  await expect(page.getByLabel('Condition 2 direction')).toHaveValue('max');
  await amount(page, 1).fill('20');
  await amount(page, 1).press('Enter');
  await amount(page, 2).fill('60');
  await amount(page, 2).press('Enter');
  await expect(page).toHaveURL(/c=protein-min-20\+sodium-max-60$/);

  await expect(results(page).first().getByTestId('finder-met')).toHaveText(/^Protein [\d.]+ g.*Sodium [\d.]+ mg/);
  await expect(async () => {
    for (const text of await page.getByTestId('finder-met').allInnerTexts()) {
      const [, protein, sodium] = text.match(/Protein ([\d.]+) g[\s\S]*Sodium ([\d.]+) mg/)!;
      expect(Number(protein)).toBeGreaterThanOrEqual(20);
      expect(Number(sodium)).toBeLessThanOrEqual(60);
    }
  }).toPass();
  expect(await results(page).allInnerTexts()).not.toEqual(before);

  await page.reload();
  await expect(conditions(page)).toHaveCount(2);
  await results(page).first().getByRole('link').click();
  await expect(page.getByTestId('micros-mineral')).toBeVisible();
  await page.goBack();
  await expect(amount(page, 2)).toHaveValue('60');
});

test('typing never empties the list, and an unusable amount keeps the last good one', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&c=protein-min-5');
  for (const bad of ['', 'abc', '0', '-3']) {
    await amount(page, 1).fill(bad);
    await expect(results(page)).toHaveCount(50);
    await amount(page, 1).blur();
    await expect(amount(page, 1)).toHaveValue('5');
  }
  await expect(page).toHaveURL(/c=protein-min-5$/);
});

test('an amount still being typed survives pressing another control', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&c=protein-min-5+sodium-max-120');
  await amount(page, 1).fill('12');
  await page.getByRole('button', { name: 'Remove condition 2, sodium' }).click();
  await expect(page).toHaveURL(/c=protein-min-12$/);
  await expect(page.getByRole('button', { name: 'Add another condition' })).toBeFocused();
  await amount(page, 1).fill('15');
  await page.getByRole('group', { name: 'Sort by' }).getByText('Health score').click();
  await expect(page).toHaveURL(/c=protein-min-15&s=score$/);
});

test('a committed amount never flashes back to the old one', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&c=protein-min-5');
  await amount(page, 1).fill('12');
  const seen = await amount(page, 1).evaluate(async (el: HTMLInputElement) => {
    el.blur();
    const values: string[] = [];
    for (let i = 0; i < 20; i++) {
      await new Promise(requestAnimationFrame);
      values.push(el.value);
    }
    return [...new Set(values)];
  });
  expect(seen).toEqual(['12']);
});

test('energy is typed in kcal and compared per 100 g in a list per 100 kcal', async ({ page }) => {
  await page.goto('/finder?n=iron&c=energy_kj-max-836.8');
  await expect(page.getByLabel('Condition 1 amount in kcal')).toHaveValue('200');
  await amount(page, 1).fill('60');
  await amount(page, 1).press('Enter');
  await expect(page.getByTestId('finder-met').first()).toHaveText(/^Energy [\d.]+ kcal per 100 g$/);
  await expect(async () => {
    for (const text of await page.getByTestId('finder-met').allInnerTexts()) expect(Number(text.match(/[\d.]+/)![0])).toBeLessThanOrEqual(60);
  }).toPass();
});

test('changing the nutrient starts from its own usual direction and amount', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&c=protein-min-20');
  await page.getByLabel('Condition 1 nutrient').selectOption('sat_fat');
  await expect(page.getByLabel('Condition 1 direction')).toHaveValue('max');
  await expect(amount(page, 1)).toHaveValue('2.4');
  await page.getByLabel('Condition 1 direction').selectOption('min');
  await expect(page).toHaveURL(/c=sat_fat-min-2.4$/);
});

test('at most four conditions', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g');
  await page.getByRole('button', { name: 'Add a condition' }).click();
  for (let n = 2; n <= 4; n++) await page.getByRole('button', { name: 'Add another condition' }).click();
  await expect(conditions(page)).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Up to 4 conditions' })).toBeDisabled();
});

test('a broken link keeps its good conditions', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&c=protein-min-5+gold-min-1+sodium-max+sodium-max-lots');
  await expect(conditions(page)).toHaveCount(1);
  await expect(results(page)).toHaveCount(50);
});

test('estimated values that meet a condition are marked', async ({ page }) => {
  await page.goto('/finder?n=protein&b=serve&k=fast_food&c=iron-min-1');
  await expect(results(page).first().getByTestId('finder-met')).toHaveText(/^Iron [\d.]+ mg\s*estimated$/);
});

test('the overall list takes conditions and a basis for them', async ({ page }) => {
  await page.goto('/finder?n=overall');
  await page.getByRole('button', { name: 'Add a condition' }).click();
  await page.getByLabel('Basis').selectOption('100g');
  await expect(page.getByTestId('finder-met').first()).toContainText('per 100 g');
});

test('an empty list says which condition to loosen, and one press fixes it', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&c=protein-min-5+water-min-101');
  const empty = page.getByTestId('finder-empty');
  await expect(empty).toContainText('No foods match all of these filters');
  await empty.getByRole('button', { name: 'Remove "at least 101 g water" (50+ foods)' }).click();
  await expect(results(page)).toHaveCount(50);
  await expect(page).toHaveURL(/c=protein-min-5$/);
});

test('a suggestion keeps an amount committed by the same press', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&k=ingredient&c=protein-min-5+water-min-101');
  const remove = page.getByRole('button', { name: 'Remove "at least 101 g water"' });
  await expect(remove).toBeVisible();
  await amount(page, 1).fill('6');
  await remove.evaluate((button) => {
    (document.activeElement as HTMLElement).blur();
    (button as HTMLElement).click();
  });
  await expect(page).toHaveURL(/c=protein-min-6$/);
  await expect(amount(page, 1)).toHaveValue('6');
});

test('removing a condition while its amount is being typed leaves the next one as it was', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g&c=protein-min-5+sodium-max-60');
  await amount(page, 1).fill('7');
  const seen = await page.getByRole('button', { name: /^Remove condition 1/ }).evaluate(async (button) => {
    (document.activeElement as HTMLElement).blur();
    (button as HTMLElement).click();
    const states: string[] = [];
    for (let i = 0; i < 30; i++) {
      await new Promise(requestAnimationFrame);
      states.push([...document.querySelectorAll<HTMLElement>('[data-testid="finder-conditions"] li')].map((li) => `${li.querySelector('select')!.value} ${li.querySelector('input')!.value}`).join());
    }
    return states;
  });
  expect(seen.at(-1)).toBe('sodium 60');
  expect(seen).not.toContain('sodium 7');
});

test('four long conditions fit a 360px phone with finger-sized controls', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const url of [
    '/finder?n=protein&b=serve&r=all&c=retinol-max-30000+lc_omega3-min-0.1+omega6-min-0.1+energy_kj-max-9000',
    '/finder?n=protein&k=fast_food&c=pantothenic-min-0.001+omega6-min-0.001+energy_kj-max-9000+sodium-max-9000',
    '/finder?n=overall&b=serve&c=retinol-max-30000+energy_kj-max-9000',
    '/finder?n=iron&b=100g&c=retinol-min-90000+lc_omega3-min-90000+omega6-min-90000',
  ]) {
    await page.goto(url);
    await expect(page.getByTestId('finder-met').first().or(page.getByTestId('finder-empty'))).toBeVisible();
    const problems = await page.evaluate(() => {
      const wide = [...document.querySelectorAll('main *')].filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5 && !el.closest('.sr-only'));
      const short = [...document.querySelectorAll('[data-testid^="finder-"] :is(button, select, input)')].filter((el) => el.getBoundingClientRect().height < 40);
      return [...wide, ...short].map((el) => el.outerHTML.slice(0, 200));
    });
    expect(problems, url).toEqual([]);
  }
});

test('showing more keeps the longer list after opening a food, and a new filter starts again', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100g');
  await expect(results(page)).toHaveCount(50);
  const before = await results(page).allInnerTexts();
  const more = page.getByRole('button', { name: 'Show more' });
  await more.click();
  await expect(results(page)).toHaveCount(100);
  expect((await results(page).allInnerTexts()).slice(0, 50)).toEqual(before);
  await more.click();
  await expect(results(page)).toHaveCount(150);

  await results(page).nth(120).getByRole('link').click();
  await expect(page.getByTestId('micros-mineral')).toBeVisible();
  await page.goBack();
  await expect(results(page)).toHaveCount(150);
  await expect(results(page).nth(120)).toBeInViewport();

  await page.getByLabel('Kind').selectOption('dish');
  await expect(results(page)).toHaveCount(50);
});

test('the health score has a mixed view without ranks and a full ranking that only goes down', async ({ page }) => {
  await page.goto('/finder');
  await expect(results(page)).toHaveCount(50);
  await expect(results(page).first()).not.toHaveText(/^1/);
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0);

  await page.getByText('All by score', { exact: true }).click();
  await expect(results(page).first()).toHaveText(/^1/);
  const more = page.getByRole('button', { name: 'Show more' });
  const last = results(page).nth(49);
  await more.scrollIntoViewIfNeeded();
  const place = async () => ({ text: await last.innerText(), top: (await last.boundingBox())!.y });
  const before = await place();
  await more.click();
  await expect(results(page)).toHaveCount(100);
  expect(await place()).toEqual(before);
  const scores = (await results(page).allInnerTexts()).map((text) => Number(text.match(/score (\d+)/)![1]));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});
