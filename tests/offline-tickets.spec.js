const { test, expect } = require('@playwright/test');

// Offline tickets: the last ticket list from the server is kept on the phone, so a ticket and its QR code
// can still be shown on a bus with no signal. ticket.php is faked with page.route.

const PAGE = '/frontend/tickets/tickets.html';
const KEY = 'hop.offlineTickets';
const TIMES = { first: '06:00', last: '23:00', step: 15, days_ahead: 30, valid_minutes: 90, today: '2026-11-19', now: '08:40' };

const TICKET = { id: 7, route: '409 Eyre Square → ATU Galway', travel_at: '2026-11-19 09:30:00', passengers: 1, status: 'active', qr_token: 'abc123abc123abc123abc123abc123ab' };
const USED = { id: 3, route: '401 Salthill → Eyre Square', travel_at: '2026-11-17 08:30:00', passengers: 1, status: 'used', qr_token: null };

const JOURNEY = {
  routeId: 'r1', shortName: '409', longName: 'Eyre Square - An Pháirc Mhór', agency: 'Bus Éireann',
  fromId: 's1', fromName: 'Eyre Square', toId: 's2', toName: 'ATU Galway', stopsBetween: 9
};

function saved(tickets, savedAt = '2026-11-19T08:00:00.000Z') {
  return { saved_at: savedAt, valid_minutes: 90, tickets };
}

// Irish time in November is UTC, so the page's clock and the ticket times line up
async function setClock(page, irishTime) {
  await page.clock.setFixedTime(new Date(irishTime.replace(' ', 'T') + 'Z'));
}

async function serverUp(page, tickets) {
  await page.unrouteAll();
  await page.route('**/backend/auth/ticket.php', (route) => route.fulfill({
    json: { logged_in: true, card_type: 'Adult', card_status: 'active', price: 2, balance: 10, times: TIMES, tickets }
  }));
}

async function serverDown(page) {
  await page.unrouteAll();
  await page.route('**/backend/auth/ticket.php', (route) => route.abort('internetdisconnected'));
}

async function store(page, value) {
  await page.addInitScript(([key, v]) => {
    if (!sessionStorage.getItem('stored')) {   // only before the first load, so the page's own changes stay
      localStorage.setItem(key, typeof v === 'string' ? v : JSON.stringify(v));
      sessionStorage.setItem('stored', '1');
    }
  }, [KEY, value]);
}

const readSaved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY);

test('Tickets from the server are kept on the phone, only what is needed to show them', async ({ page }) => {
  await setClock(page, '2026-11-19 08:40:00');
  await serverUp(page, [{ ...TICKET, purchased_at: '2026-11-18 20:00:00', user_id: 42 }, USED]);
  await page.goto(PAGE);
  await expect(page.locator('#ticket-list .ticket-item')).toHaveCount(1);

  const kept = await readSaved(page);
  expect(kept.valid_minutes).toBe(90);
  expect(kept.tickets).toEqual([TICKET, USED]);
  await expect(page.locator('#offline-note')).toBeHidden();
});

test('A ticket bought now is kept for offline use straight away', async ({ page }) => {
  await setClock(page, '2026-11-19 08:40:00');
  await page.addInitScript((j) => sessionStorage.setItem('hop.ticketDraft', JSON.stringify(j)), JOURNEY);
  await page.route('**/backend/auth/ticket.php', (route) => route.request().method() === 'GET'
    ? route.fulfill({ json: { logged_in: true, card_type: 'Adult', card_status: 'active', price: 2, balance: 10, times: TIMES, tickets: [] } })
    : route.fulfill({ json: { success: true, replayed: false, price: 2, balance: 8, ticket_id: 7, tickets: [TICKET] } }));
  await page.goto(PAGE);
  await page.getByRole('button', { name: 'Buy ticket' }).click();
  await page.getByRole('button', { name: 'Confirm payment' }).click();
  await expect(page.locator('#pay-title')).toHaveText('Payment successful');
  expect((await readSaved(page)).tickets).toEqual([TICKET]);
});

test('With no connection the saved tickets and their QR codes are shown', async ({ page }) => {
  await setClock(page, '2026-11-19 09:10:00');
  await store(page, saved([TICKET, USED]));
  await serverDown(page);
  await page.goto(PAGE);

  const note = page.locator('#offline-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText("Can't connect right now");
  await expect(note).toContainText('Showing the tickets saved on this phone');

  const item = page.locator('#ticket-list .ticket-item');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('409 Eyre Square → ATU Galway');
  await expect(item).toContainText('Valid');
  await item.click();
  await expect(page.getByRole('img', { name: 'QR code for your ticket' })).toBeVisible();
  await expect(page.locator('#past-count')).toHaveText('1');
});

test('Offline, a journey in progress still opens on My tickets, and buying waits for a connection', async ({ page }) => {
  await setClock(page, '2026-11-19 09:10:00');
  await page.addInitScript((j) => sessionStorage.setItem('hop.ticketDraft', JSON.stringify(j)), JOURNEY);
  await store(page, saved([TICKET]));
  await serverDown(page);
  await page.goto(PAGE);

  await expect(page.getByRole('tab', { name: /My tickets/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#ticket-list .ticket-item')).toHaveCount(1);
  await page.getByRole('tab', { name: 'Buy a ticket' }).click();
  await expect(page.getByRole('button', { name: 'Buy ticket' })).toBeDisabled();
});

test('Offline, a saved ticket whose 90 minutes have passed shows as expired with no QR code', async ({ page }) => {
  await setClock(page, '2026-11-19 11:01:00');   // 09:30 + 90 minutes = 11:00
  await store(page, saved([TICKET]));
  await serverDown(page);
  await page.goto(PAGE);

  await expect(page.locator('#ticket-list .ticket-item')).toHaveCount(0);
  await expect(page.locator('#no-valid')).toBeVisible();
  await page.locator('#past-tickets summary').click();
  await expect(page.locator('#past-list .ticket-item')).toContainText('Expired');
  await expect(page.locator('#past-list svg')).toHaveCount(0);
});

test('Offline, a ticket is still valid at the last minute of its 90', async ({ page }) => {
  await setClock(page, '2026-11-19 10:59:00');
  await store(page, saved([TICKET]));
  await serverDown(page);
  await page.goto(PAGE);
  await expect(page.locator('#ticket-list .ticket-item')).toContainText('Valid');
});

test('A server error is not called a connection problem, and the saved tickets are still shown', async ({ page }) => {
  await setClock(page, '2026-11-19 09:10:00');
  await store(page, saved([TICKET]));
  await page.route('**/backend/auth/ticket.php', (route) => route.fulfill({ status: 500, body: '<b>Fatal error</b>: Unknown column' }));
  await page.goto(PAGE);
  await expect(page.locator('#offline-title')).toHaveText("Your tickets couldn't be loaded");
  await expect(page.locator('#ticket-list .ticket-item')).toHaveCount(1);
});

test('Offline with nothing saved says how to keep tickets for next time', async ({ page }) => {
  await serverDown(page);
  await page.goto(PAGE);
  await expect(page.locator('#offline-note')).toContainText('No tickets are saved on this phone yet');
  await expect(page.getByRole('heading', { name: 'No tickets yet' })).toBeVisible();
});

const TAMPERED = [
  ['broken JSON', '{not json'],
  ['not an object', '"tickets"'],
  ['no list', { saved_at: '2026-11-19T08:00:00.000Z', valid_minutes: 90 }],
  ['bad saved time', { saved_at: 'yesterday', valid_minutes: 90, tickets: [TICKET] }]
];
for (const [name, value] of TAMPERED) {
  test(`A tampered offline list is ignored: ${name}`, async ({ page }) => {
    await store(page, value);
    await serverDown(page);
    await page.goto(PAGE);
    await expect(page.locator('#offline-note')).toContainText('No tickets are saved on this phone yet');
    await expect(page.locator('.ticket-item')).toHaveCount(0);
  });
}

test('Tampered tickets in the saved list are left out, and text is shown as text', async ({ page }) => {
  await setClock(page, '2026-11-19 09:10:00');
  await store(page, saved([
    TICKET,
    { ...TICKET, id: 8, qr_token: '<img src=x onerror=alert(1)>' },   // bad token: shown with no QR code
    { ...TICKET, id: 9, route: '<b>bold</b>' },
    { ...TICKET, id: 'ten' },
    { ...TICKET, id: 11, status: 'free' },
    { ...TICKET, id: 12, travel_at: 'tomorrow' },
    { ...TICKET, id: 13, passengers: 99 },
    null
  ]));
  await serverDown(page);
  await page.goto(PAGE);

  await expect(page.locator('#ticket-list .ticket-item')).toHaveCount(3);
  await expect(page.locator('#ticket-list svg')).toHaveCount(2);   // the bad token gets no QR code
  await expect(page.locator('#ticket-list')).toContainText('<b>bold</b>');
  await expect(page.locator('#ticket-list b')).toHaveCount(0);
});

test('When the server says nobody is logged in, the saved tickets are removed', async ({ page }) => {
  await store(page, saved([TICKET]));
  await page.route('**/backend/auth/ticket.php', (route) => route.fulfill({ status: 401, json: { logged_in: false } }));
  await page.goto(PAGE);
  await expect(page.locator('#buy-btn')).toHaveText('Log in to buy');
  expect(await readSaved(page)).toBeNull();
});

test('Back online, the latest tickets are loaded and the offline note goes away', async ({ page }) => {
  await setClock(page, '2026-11-19 09:10:00');
  await store(page, saved([TICKET]));
  await serverDown(page);
  await page.goto(PAGE);
  await expect(page.locator('#offline-note')).toBeVisible();

  await serverUp(page, [TICKET, { ...TICKET, id: 8, travel_at: '2026-11-19 12:00:00', qr_token: 'def456def456def456def456def456de' }]);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.locator('#offline-note')).toBeHidden();
  await expect(page.locator('#ticket-list .ticket-item')).toHaveCount(2);
});

test('Log Out removes the saved tickets', async ({ page }) => {
  await setClock(page, '2026-11-19 09:10:00');
  await serverUp(page, [TICKET]);
  await page.route('**/backend/auth/logout.php', (route) => route.fulfill({ json: { success: true } }));
  await page.goto(PAGE);
  await expect.poll(() => readSaved(page)).not.toBeNull();
  await page.evaluate(() => localStorage.setItem('hop.offlineOwner', 'me@example.com'));

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Log Out' }).click();
  await page.waitForURL('**/frontend/auth/index.html');
  expect(await page.evaluate(() => [localStorage.getItem('hop.offlineTickets'), localStorage.getItem('hop.offlineOwner')]))
    .toEqual([null, null]);
});

async function logIn(page, email) {
  await page.route('**/backend/auth/login.php', (route) => route.fulfill({ json: { success: true } }));
  await page.goto('/frontend/auth/index.html');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'Secret123!');
  await page.getByRole('button', { name: 'Log In' }).click();
  await page.waitForURL('**/frontend/card/card.html');
}

test('Someone else logging in on the phone does not get the saved tickets', async ({ page }) => {
  await page.addInitScript(([key, v]) => {
    if (sessionStorage.getItem('stored')) return;
    localStorage.setItem(key, JSON.stringify(v));
    localStorage.setItem('hop.offlineOwner', 'first@example.com');
    sessionStorage.setItem('stored', '1');
  }, [KEY, saved([TICKET])]);
  await logIn(page, 'second@example.com');
  expect(await page.evaluate(() => [localStorage.getItem('hop.offlineTickets'), localStorage.getItem('hop.offlineOwner')]))
    .toEqual([null, 'second@example.com']);
});

test('The same person logging in again keeps their saved tickets', async ({ page }) => {
  await page.addInitScript(([key, v]) => {
    if (sessionStorage.getItem('stored')) return;
    localStorage.setItem(key, JSON.stringify(v));
    localStorage.setItem('hop.offlineOwner', 'me@example.com');
    sessionStorage.setItem('stored', '1');
  }, [KEY, saved([TICKET])]);
  await logIn(page, ' Me@Example.com ');
  expect((await readSaved(page)).tickets).toEqual([TICKET]);
});

// ---------- The page itself opens with no connection (service worker) ----------

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' });

  test('After one visit online, the page opens offline and shows the ticket', async ({ page, context }) => {
    await setClock(page, '2026-11-19 09:10:00');
    await context.route('**/backend/**', (route) => {
      if (route.request().url().includes('/backend/auth/ticket.php')) {
        return route.fulfill({ json: { logged_in: true, card_type: 'Adult', card_status: 'active', price: 2, balance: 10, times: TIMES, tickets: [TICKET] } });
      }
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto(PAGE);
    await expect(page.locator('#ticket-list .ticket-item')).toHaveCount(1);
    await page.evaluate(() => navigator.serviceWorker.ready);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Tickets', level: 1 })).toBeVisible();
    await expect(page.locator('#offline-note')).toContainText("You're offline");
    await page.locator('#ticket-list .ticket-item').click();
    await expect(page.getByRole('img', { name: 'QR code for your ticket' })).toBeVisible();
    await context.setOffline(false);
  });
});
