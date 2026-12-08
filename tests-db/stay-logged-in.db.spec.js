const { test, expect } = require('@playwright/test');
const { runSql, one, q } = require('./db');
const { PASSWORD, signup, login, newUser, postJson } = require('./helpers');

// Stay logged in: backend/session_boot.php, stay_logged_in.php, login.php, logout.php and signup.php
// against the real test database. A saved login is a hop_stay cookie, so "the session is gone" is
// shown by a browser that has only that cookie and no PHP session.

const session = async (request) => (await request.get('backend/auth/session.php')).json();
const stayApi = (request, on) => postJson(request, 'backend/auth/stay_logged_in.php', { stay_logged_in: on });
const tokenCount = (userId) => Number(one(`SELECT COUNT(*) FROM login_tokens WHERE user_id = ${userId}`)[0]);

// The hop_stay cookie this browser holds, or undefined
async function stayCookie(request) {
  const { cookies } = await request.storageState();
  return cookies.find((c) => c.name === 'hop_stay');
}

// A new browser that holds only this cookie: the PHP session is gone
async function browserWith(playwright, baseURL, cookie) {
  return playwright.request.newContext({ baseURL, storageState: { cookies: cookie ? [cookie] : [], origins: [] } });
}

test('Without the option, logging in saves nothing', async ({ request }) => {
  const { userId } = await newUser(request);
  expect(await stayCookie(request)).toBeUndefined();
  expect(tokenCount(userId)).toBe(0);
});

test('Turning it on in Settings saves it and logs this browser in for 30 days', async ({ request }) => {
  const { userId } = await newUser(request);
  expect(await stayApi(request, true)).toEqual({ status: 200, body: { success: true, stay_logged_in: true } });

  expect(Number(one(`SELECT stay_logged_in FROM settings WHERE user_id = ${userId}`)[0])).toBe(1);
  expect(tokenCount(userId)).toBe(1);
  const cookie = await stayCookie(request);
  expect(cookie).toBeTruthy();
  expect(cookie.expires * 1000 - Date.now()).toBeGreaterThan(29 * 24 * 3600 * 1000);
  expect(cookie.httpOnly).toBe(true);

  const get = await (await request.get('backend/auth/stay_logged_in.php')).json();
  expect(get).toEqual({ logged_in: true, stay_logged_in: true });
});

test('The saved login brings someone back after the session is gone', async ({ request, playwright, baseURL }) => {
  await newUser(request);
  await stayApi(request, true);
  const fresh = await browserWith(playwright, baseURL, await stayCookie(request));
  try {
    expect((await session(fresh)).logged_in).toBe(true);
  } finally {
    await fresh.dispose();
  }
});

test('Without the saved login a closed browser is logged out', async ({ request, playwright, baseURL }) => {
  await newUser(request);
  const fresh = await browserWith(playwright, baseURL, undefined);
  try {
    expect(await session(fresh)).toEqual({ logged_in: false });
  } finally {
    await fresh.dispose();
  }
});

test('The database keeps only a hash of the saved login', async ({ request }) => {
  const { userId } = await newUser(request);
  await stayApi(request, true);
  const [selector, validator] = decodeURIComponent((await stayCookie(request)).value).split(':');
  const [stored] = one(`SELECT token_hash FROM login_tokens WHERE user_id = ${userId}`);
  expect(stored).toMatch(/^[a-f0-9]{64}$/);
  expect(stored).not.toBe(validator);
  expect(selector).toMatch(/^[a-f0-9]{24}$/);
});

test('A wrong secret, an expired login or an unknown login does not log in', async ({ request, playwright, baseURL }) => {
  const { userId } = await newUser(request);
  await stayApi(request, true);
  const cookie = await stayCookie(request);
  const [selector] = decodeURIComponent(cookie.value).split(':');   // PHP url-encodes the ':' in the cookie

  const tampered = await browserWith(playwright, baseURL, { ...cookie, value: selector + ':' + 'a'.repeat(64) });
  const unknown = await browserWith(playwright, baseURL, { ...cookie, value: 'b'.repeat(24) + ':' + 'a'.repeat(64) });
  runSql(`UPDATE login_tokens SET expires_at = NOW() - INTERVAL 1 DAY WHERE user_id = ${userId}`);
  const expired = await browserWith(playwright, baseURL, cookie);
  try {
    expect(await session(tampered)).toEqual({ logged_in: false });
    expect(await session(unknown)).toEqual({ logged_in: false });
    expect(await session(expired)).toEqual({ logged_in: false });
  } finally {
    await tampered.dispose();
    await unknown.dispose();
    await expired.dispose();
  }
});

test('Logging out removes the saved login, so the person stays logged out', async ({ request, playwright, baseURL }) => {
  const { userId } = await newUser(request);
  await stayApi(request, true);
  const cookie = await stayCookie(request);

  expect(await (await request.get('backend/auth/logout.php')).json()).toEqual({ success: true });
  expect(tokenCount(userId)).toBe(0);
  expect(await session(request)).toEqual({ logged_in: false });
  expect(await stayCookie(request)).toBeUndefined();

  const old = await browserWith(playwright, baseURL, cookie);   // a copy of the old cookie no longer works
  try {
    expect(await session(old)).toEqual({ logged_in: false });
  } finally {
    await old.dispose();
  }
});

test('Turning it off ends the saved login on every device', async ({ request, playwright, baseURL }) => {
  const { email, userId } = await newUser(request);
  await stayApi(request, true);
  const phone = await playwright.request.newContext({ baseURL });
  try {
    expect((await login(phone, email, undefined, { stay: true })).success).toBe(true);   // ticking the box on this device saves a login there too
    expect(tokenCount(userId)).toBe(2);
    const phoneCookie = await stayCookie(phone);

    expect(await stayApi(request, false)).toEqual({ status: 200, body: { success: true, stay_logged_in: false } });
    expect(tokenCount(userId)).toBe(0);
    expect(Number(one(`SELECT stay_logged_in FROM settings WHERE user_id = ${userId}`)[0])).toBe(0);

    const afterwards = await browserWith(playwright, baseURL, phoneCookie);
    try {
      expect(await session(afterwards)).toEqual({ logged_in: false });
    } finally {
      await afterwards.dispose();
    }
  } finally {
    await phone.dispose();
  }
});

test('Ticking Stay logged in when signing up turns the option on, but each login still needs the box ticked', async ({ request }) => {
  const { form, body } = await signup(request, { stay_logged_in: 'on' });
  expect(body.success).toBe(true);
  const userId = Number(one(`SELECT user_id FROM users WHERE email = ${q(form.user_email)}`)[0]);
  expect(Number(one(`SELECT stay_logged_in FROM settings WHERE user_id = ${userId}`)[0])).toBe(1);

  expect((await login(request, form.user_email)).success).toBe(true);   // box not ticked: nothing saved on this browser
  expect(await stayCookie(request)).toBeUndefined();
  expect(tokenCount(userId)).toBe(0);

  expect((await login(request, form.user_email, undefined, { stay: true })).success).toBe(true);
  expect(await stayCookie(request)).toBeTruthy();
  expect(tokenCount(userId)).toBe(1);
});

test('Ticking Keep me logged in at login saves the login and turns the option on', async ({ request }) => {
  const { form, body } = await signup(request);
  expect(body.success).toBe(true);
  const userId = Number(one(`SELECT user_id FROM users WHERE email = ${q(form.user_email)}`)[0]);

  expect((await login(request, form.user_email, undefined, { stay: true })).success).toBe(true);
  expect(Number(one(`SELECT stay_logged_in FROM settings WHERE user_id = ${userId}`)[0])).toBe(1);
  expect(await stayCookie(request)).toBeTruthy();
  expect(tokenCount(userId)).toBe(1);
});

test('Logging in without the box ticked ends the saved login on this browser only', async ({ request, playwright, baseURL }) => {
  const { email, userId } = await newUser(request);
  await stayApi(request, true);
  const phone = await playwright.request.newContext({ baseURL });
  try {
    await login(phone, email, undefined, { stay: true });
    expect(tokenCount(userId)).toBe(2);

    expect((await login(request, email)).success).toBe(true);   // this browser logs in again with the box unticked
    expect(await stayCookie(request)).toBeUndefined();
    expect(tokenCount(userId)).toBe(1);                          // the phone keeps its saved login
  } finally {
    await phone.dispose();
  }
});

test('Not ticking it at sign-up saves nothing', async ({ request }) => {
  const { form, body } = await signup(request);
  expect(body.success).toBe(true);
  const userId = Number(one(`SELECT user_id FROM users WHERE email = ${q(form.user_email)}`)[0]);
  expect(one(`SELECT COUNT(*) FROM settings WHERE user_id = ${userId}`)[0]).toBe('0');
});

test('Changing the password logs other devices out, and keeps this one', async ({ request, playwright, baseURL }) => {
  const { email, userId } = await newUser(request);
  await stayApi(request, true);
  const phone = await playwright.request.newContext({ baseURL });
  try {
    await login(phone, email, undefined, { stay: true });
    const phoneCookie = await stayCookie(phone);

    const NEW = 'Another-Pass456!';
    const changed = await postJson(request, 'backend/auth/account.php',
      { action: 'password', current_password: PASSWORD, new_password: NEW, confirm_password: NEW });
    expect(changed.body.success, JSON.stringify(changed.body)).toBe(true);

    expect(tokenCount(userId)).toBe(1);   // only this browser has a saved login again
    const other = await browserWith(playwright, baseURL, phoneCookie);
    try {
      expect(await session(other)).toEqual({ logged_in: false });
    } finally {
      await other.dispose();
    }
    expect(await stayCookie(request)).toBeTruthy();
  } finally {
    await phone.dispose();
  }
});

test('Settings need a login', async ({ request }) => {
  const res = await request.get('backend/auth/stay_logged_in.php');
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({ logged_in: false });
});

test('Only true or false is accepted', async ({ request }) => {
  await newUser(request);
  const bad = await postJson(request, 'backend/auth/stay_logged_in.php', { stay_logged_in: 'yes' });
  expect(bad.status).toBe(422);
});
