import { expect, test, type Page } from '@playwright/test';

const item = (foodId: string, name: string, grams = 100) => ({ uid: foodId, foodId, name, qty: 1, portion: { label: `${grams} g`, grams } });
const wings = item('kfc-au-wicked-wings', 'Wicked Wings');

const seed = async (page: Page, saved: Record<string, unknown>) => {
  await page.goto('/');
  await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(`food:${k}`, JSON.stringify(v))), saved);
};

const enter = async (page: Page, label: string, value: string) => {
  await page.getByLabel(label).fill(value);
  await page.getByLabel(label).blur();
};

test('set goals in Profile, then compare the day with them', async ({ page }) => {
  await page.goto('/day');
  await page.getByRole('link', { name: 'Set daily goals' }).click();
  await enter(page, 'Energy (kcal)', '2000');
  await expect(page.getByTestId('energy-goal-kj')).toHaveText('8,368 kJ');
  await enter(page, 'Fat (g)', '15');
  await page.goto('/day');
  const goals = page.getByTestId('day-goals');
  await expect(goals.getByRole('listitem')).toHaveCount(2);
  await expect(goals.getByTestId('goal-energy_kj')).toContainText('0 of 2,000 kcal');
  await expect(goals.getByTestId('goal-energy_kj')).toContainText('2,000 kcal left');

  await page.getByLabel('Add food to Lunch').fill('wicked wings');
  await page.getByRole('button', { name: /Wicked Wings/ }).first().click();
  await page.getByLabel('Portion of Wicked Wings').selectOption('g|1');
  await enter(page, 'Quantity of Wicked Wings', '100');
  // 100 g has 1442.1 kJ (344.7 kcal) and 20.5 g of fat.
  await expect(goals.getByTestId('goal-energy_kj')).toContainText('345 of 2,000 kcal');
  await expect(goals.getByTestId('goal-energy_kj')).toContainText('1,655 kcal left');
  await expect(goals.getByTestId('goal-fat')).toContainText('21 of 15 g');
  await expect(goals.getByTestId('goal-fat')).toContainText('6 g over');
});

test('emptying a goal clears it, and an invalid entry keeps it', async ({ page }) => {
  await page.goto('/profile');
  const protein = page.getByLabel('Protein (g)');
  await enter(page, 'Protein (g)', '120');
  for (const bad of ['abc', '0', '-5']) {
    await enter(page, 'Protein (g)', bad);
    await expect(protein).toHaveValue('120');
  }
  await page.reload();
  await expect(protein).toHaveValue('120');
  await enter(page, 'Protein (g)', '');
  await page.reload();
  await expect(protein).toHaveValue('');
  await page.goto('/day');
  await expect(page.getByRole('link', { name: 'Set daily goals' })).toBeVisible();
});

test('corrupt stored goals are ignored', async ({ page }) => {
  await seed(page, { goals: { energy_kj: 0, protein: 'lots', carbs: -1, fat: 70 } });
  await page.goto('/day');
  await expect(page.getByTestId('day-goals').getByRole('listitem')).toHaveCount(1);
  await expect(page.getByTestId('goal-fat')).toContainText('70 g left');
});

test('a food that is gone makes the amounts left a limit', async ({ page }) => {
  await seed(page, { goals: { energy_kj: 8368, fat: 15 }, day: { breakfast: [item('gone-food', 'Old food')], lunch: [wings] } });
  await page.goto('/day');
  await expect(page.getByTestId('goal-energy_kj')).toContainText('≥ 345 of 2,000 kcal');
  await expect(page.getByTestId('goal-energy_kj')).toContainText('up to 1,655 kcal left');
  await expect(page.getByTestId('goal-fat')).toContainText('at least 6 g over');
  await page.getByRole('button', { name: 'Remove Wicked Wings' }).click();
  await expect(page.getByTestId('goal-energy_kj')).toContainText('- of 2,000 kcal');
  await expect(page.getByTestId('goal-energy_kj')).toContainText('no data');
});

test('the energy estimate becomes the goal only when asked, and the body details are not saved', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByRole('button', { name: 'Use as energy goal' })).toHaveCount(0);
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Weight (kg)').fill('8');
  await expect(page.getByTestId('energy-estimate')).toHaveText('');
  await page.getByLabel('Activity').selectOption({ label: 'Moderate exercise, 3-5 days a week' });
  await expect(page.getByTestId('energy-estimate')).toHaveText('Height must be 100-250 cm and weight 30-300 kg.');
  await page.getByLabel('Weight (kg)').fill('80');
  await expect(page.getByTestId('energy-estimate')).toContainText('About 2,760 kcal');
  await expect(page.getByLabel('Energy (kcal)')).toHaveValue('');
  await page.getByRole('button', { name: 'Use as energy goal' }).click();
  await expect(page.getByLabel('Energy (kcal)')).toHaveValue('2760');
  await page.reload();
  await expect(page.getByLabel('Energy (kcal)')).toHaveValue('2760');
  await expect(page.getByLabel('Height (cm)')).toHaveValue('');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['food:goals']);
});

test('no energy estimate under 18, in pregnancy or while breastfeeding', async ({ page }) => {
  await page.goto('/profile');
  await enter(page, 'Age', '17');
  await expect(page.getByText('not offered to under-18s')).toBeVisible();
  await expect(page.getByLabel('Height (cm)')).toHaveCount(0);
  await enter(page, 'Age', '30');
  await expect(page.getByLabel('Height (cm)')).toBeVisible();
  await page.getByLabel('Sex').selectOption('female');
  for (const [stage, reason] of [['pregnant', 'during pregnancy'], ['breastfeeding', 'while breastfeeding']]) {
    await page.getByLabel('Life stage').selectOption(stage);
    await expect(page.getByText(reason)).toBeVisible();
    await expect(page.getByLabel('Height (cm)')).toHaveCount(0);
  }
});

test('missing food data at the goal does not claim nothing is left', async ({ page }) => {
  await seed(page, { goals: { energy_kj: 1443 }, day: { breakfast: [item('gone-food', 'Old food')], lunch: [wings] } });
  await page.goto('/day');
  await expect(page.getByTestId('goal-energy_kj')).toContainText('goal reached or over');
});

test('a failed data load is not reported as foods without data', async ({ page }) => {
  await seed(page, { goals: { fat: 15 }, day: { lunch: [wings] } });
  await page.route('**/food.db', (route) => route.abort());
  await page.goto('/day');
  await expect(page.getByText("Couldn't load food details")).toBeVisible();
  await expect(page.getByTestId('goal-fat')).toContainText('- of 15 g');
  await expect(page.getByTestId('goal-fat')).not.toContainText('no data');
});
