const { test, expect } = require('@playwright/test');

// Favourite routes and stops on the map (frontend/map/map.js, backend/auth/favourites.php).
// The favourites endpoint, the live server and the place search are faked with page.route, so the
// tests don't need PHP, a database or the hosted server. Map tiles are blocked to keep them fast.

const STOP = { id: '8460B525641', name: 'Eyre Square' };
const ROUTE_401 = '2_401_c_a';   // Galway: Salthill Prom -> Eyre Square, from data/index.json

// `saved` is the list the fake endpoint starts with; `loggedOut` makes it answer 401;
// `failSave` makes saving fail. `posts` collects what the page sends.
async function openMap(page, { saved = [], loggedOut = false, failSave = false, locationOn = false } = {}) {
  const state = { favourites: saved.slice(), posts: [] };

  await page.addInitScript((on) => {
    // Skip the first-visit "use my location?" question
    localStorage.setItem('hop.location', JSON.stringify({ on: on, asked: true }));
  }, locationOn);

  await page.route('**/server.arcgisonline.com/**', route => route.abort());
  await page.route('**/photon.komoot.io/**', route => route.abort());
  await page.route('**/hopapp.onrender.com/api/vehicles**', route => route.fulfill({ json: [] }));
  await page.route('**/hopapp.onrender.com/api/stop-times**', route => route.fulfill({ json: { now: 0, arrivals: [] } }));

  await page.route('**/backend/auth/favourites.php', route => {
    if (loggedOut) return route.fulfill({ status: 401, json: { logged_in: false } });
    const request = route.request();
    if (request.method() === 'GET') return route.fulfill({ json: { logged_in: true, success: true, favourites: state.favourites } });
    const body = request.postDataJSON();
    state.posts.push(body);
    if (failSave) return route.fulfill({ status: 500, json: { success: false, error: 'Database error' } });
    state.favourites = state.favourites.filter(f => !(f.type === body.type && f.item_id === body.item_id));
    if (body.action === 'add') state.favourites.unshift({ type: body.type, item_id: body.item_id, label: body.label });
    return route.fulfill({ json: { logged_in: true, success: true, favourites: state.favourites } });
  });

  await page.goto('/frontend/map/map.html');
  await page.waitForFunction(() => typeof stopIndex !== 'undefined' && stopIndex.size > 0, null, { timeout: 20000 });
  await page.locator('#sheet-toggle').click();   // the panel starts closed
  return state;
}

// Searches a route number and returns the first route result
async function searchRoute(page, text = '401') {
  await page.locator('#search-input').fill(text);
  const result = page.locator('#search-results .result-route').first();
  await expect(result).toBeVisible();
  return result;
}

// The id of the route behind the first result (read from the star, so the test needs no hard-coded id)
const firstRouteId = (page) => page.locator('#search-results .result-route .fav-star').first().getAttribute('data-fav-id');

test('The favourites card is the first thing in the panel, above the wheelchair filter', async ({ page }) => {
  await openMap(page, { saved: [{ type: 'route', item_id: 'x', label: '401 Salthill' }] });
  const card = page.locator('#fav-card');
  await expect(card).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Favourite routes' })).toBeVisible();

  const cardTop = (await card.boundingBox()).y;
  const filterTop = (await page.locator('#filter-accessible').boundingBox()).y;
  expect(cardTop).toBeLessThan(filterTop);
});

test('With location off, My location is at the bottom of the panel, below the favourites', async ({ page }) => {
  await openMap(page);
  const cardTop = (await page.locator('#fav-card').boundingBox()).y;
  const row = page.locator('#location-row');
  await expect(row).toBeVisible();
  expect((await row.boundingBox()).y).toBeGreaterThan(cardTop);
  expect((await row.boundingBox()).y).toBeGreaterThan((await page.locator('.idle-hint').boundingBox()).y);
  await expect(page.locator('#location-off')).toBeHidden();
});

test.describe('with location allowed', () => {
  test.use({ geolocation: { latitude: 53.2707, longitude: -9.0568 }, permissions: ['geolocation'] });

  test('With location on, the My location row goes and Turn off my location takes over', async ({ page }) => {
    await openMap(page, { locationOn: true });
    await expect(page.locator('#location-row')).toBeHidden();
    await expect(page.locator('#location-off')).toBeVisible();

    await page.locator('#location-off').click();
    await expect(page.locator('#location-row')).toBeVisible();
    await expect(page.locator('#location-off')).toBeHidden();
  });
});

test('Saved routes are listed with their names, and tapping one opens it on the map', async ({ page }) => {
  await openMap(page, { saved: [{ type: 'route', item_id: ROUTE_401, label: '401 old name' }] });

  const row = page.locator('#fav-routes .fav-row');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('401');
  await row.locator('.fav-open').click();

  await expect(page.locator('#view-route')).toBeVisible();
  await expect(page.locator('#route-title')).not.toHaveText('');
  await expect(page.locator('#fav-card')).toBeHidden();   // the card is for the start screen only
});

test('With nothing saved the card says how to save a route', async ({ page }) => {
  await openMap(page);
  await expect(page.locator('#fav-card')).toBeVisible();
  await expect(page.locator('#fav-note')).toContainText('tap the star');
  await expect(page.locator('#fav-routes .fav-row')).toHaveCount(0);
});

test('A star on a search result saves the route without opening it', async ({ page }) => {
  const state = await openMap(page);
  await searchRoute(page);
  const star = page.locator('#search-results .result-route .fav-star').first();
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await expect(star).toHaveAccessibleName(/^Save route 401 to favourites$/);
  const id = await firstRouteId(page);

  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await expect(star).toHaveAccessibleName(/^Remove route 401 from favourites$/);
  expect(state.posts).toHaveLength(1);
  expect(state.posts[0]).toMatchObject({ action: 'add', type: 'route', item_id: id });
  expect(state.posts[0].label).toContain('401');
  await expect(page.locator('#view-route')).toBeHidden();      // tapping the star didn't open the route
  await expect(page.locator('#search-results')).toBeVisible();

  await star.click();                                          // and again to remove it
  await page.getByRole('button', { name: 'Remove', exact: true }).click();   // confirm
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  expect(state.posts[1]).toMatchObject({ action: 'remove', type: 'route', item_id: id });
});

test('The route you have open has a star, and the card lists it afterwards', async ({ page }) => {
  const state = await openMap(page);
  (await searchRoute(page)).click();
  await expect(page.locator('#view-route')).toBeVisible();

  const star = page.locator('#route-fav-slot .fav-star');
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  expect(state.posts[0]).toMatchObject({ action: 'add', type: 'route' });

  await page.locator('#route-clear').click();                  // back to the start screen
  await expect(page.locator('#fav-routes .fav-row')).toHaveCount(1);
  await expect(page.locator('#fav-routes .fav-star')).toHaveAttribute('aria-pressed', 'true');
});

test('Removing a route with its star in the card takes it off the list', async ({ page }) => {
  const state = await openMap(page);
  (await searchRoute(page)).click();
  await page.locator('#route-fav-slot .fav-star').click();
  await page.locator('#route-clear').click();

  await page.locator('#fav-routes .fav-star').click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();   // confirm
  await expect(page.locator('#fav-routes .fav-row')).toHaveCount(0);
  await expect(page.locator('#fav-note')).toBeVisible();
  expect(state.posts[1]).toMatchObject({ action: 'remove', type: 'route' });
});

test('Removing a favourite asks first, and Keep it leaves it saved', async ({ page }) => {
  const state = await openMap(page);
  (await searchRoute(page)).click();
  await page.locator('#route-fav-slot .fav-star').click();
  await page.locator('#route-clear').click();

  await page.locator('#fav-routes .fav-star').click();
  const dialog = page.getByRole('dialog', { name: 'Remove from favourites?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('401');
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused();   // the safe choice is the default

  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#fav-routes .fav-row')).toHaveCount(1);
  expect(state.posts).toHaveLength(1);                         // nothing was removed
});

test('Escape also keeps the favourite', async ({ page }) => {
  const state = await openMap(page);
  (await searchRoute(page)).click();
  const star = page.locator('#route-fav-slot .fav-star');
  await star.click();
  await star.click();
  await expect(page.getByRole('dialog', { name: 'Remove from favourites?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  expect(state.posts).toHaveLength(1);
});

test('Saving a favourite does not ask anything', async ({ page }) => {
  await openMap(page);
  (await searchRoute(page)).click();
  await page.locator('#route-fav-slot .fav-star').click();
  await expect(page.locator('#route-fav-slot .fav-star')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#fav-remove-dialog')).toBeHidden();
});

test('A stop card has a Save stop button, and saved stops are listed under the routes', async ({ page }) => {
  const state = await openMap(page);
  await page.evaluate((id) => {
    const stop = stopIndex.get(id);
    L.popup({ minWidth: 230, maxWidth: 290 }).setLatLng([stop.lat, stop.lon]).setContent(stopCard(stop, [])).openOn(map);
  }, STOP.id);

  const save = page.locator('.popup-fav');
  await expect(save).toHaveText('☆ Save stop');
  await save.click();
  await expect(save).toHaveText('★ Saved');
  expect(state.posts[0]).toMatchObject({ action: 'add', type: 'stop', item_id: STOP.id, label: STOP.name });

  await page.evaluate(() => { map.closePopup(); });
  await expect(page.locator('#fav-stops-title')).toBeVisible();
  await expect(page.locator('#fav-stops .fav-row')).toContainText(STOP.name);

  await page.locator('#fav-stops .fav-open').click();          // opens the stop as a destination
  await expect(page.locator('#dest-name')).toHaveText(STOP.name);
});

test('When logged out the card is hidden and a star asks you to log in', async ({ page }) => {
  const state = await openMap(page, { loggedOut: true });
  await expect(page.locator('#fav-card')).toBeHidden();
  await searchRoute(page);
  await page.locator('#search-results .result-route .fav-star').first().click();
  await expect(page.locator('#map-message')).toContainText('Log in to save favourites');
  expect(state.posts).toHaveLength(0);
});

test('If saving fails the star stays as it was and says so', async ({ page }) => {
  await openMap(page, { failSave: true });
  await searchRoute(page);
  const star = page.locator('#search-results .result-route .fav-star').first();
  await star.click();
  await expect(page.locator('#map-message')).toContainText("Couldn't save that");
  await expect(star).toHaveAttribute('aria-pressed', 'false');
});

test('A route that is no longer in the route data is shown by its saved name and cannot be opened', async ({ page }) => {
  await openMap(page, { saved: [{ type: 'route', item_id: 'gone_route', label: '999 Old route' }] });
  const row = page.locator('#fav-routes .fav-row');
  await expect(row).toContainText('999 Old route');
  await expect(row.locator('.fav-open')).toBeDisabled();
});
