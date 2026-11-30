const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests', reporter: [
  ['list'],
  ['html', { open: 'never' }]
],
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:5500',
    browserName: 'chromium',
    headless: true,
    // The Tickets page registers a service worker (offline tickets). Requests it handles skip page.route,
    // so it is off for the tests that fake the backend. tests/offline-tickets.spec.js turns it on.
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npx http-server . -p 5500 -a 127.0.0.1 -c-1',
    url: 'http://127.0.0.1:5500',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
