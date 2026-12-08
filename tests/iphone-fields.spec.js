const { test, expect } = require('@playwright/test');

// Fixes for iPhone: the recurring top up date box stays inside its panel,
// and the sign-up tick boxes are big enough to see and tap.

test('The first top up date box stays inside its panel on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route('**/backend/auth/recurring.php', (route) => route.fulfill({ json: {
    logged_in: true, success: true, today: '2026-11-06', balance: 12.5, added_now: 0,
    cards: [{ id: 7, label: 'Visa •••• 4242' }], recurring: null
  } }));
  await page.goto('/frontend/recurring/recurring.html');
  await expect(page.locator('#start-date')).toBeVisible();
  const box = await page.locator('#start-date').boundingBox();
  const panel = await page.locator('#start-date').locator('xpath=ancestor::*[contains(@class,"panel")][1]').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(panel.x);
  expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
  expect(box.height).toBeGreaterThanOrEqual(44);
});

test('The sign-up tick boxes are big, and tapping the text ticks them', async ({ page }) => {
  await page.goto('/frontend/auth/signup.html');
  for (const id of ['#is-student', '#stay-logged-in']) {
    const box = await page.locator(id).boundingBox();
    expect(box.width, id).toBeGreaterThanOrEqual(24);
    expect(box.height, id).toBeGreaterThanOrEqual(24);
  }
  await page.locator('.check-row', { hasText: 'Stay logged in' }).locator('.check-text').click();
  await expect(page.locator('#stay-logged-in')).toBeChecked();
  await page.getByText('Are you a student?').click();
  await expect(page.locator('#is-student')).toBeChecked();
  await page.getByText('Are you a student?').click();
  await expect(page.locator('#is-student')).not.toBeChecked();
});
