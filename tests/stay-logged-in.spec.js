const { test, expect } = require('@playwright/test');

// Stay logged in: a checkbox when an account is made, and an option in Settings.
// The PHP backend is faked with page.route (the test server doesn't run PHP).

// ---------- Sign up ----------

async function signUp(page, { stay }) {
  const sent = [];
  await page.route('**/backend/auth/signup.php', (route) => {
    sent.push(route.request().postData() || '');
    return route.fulfill({ json: { success: true, message: 'Account created successfully.' } });
  });
  await page.goto('/frontend/auth/signup.html');
  await page.fill('#first-name', 'Test');
  await page.fill('#last-name', 'User');
  await page.fill('#phone-number', '+353 85 123 4567');
  await page.fill('#dob', '1990-05-05');
  await page.selectOption('#nationality', { index: 1 });
  await page.fill('#signup-email', 'new@example.com');
  await page.fill('#signup-password', 'Secret123!');
  await page.fill('#confirm-password', 'Secret123!');
  if (stay) await page.getByLabel('Stay logged in').check();
  await page.getByRole('button', { name: 'Create Account' }).first().click();
  await page.locator('#modal-action-btn').click();
  await page.waitForURL('**/frontend/auth/index.html');
  return sent;
}

test('Sign up has a Stay logged in checkbox, off to begin with', async ({ page }) => {
  await page.goto('/frontend/auth/signup.html');
  const box = page.getByLabel('Stay logged in');
  await expect(box).toBeVisible();
  await expect(box).not.toBeChecked();
  await expect(page.locator('#stay-logged-in-help')).toContainText('30 days');
});

test('Ticking it sends the choice with the new account', async ({ page }) => {
  const sent = await signUp(page, { stay: true });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('name="stay_logged_in"');
});

test('Left unticked, nothing about it is sent', async ({ page }) => {
  const sent = await signUp(page, { stay: false });
  expect(sent).toHaveLength(1);
  expect(sent[0]).not.toContain('stay_logged_in');
});

// ---------- Settings ----------

async function openSettings(page, { stay = false, saveStatus = 200, saveReply } = {}) {
  const saved = [];
  await page.route('**/backend/auth/session.php', r => r.fulfill({ json: {
    logged_in: true, f_name: 'Test', l_name: 'User', email: 'test@example.com', card_type: 'Student',
    card_number: '12345678', card_status: 'active', wallet_balance: 10 } }));
  await page.route('**/backend/auth/topup.php', r => r.fulfill({ json: { logged_in: true, mode: 'mock', balance: 10, cards: [] } }));
  await page.route('**/backend/auth/user_settings.php', r => r.fulfill({ json: { logged_in: true, success: true } }));
  await page.route('**/backend/auth/stay_logged_in.php', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { logged_in: true, stay_logged_in: stay } });
    saved.push(route.request().postDataJSON());
    return route.fulfill({ status: saveStatus, json: saveReply || { success: true, stay_logged_in: saved[saved.length - 1].stay_logged_in } });
  });
  await page.goto('/frontend/setting/setting.html');
  return saved;
}

const stayBox = page => page.getByRole('checkbox', { name: /Keep me logged in/ });

test('Settings shows the option, off by default', async ({ page }) => {
  await openSettings(page);
  await expect(page.getByRole('heading', { name: 'Stay logged in' })).toBeVisible();
  await expect(stayBox(page)).toBeEnabled();
  await expect(stayBox(page)).not.toBeChecked();
});

test('Settings shows it on when it was chosen', async ({ page }) => {
  await openSettings(page, { stay: true });
  await expect(stayBox(page)).toBeChecked();
});

test('Turning it on saves it', async ({ page }) => {
  const saved = await openSettings(page);
  await stayBox(page).check();
  await expect(page.locator('#stay-message')).toContainText('30 days');
  expect(saved).toEqual([{ stay_logged_in: true }]);
  await expect(stayBox(page)).toBeChecked();
});

test('Turning it off saves that', async ({ page }) => {
  const saved = await openSettings(page, { stay: true });
  await stayBox(page).uncheck();
  await expect(page.locator('#stay-message')).toContainText('log in again');
  expect(saved).toEqual([{ stay_logged_in: false }]);
});

test('If it could not be saved, the box goes back and says so', async ({ page }) => {
  await openSettings(page, { saveStatus: 500, saveReply: { error: 'nope' } });
  await stayBox(page).check();
  await expect(page.locator('#stay-message')).toContainText("couldn't be saved");
  await expect(page.locator('#stay-message')).toHaveClass(/err/);
  await expect(stayBox(page)).not.toBeChecked();
  await expect(stayBox(page)).toBeEnabled();
});

test('Searching Settings finds it', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('searchbox', { name: 'Search settings' }).fill('remember');
  await page.locator('#settings-search-results .settings-result').filter({ hasText: 'Stay logged in' }).click();
  await expect(stayBox(page)).toBeFocused();
});
