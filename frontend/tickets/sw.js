// Keeps the Tickets page on the phone, so it still opens on a bus with no signal.
// Registered by tickets.js. It only looks after this folder's page (its scope is frontend/tickets/).
//
// The page and the files it needs are fetched from the network first, as always, and a copy is kept.
// The copy is only used when the network can't be reached, so changes to the app show up straight away.
// The backend (ticket.php and the rest) is never stored here: the tickets themselves are kept by
// tickets.js, and only the ones the server last sent.
//
// VERSION is changed whenever the list of files changes, so old copies are thrown away.

const VERSION = 'hop-tickets-v2';

const FILES = [
    'tickets.html',
    'tickets.css',
    'tickets.js',
    '../shared/css/main.css',
    '../shared/css/navbar.css',
    '../shared/js/qrcode.min.js',
    '../shared/js/menu.js',
    '../shared/js/navbar.js',
    '../shared/js/theme.js',
    '../shared/css/dark.css'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(VERSION).then((cache) =>
            // One file that can't be fetched shouldn't stop the others being kept
            Promise.all(FILES.map((file) => cache.add(file).catch(() => null)))
        ).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys
                .filter((key) => key.startsWith('hop-tickets-') && key !== VERSION)
                .map((key) => caches.delete(key))))
    );
});

function shouldKeep(request) {
    if (request.method !== 'GET') return false;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return false;
    return !url.pathname.includes('/backend/');
}

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (!shouldKeep(request)) return;   // the browser handles it as normal

    event.respondWith(
        fetch(request)
            .then((response) => {
                if (response.ok) {
                    const copy = response.clone();
                    event.waitUntil(caches.open(VERSION).then((cache) => cache.put(request, copy)));
                }
                return response;
            })
            .catch(() =>
                // menu.js is loaded with ?v=..., so the version in the address is ignored here
                caches.match(request, { ignoreSearch: true }).then((cached) => cached || Response.error())
            )
    );
});
