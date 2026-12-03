const { test, expect } = require('@playwright/test');
const { one } = require('./db');
const { newUser, postJson } = require('./helpers');

// Favourite routes and stops: backend/auth/favourites.php against the real test database.

const URL = 'backend/auth/favourites.php';
const add = (request, type, itemId, label) => postJson(request, URL, { action: 'add', type, item_id: itemId, label });
const remove = (request, type, itemId) => postJson(request, URL, { action: 'remove', type, item_id: itemId });
const list = async (request) => (await request.get(URL)).json();
const rowCount = (userId) => Number(one(`SELECT COUNT(*) FROM favourites WHERE user_id = ${userId}`)[0]);

test('Logging in is needed to see or change favourites', async ({ request }) => {
  const get = await request.get(URL);
  expect(get.status()).toBe(401);
  expect(await get.json()).toEqual({ logged_in: false });
  expect((await add(request, 'route', '2_401_c_a', '401')).status).toBe(401);
});

test('A new account has no favourites', async ({ request }) => {
  await newUser(request);
  expect(await list(request)).toEqual({ logged_in: true, success: true, favourites: [] });
});

test('A saved route and stop come back newest first, with their names', async ({ request }) => {
  const { userId } = await newUser(request);
  expect((await add(request, 'route', '2_401_c_a', '401 Salthill - Eyre Square')).body.success).toBe(true);
  const { status, body } = await add(request, 'stop', '8460B525641', 'Eyre Square');

  expect(status).toBe(200);
  expect(body.favourites).toEqual([
    { type: 'stop', item_id: '8460B525641', label: 'Eyre Square' },
    { type: 'route', item_id: '2_401_c_a', label: '401 Salthill - Eyre Square' }
  ]);
  expect((await list(request)).favourites).toEqual(body.favourites);
  expect(rowCount(userId)).toBe(2);
});

test('Saving the same route twice keeps one copy and refreshes its name', async ({ request }) => {
  const { userId } = await newUser(request);
  await add(request, 'route', 'r1', 'Old name');
  const { body } = await add(request, 'route', 'r1', 'New name');

  expect(rowCount(userId)).toBe(1);
  expect(body.favourites).toEqual([{ type: 'route', item_id: 'r1', label: 'New name' }]);
});

test('A route and a stop can share an id without clashing', async ({ request }) => {
  const { userId } = await newUser(request);
  await add(request, 'route', 'same', 'A route');
  await add(request, 'stop', 'same', 'A stop');
  expect(rowCount(userId)).toBe(2);
});

test('Removing a favourite deletes it and leaves the others', async ({ request }) => {
  const { userId } = await newUser(request);
  await add(request, 'route', 'r1', 'One');
  await add(request, 'route', 'r2', 'Two');

  const { body } = await remove(request, 'route', 'r1');
  expect(body.favourites).toEqual([{ type: 'route', item_id: 'r2', label: 'Two' }]);
  expect(rowCount(userId)).toBe(1);
  expect((await remove(request, 'route', 'r1')).body.success).toBe(true);   // removing it again is harmless
});

test('Without a name the label falls back to the id', async ({ request }) => {
  await newUser(request);
  const { body } = await add(request, 'route', '2_401_c_a', '   ');
  expect(body.favourites[0].label).toBe('Route 2_401_c_a');
});

test('Each person only sees their own favourites', async ({ request, playwright, baseURL }) => {
  await newUser(request);
  await add(request, 'route', 'mine', 'Mine');

  const other = await playwright.request.newContext({ baseURL });
  try {
    await newUser(other);
    expect((await list(other)).favourites).toEqual([]);
    await add(other, 'route', 'theirs', 'Theirs');
    expect((await list(request)).favourites.map(f => f.item_id)).toEqual(['mine']);
  } finally {
    await other.dispose();
  }
});

test('Bad requests are refused and save nothing', async ({ request }) => {
  const { userId } = await newUser(request);
  expect((await postJson(request, URL, { action: 'add', type: 'bus', item_id: 'x', label: 'x' })).status).toBe(400);
  expect((await postJson(request, URL, { action: 'add', type: 'route', item_id: '', label: 'x' })).status).toBe(400);
  expect((await postJson(request, URL, { action: 'add', type: 'route', item_id: 'x'.repeat(256), label: 'x' })).status).toBe(400);
  expect((await postJson(request, URL, { action: 'explode', type: 'route', item_id: 'x' })).status).toBe(400);

  const form = await request.post(URL, { form: { action: 'add', type: 'route', item_id: 'x' } });   // not JSON
  expect(form.status()).toBe(415);
  expect(rowCount(userId)).toBe(0);
});
