// Stay logged in, in Settings: keeps the person logged in for 30 days on the devices they log in on.
// Talks to backend/auth/stay_logged_in.php, which saves the choice and sets or removes the saved login.
//
// Kept in its own file so setting.js does not need to change.

(function () {
    'use strict';

    const API = '../../backend/auth/stay_logged_in.php';
    const box = document.getElementById('stay-logged-in');
    const message = document.getElementById('stay-message');
    if (!box || !message) return;

    function say(text, kind) {
        message.textContent = text || '';
        message.className = 'settings-message' + (kind ? ' ' + kind : '');
    }

    async function load() {
        try {
            const response = await fetch(API, { cache: 'no-store' });
            if (response.status === 401) { window.location.href = '../auth/index.html'; return; }
            const data = await response.json();
            if (!response.ok || data.logged_in !== true) throw new Error('Not available');
            box.checked = data.stay_logged_in === true;
            box.disabled = false;
        } catch (error) {
            say("We couldn't load this setting. Please refresh the page.", 'err');
        }
    }

    box.addEventListener('change', async () => {
        const wanted = box.checked;
        box.disabled = true;
        say('Saving…');
        try {
            const response = await fetch(API, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ stay_logged_in: wanted })
            });
            if (response.status === 401) { window.location.href = '../auth/index.html'; return; }
            const data = await response.json();
            if (!response.ok || data.success !== true) throw new Error(data.error || 'Not saved');
            box.checked = data.stay_logged_in === true;
            say(data.stay_logged_in
                ? "Saved. You'll stay logged in for 30 days."
                : 'Saved. You will be asked to log in again after you close the browser.', 'ok');
        } catch (error) {
            box.checked = !wanted;   // it was not saved, so show what is really on
            say("That couldn't be saved. Please try again.", 'err');
        } finally {
            box.disabled = false;
        }
    });

    load();
})();
