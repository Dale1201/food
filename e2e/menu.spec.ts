import { expect, test } from '@playwright/test';

test('the fast food list says which menus are official', async ({ page }) => {
  await page.goto('/chains');
  await expect(page.getByRole('link', { name: /Soul Origin/ })).toContainText(/\d+ items · official/);
  await expect(page.getByRole('link', { name: /Hungry Jack's/ })).toContainText(/\d+ items · \d+ official/);
  await expect(page.getByRole('link', { name: /KFC/ })).toContainText(/\d+ items · 3rd-party/);
});

test('each menu item is marked official or 3rd-party', async ({ page }) => {
  await page.goto('/chains?c=hungry-jacks-au');
  await expect(page.getByRole('link', { name: /^Double Cheeseburger/ })).toContainText('official');
  await expect(page.getByRole('link', { name: /^Whopper Jr/ })).toContainText('3rd-party');
});

test('a food page names the source of its macros', async ({ page }) => {
  await page.goto('/food?id=hungry-jacks-au-cheeseburger');
  await expect(page.getByText("Macros from the chain's official nutrition guide.")).toBeVisible();
  await expect(page.getByRole('link', { name: 'Source' })).toHaveAttribute('href', /^https:\/\/www\.hungryjacks\.com\.au\//);
  await page.goto('/food?id=hungry-jacks-au-whopper');
  await expect(page.getByText('Macros from a 3rd-party nutrition database.')).toBeVisible();
});

test.describe('on a 360px phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('a section link jumps to that part of a long menu, clear of the header', async ({ page }) => {
    await page.goto('/chains?c=soul-origin-au');
    const link = page.getByRole('navigation', { name: 'Menu sections' }).getByRole('link', { name: /Wraps/ });
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    await link.tap();
    const heading = page.getByRole('heading', { name: 'Wraps' });
    await expect(heading).toBeInViewport();
    const header = (await page.getByRole('banner').boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
    await expect(page).toHaveURL(/\/chains\?c=soul-origin-au#menu-wraps$/);
  });

  test('opening or reloading a section link shows that section once the menu has loaded', async ({ page }) => {
    await page.goto('/chains?c=soul-origin-au#menu-wraps');
    const heading = page.getByRole('heading', { name: 'Wraps' });
    await expect(heading).toBeInViewport();
    await page.reload();
    await expect(heading).toBeInViewport();
  });

  test('going back to a menu returns to where it was, not to the section', async ({ page }) => {
    await page.goto('/chains?c=soul-origin-au');
    await page.getByRole('navigation', { name: 'Menu sections' }).getByRole('link', { name: /Buns/ }).tap();
    const item = page.getByRole('link', { name: /^Chicken Caesar Salad/ });
    await item.scrollIntoViewIfNeeded();
    await item.click();
    await expect(page.getByRole('heading', { name: 'Chicken Caesar Salad' })).toBeVisible();
    await page.goBack();
    await expect(item).toBeInViewport();
  });
});
