const { test, expect } = require('@playwright/test');
const { one } = require('./db');
const { newUser, postJson } = require('./helpers');

// Light / dark mode: backend/auth/theme.php against the real test database.

const getTheme = async (request) => ({ status: (await request.get('backend/auth/theme.php')).status(), body: await (await request.get('backend/auth/theme.php')).json() });
const saved = (userId) => one(`SELECT theme FROM settings WHERE user_id = ${userId}`)[0];

test('Logged out, the theme is not available', async ({ request }) => {
  expect((await request.get('backend/auth/theme.php')).status()).toBe(401);
  expect((await postJson(request, 'backend/auth/theme.php', { theme: 'dark' })).status).toBe(401);
});

test('A new account matches the device until a choice is made', async ({ request }) => {
  await newUser(request);
  expect(await getTheme(request)).toEqual({ status: 200, body: { logged_in: true, theme: 'system' } });
});

test('Choosing dark saves it and brings it back', async ({ request }) => {
  const { userId } = await newUser(request);
  expect(await postJson(request, 'backend/auth/theme.php', { theme: 'dark' })).toEqual({ status: 200, body: { success: true, theme: 'dark' } });
  expect(saved(userId)).toBe('dark');
  expect((await getTheme(request)).body.theme).toBe('dark');

  await postJson(request, 'backend/auth/theme.php', { theme: 'light' });
  expect(saved(userId)).toBe('light');
});

test('Anything but light, dark or system is refused and nothing changes', async ({ request }) => {
  const { userId } = await newUser(request);
  await postJson(request, 'backend/auth/theme.php', { theme: 'dark' });
  for (const bad of ['purple', '', 5, null]) {
    expect((await postJson(request, 'backend/auth/theme.php', { theme: bad })).status).toBe(422);
  }
  expect((await postJson(request, 'backend/auth/theme.php', {})).status).toBe(422);
  expect(saved(userId)).toBe('dark');
});

test('The body must be JSON', async ({ request }) => {
  await newUser(request);
  const response = await request.post('backend/auth/theme.php', { form: { theme: 'dark' } });
  expect(response.status()).toBe(415);
});

test('Each person has their own theme', async ({ request, playwright, baseURL }) => {
  await newUser(request);
  await postJson(request, 'backend/auth/theme.php', { theme: 'dark' });
  const other = await playwright.request.newContext({ baseURL });
  try {
    await newUser(other);
    expect((await getTheme(other)).body.theme).toBe('system');
  } finally {
    await other.dispose();
  }
});
