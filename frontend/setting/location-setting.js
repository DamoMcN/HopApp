// My location, in Settings: turns the map's use of the person's location on or off.
// The choice is the same one the map keeps in this browser (localStorage "hop.location"),
// so switching it off here stops the map using the location the next time it opens.
// The position itself never leaves the device.
//
// Kept in its own file so setting.js does not need to change.

(function () {
    'use strict';

    const LOC_KEY = 'hop.location';   // same key and shape as frontend/map/map.js: { on, asked }
    const box = document.getElementById('location-enabled');
    const message = document.getElementById('location-message');
    if (!box || !message) return;

    function say(text, kind) {
        message.textContent = text || '';
        message.className = 'settings-message' + (kind ? ' ' + kind : '');
    }

    function read() {
        try {
            const saved = JSON.parse(localStorage.getItem(LOC_KEY) || '{}');
            return { on: saved.on === true, asked: saved.asked === true };
        } catch (e) {
            return { on: false, asked: false };
        }
    }

    function write(on) {
        try {
            // asked: true so the map does not show its first-time question again
            localStorage.setItem(LOC_KEY, JSON.stringify({ on: on, asked: true }));
            return true;
        } catch (e) {
            return false;
        }
    }

    function unavailableReason() {
        if (!window.isSecureContext) return 'Location needs a secure (https) connection.';
        if (!('geolocation' in navigator)) return 'Location is not available on this device.';
        return '';
    }

    // Browser-level block: the switch can not turn it on, but it can still be turned off
    function checkBlocked() {
        if (!navigator.permissions || !navigator.permissions.query) return;
        navigator.permissions.query({ name: 'geolocation' }).then((status) => {
            const update = () => {
                if (status.state === 'denied' && box.checked) say('Your browser is blocking location for this site.', 'err');
            };
            update();
            status.onchange = update;
        }).catch(() => { /* not supported: ignore */ });
    }

    const reason = unavailableReason();
    box.checked = read().on && !reason;
    box.disabled = false;
    if (reason) {
        box.checked = false;
        box.disabled = true;
        say(reason);
    } else {
        checkBlocked();
    }

    box.addEventListener('change', () => {
        const wanted = box.checked;
        if (!write(wanted)) {
            box.checked = !wanted;   // it was not saved, so show what is really on
            say("That couldn't be saved. Your browser may be blocking storage.", 'err');
            return;
        }
        say(wanted
            ? 'On. The map will ask your browser for your location when it opens.'
            : 'Off. The map will not use your location.', 'ok');
    });
})();
