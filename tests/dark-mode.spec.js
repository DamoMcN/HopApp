const { test, expect } = require('@playwright/test');

// Light / dark mode: shared/js/theme.js and shared/css/dark.css on every page, and the Appearance tab
// in Settings > Customise app (frontend/setting/appearance.js).
// The PHP backend is faked with page.route (the test server doesn't run PHP).

const html = page => page.locator('html');

// Pages that need a logged-in person: the backend answers with a plain "logged in" reply
async function fakeBackend(page, { theme, themeStatus = 200, themeSaveStatus = 200 } = {}) {
  const state = { themeGets: 0, themePosts: [] };
  await page.route('**/backend/auth/session.php', route => route.fulfill({ json: {
    logged_in: true, f_name: 'Test', card_type: 'Adult', card_number: '12345678',
    card_status: 'active', card_expiry: '2031-11-30', wallet_balance: 12.5
  } }));
  await page.route('**/backend/auth/transactions.php', route => route.fulfill({ json: { logged_in: true, transactions: [] } }));
  await page.route('**/backend/auth/nav_settings.php', route => route.fulfill({
    json: { logged_in: true, tabs: ['card', 'topup', 'map', 'tickets'], start_page: 'card' }
  }));
  await page.route('**/backend/auth/theme.php', route => {
    if (route.request().method() === 'GET') {
      state.themeGets++;
      if (themeStatus !== 200) return route.fulfill({ status: themeStatus, json: { logged_in: false } });
      return route.fulfill({ json: { logged_in: true, theme: theme || 'system' } });
    }
    state.themePosts.push(route.request().postDataJSON());
    if (themeSaveStatus !== 200) return route.fulfill({ status: themeSaveStatus, json: { error: 'Database error' } });
    return route.fulfill({ json: { success: true, theme: route.request().postDataJSON().theme } });
  });
  return state;
}

// Remembers a choice in this browser before the page opens, like an earlier visit would have
const remember = (page, choice) => page.addInitScript((value) => localStorage.setItem('hop.theme', value), choice);

const background = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// ---------- Which look is shown ----------

test('Dark is shown when it was chosen, from the first paint', async ({ page }) => {
  await fakeBackend(page, { theme: 'dark' });
  await remember(page, 'dark');
  await page.goto('/frontend/card/card.html');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(html(page)).toHaveAttribute('data-theme-choice', 'dark');
  expect(await background(page)).not.toBe('rgb(255, 255, 255)');
});

test('Light is shown when it was chosen, even if the device is dark', async ({ page }) => {
  await fakeBackend(page, { theme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await remember(page, 'light');
  await page.goto('/frontend/card/card.html');
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  expect(await background(page)).toBe('rgb(255, 255, 255)');
});

test('Match my device follows the device, and changes with it', async ({ page }) => {
  await fakeBackend(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/frontend/card/card.html');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(html(page)).toHaveAttribute('data-theme-choice', 'system');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
});

test('Nothing chosen yet means Match my device', async ({ page }) => {
  await fakeBackend(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/frontend/card/card.html');
  await expect(html(page)).toHaveAttribute('data-theme-choice', 'system');
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
});

test('Every page has dark colours, including the log in and sign up pages', async ({ page }) => {
  await fakeBackend(page, { theme: 'dark' });
  await page.route('**/server.arcgisonline.com/**', route => route.abort());
  await remember(page, 'dark');
  const pages = [
    '/frontend/card/card.html', '/frontend/topup/topup.html', '/frontend/tickets/tickets.html',
    '/frontend/map/map.html', '/frontend/setting/setting.html', '/frontend/setting/customise.html',
    '/frontend/support/support.html', '/frontend/recurring/recurring.html'
  ];
  for (const url of pages) {
    await page.goto(url);
    await expect(html(page), url).toHaveAttribute('data-theme', 'dark');
    expect(await background(page), url).not.toBe('rgb(255, 255, 255)');
  }

  await page.unroute('**/backend/auth/session.php');
  await page.route('**/backend/auth/session.php', route => route.fulfill({ status: 401, json: { logged_in: false } }));
  for (const url of ['/frontend/auth/index.html', '/frontend/auth/signup.html']) {
    await page.goto(url);
    await expect(html(page), url).toHaveAttribute('data-theme', 'dark');
    expect(await background(page), url).not.toBe('rgb(255, 255, 255)');
  }
});

test('The ticket QR code stays black on white in dark mode', async ({ page }) => {
  await fakeBackend(page);
  await remember(page, 'dark');
  await page.goto('/frontend/tickets/tickets.html');
  const white = await page.evaluate(() => {
    const box = document.createElement('div');
    box.className = 'qr-box';
    document.body.appendChild(box);
    return getComputedStyle(box).backgroundColor;
  });
  expect(white).toBe('rgb(255, 255, 255)');
});

// ---------- The choice saved with the account ----------

test('A choice saved on the account is used on a device that has not chosen yet', async ({ page }) => {
  const state = await fakeBackend(page, { theme: 'dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/frontend/card/card.html');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('hop.theme'))).toBe('dark');
  expect(state.themeGets).toBe(1);

  await page.goto('/frontend/topup/topup.html');           // the same tab: not asked again
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  expect(state.themeGets).toBe(1);
});

test('The log in and sign up pages never ask the account', async ({ page }) => {
  const state = await fakeBackend(page, { theme: 'dark' });
  await page.route('**/backend/auth/session.php', route => route.fulfill({ status: 401, json: { logged_in: false } }));
  await page.goto('/frontend/auth/index.html');
  await page.goto('/frontend/auth/signup.html');
  expect(state.themeGets).toBe(0);
});

test('Not being logged in keeps whatever this device has', async ({ page }) => {
  await fakeBackend(page, { themeStatus: 401 });
  await remember(page, 'dark');
  await page.goto('/frontend/card/card.html');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
});

// ---------- Customise app > Appearance ----------

test('Appearance is a tab in Customise app, with Light, Dark and Match my device', async ({ page }) => {
  await fakeBackend(page);
  await page.goto('/frontend/setting/customise.html');
  await page.getByRole('tab', { name: 'Appearance' }).click();

  await expect(page.getByRole('tab', { name: 'Appearance' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#look-list .start-option strong')).toHaveText(['Light', 'Dark', 'Match my device']);
  await expect(page.getByRole('radio', { name: /Match my device/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#panel-bar')).toBeHidden();
  await expect(page.locator('#customise-actions')).toBeHidden();   // it saves straight away, so no Save button
});

test('Choosing Dark changes the page at once and saves it to the account', async ({ page }) => {
  const state = await fakeBackend(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/frontend/setting/customise.html');
  await page.getByRole('tab', { name: 'Appearance' }).click();

  await page.getByRole('radio', { name: /^Dark/ }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: /^Dark/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#look-message')).toContainText('Saved');
  expect(state.themePosts).toEqual([{ theme: 'dark' }]);
  expect(await page.evaluate(() => localStorage.getItem('hop.theme'))).toBe('dark');

  await page.getByRole('radio', { name: /^Light/ }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  expect(state.themePosts[1]).toEqual({ theme: 'light' });
});

test('The choice is still there on the next page', async ({ page }) => {
  await fakeBackend(page);
  await page.goto('/frontend/setting/customise.html');
  await page.getByRole('tab', { name: 'Appearance' }).click();
  await page.getByRole('radio', { name: /^Dark/ }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');

  await page.goto('/frontend/card/card.html');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
});

test('If saving fails the page still changes, and it says so', async ({ page }) => {
  await fakeBackend(page, { themeSaveStatus: 500 });
  await page.goto('/frontend/setting/customise.html');
  await page.getByRole('tab', { name: 'Appearance' }).click();
  await page.getByRole('radio', { name: /^Dark/ }).click();

  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#look-message')).toContainText("couldn't be saved");
});

test('The Appearance tab shows the choice saved on the account', async ({ page }) => {
  await fakeBackend(page, { theme: 'dark' });
  await page.goto('/frontend/setting/customise.html');
  await page.getByRole('tab', { name: 'Appearance' }).click();
  await expect(page.getByRole('radio', { name: /^Dark/ })).toHaveAttribute('aria-checked', 'true');
});

test('The arrow keys move between the options, and the tabs', async ({ page }) => {
  const state = await fakeBackend(page);
  await page.goto('/frontend/setting/customise.html');
  await page.getByRole('tab', { name: 'Start page' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Appearance' })).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('radio', { name: /Match my device/ }).focus();
  await page.keyboard.press('ArrowUp');                    // Match my device -> Dark
  await expect(html(page)).toHaveAttribute('data-theme-choice', 'dark');
  expect(state.themePosts).toEqual([{ theme: 'dark' }]);
});

test('Settings can be found by searching for dark mode', async ({ page }) => {
  await fakeBackend(page);
  await page.route('**/backend/auth/topup.php', r => r.fulfill({ json: { logged_in: true, mode: 'mock', balance: 10, cards: [] } }));
  await page.route('**/backend/auth/user_settings.php', r => r.fulfill({ json: { logged_in: true, success: true } }));
  await page.goto('/frontend/setting/setting.html');
  await page.getByRole('searchbox', { name: 'Search settings' }).fill('dark');
  const result = page.locator('#settings-search-results .settings-result').first();
  await expect(result).toContainText('Dark mode and light mode');
  await result.click();
  await expect(page).toHaveURL(/customise\.html$/);
});
