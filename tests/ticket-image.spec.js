const { test, expect } = require('@playwright/test');
const fs = require('fs');

// Save ticket image: a valid ticket can be saved as a PNG (with its QR code) to keep in Photos.
// ticket.php is faked with page.route.

const PAGE = '/frontend/tickets/tickets.html';
const TIMES = { first: '06:00', last: '23:00', step: 15, days_ahead: 30, valid_minutes: 90, today: '2026-11-19', now: '08:40' };
const TICKET = { id: 7, route: '409 Eyre Square → ATU Galway', travel_at: '2026-11-19 09:30:00', passengers: 2, status: 'active', qr_token: 'abc123abc123abc123abc123abc123ab' };

async function openTickets(page, tickets = [TICKET]) {
  await page.clock.setFixedTime(new Date('2026-11-19T08:40:00Z'));
  await page.route('**/backend/auth/ticket.php', (route) => route.fulfill({
    json: { logged_in: true, card_type: 'Adult', card_status: 'active', price: 2, balance: 10, times: TIMES, tickets }
  }));
  await page.goto(PAGE);
}

// A phone: a touch screen with a share sheet. Records what is shared.
async function likeAPhone(page, shareResult = 'ok') {
  await page.addInitScript((result) => {
    window.__shared = [];
    const realMatch = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : realMatch(q));
    navigator.canShare = (data) => Boolean(data && data.files && data.files.length);
    navigator.share = async (data) => {
      window.__shared.push(data.files.map((f) => ({ name: f.name, type: f.type, size: f.size })));
      if (result === 'cancel') throw new DOMException('Share canceled', 'AbortError');
      if (result === 'fail') throw new DOMException('Not allowed', 'NotAllowedError');
    };
  }, shareResult);
}

function pngSize(file) {
  const bytes = fs.readFileSync(file);
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');   // a PNG
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const openQr = (page) => page.locator('#ticket-list .ticket-item').first().click();

test('A valid ticket can be saved as a picture', async ({ page }) => {
  await openTickets(page);
  await openQr(page);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save ticket image' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('hop-ticket-7-2026-11-19-0930.png');
  expect(pngSize(await file.path())).toEqual({ width: 1200, height: 1840 });
  await expect(page.locator('#qr-save-status')).toContainText('Ticket image ready');
});

test('The picture is shown with a Download image link, in case the browser held the download back', async ({ page }) => {
  await openTickets(page);
  await openQr(page);
  const first = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save ticket image' }).click();
  await first;

  const preview = page.getByRole('img', { name: 'Your ticket as a picture' });
  await expect(preview).toBeVisible();
  expect(await preview.evaluate((img) => img.complete && img.naturalWidth)).toBe(1200);   // the picture loads

  const again = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download image' }).click();
  const file = await again;
  expect(file.suggestedFilename()).toBe('hop-ticket-7-2026-11-19-0930.png');
  expect(pngSize(await file.path())).toEqual({ width: 1200, height: 1840 });

  // Closed and opened again: the old picture is gone until it is saved again
  await page.getByRole('button', { name: 'Close' }).click();
  await openQr(page);
  await expect(page.locator('#qr-save-done')).toBeHidden();
});

test('Used and expired tickets have no Save ticket image button', async ({ page }) => {
  await openTickets(page, [
    { id: 1, route: '404 Newcastle → Eyre Square', travel_at: '2026-11-18 09:00:00', passengers: 1, status: 'expired', qr_token: null },
    { id: 2, route: '401 Salthill → Eyre Square', travel_at: '2026-11-17 08:30:00', passengers: 1, status: 'used', qr_token: null }
  ]);
  await page.locator('#past-tickets summary').click();
  await page.locator('#past-list .ticket-item').first().click();
  await expect(page.getByRole('button', { name: 'Save ticket image' })).toBeHidden();
});

test('The button comes back after looking at an expired ticket and then a valid one', async ({ page }) => {
  await openTickets(page, [TICKET, { id: 1, route: '404', travel_at: '2026-11-18 09:00:00', passengers: 1, status: 'expired', qr_token: null }]);
  await page.locator('#past-tickets summary').click();
  await page.locator('#past-list .ticket-item').click();
  await expect(page.locator('#qr-save')).toBeHidden();
  await page.getByRole('button', { name: 'Close' }).click();
  await openQr(page);
  await expect(page.getByRole('button', { name: 'Save ticket image' })).toBeVisible();
});

test('On a phone the picture goes to the share sheet, so it can be saved to Photos', async ({ page }) => {
  await likeAPhone(page);
  await openTickets(page);
  await openQr(page);
  let downloaded = false;
  page.on('download', () => { downloaded = true; });
  await page.getByRole('button', { name: 'Save ticket image' }).click();

  await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
  const [files] = await page.evaluate(() => window.__shared);
  expect(files).toHaveLength(1);
  expect(files[0].name).toBe('hop-ticket-7-2026-11-19-0930.png');
  expect(files[0].type).toBe('image/png');
  expect(files[0].size).toBeGreaterThan(1000);
  expect(downloaded).toBe(false);
});

test('Closing the share sheet does nothing else', async ({ page }) => {
  await likeAPhone(page, 'cancel');
  await openTickets(page);
  await openQr(page);
  let downloaded = false;
  page.on('download', () => { downloaded = true; });
  await page.getByRole('button', { name: 'Save ticket image' }).click();
  await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
  await expect(page.getByRole('button', { name: 'Save ticket image' })).toBeEnabled();
  await expect(page.locator('#qr-save-status')).toBeHidden();
  expect(downloaded).toBe(false);
});

test('When sharing fails, the picture is downloaded instead', async ({ page }) => {
  await likeAPhone(page, 'fail');
  await openTickets(page);
  await openQr(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save ticket image' }).click();
  expect((await download).suggestedFilename()).toBe('hop-ticket-7-2026-11-19-0930.png');
});

test('A ticket saved for offline use can be saved as a picture with no connection', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-19T09:10:00Z'));
  await page.addInitScript((t) => localStorage.setItem('hop.offlineTickets',
    JSON.stringify({ saved_at: '2026-11-19T08:00:00.000Z', valid_minutes: 90, tickets: [t] })), TICKET);
  await page.route('**/backend/auth/ticket.php', (route) => route.abort('internetdisconnected'));
  await page.goto(PAGE);
  await openQr(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save ticket image' }).click();
  expect((await download).suggestedFilename()).toBe('hop-ticket-7-2026-11-19-0930.png');
});

test('The picture says until when the ticket is valid, also past midnight', async ({ page }) => {
  await openTickets(page);
  const texts = await page.evaluate(() => [
    validUntilText({ travel_at: '2026-11-19 09:30:00' }),
    validUntilText({ travel_at: '2026-11-19 23:00:00' }),
    validUntilText({ travel_at: null })
  ]);
  expect(texts).toEqual(['Valid until 11:00', 'Valid until 00:30, Fri 20 Nov 2026', 'Valid for one journey']);
});

test('A long route name is cut to two lines that fit', async ({ page }) => {
  await openTickets(page);
  const result = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = '700 30px sans-serif';
    const long = wrapLines(ctx, '409 ' + 'Very long stop name '.repeat(10) + '→ ATU Galway', 400, 2);
    const word = wrapLines(ctx, 'X'.repeat(80), 400, 2);
    const short = wrapLines(ctx, '409 Eyre Square', 400, 2);
    return {
      long, word, short,
      fits: long.concat(word).every((l) => ctx.measureText(l).width <= 400)
    };
  });
  expect(result.long).toHaveLength(2);
  expect(result.long[1].endsWith('…')).toBe(true);
  expect(result.word).toHaveLength(1);
  expect(result.word[0].endsWith('…')).toBe(true);
  expect(result.short).toEqual(['409 Eyre Square']);
  expect(result.fits).toBe(true);
});
