// Customise app > Appearance: Light, Dark, or match the device. The choice shows straight away (HopTheme,
// shared/js/theme.js) and is saved to the account (backend/auth/theme.php) so other devices use it too.

(function () {
    'use strict';

    var THEME_URL = '../../backend/auth/theme.php';
    var ICON = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    var OPTIONS = [
        { id: 'light', name: 'Light', note: 'A bright background', icon: '<svg ' + ICON + '><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' },
        { id: 'dark', name: 'Dark', note: 'Easier on the eyes at night', icon: '<svg ' + ICON + '><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>' },
        { id: 'system', name: 'Match my device', note: 'Uses your phone or computer setting', icon: '<svg ' + ICON + '><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>' }
    ];

    var list = document.getElementById('look-list');
    var message = document.getElementById('look-message');
    if (!list || !window.HopTheme) return;

    function setMessage(text, kind) {
        message.textContent = text || '';
        message.className = 'customise-message' + (kind ? ' is-' + kind : '');
    }

    function render(focus) {
        var current = window.HopTheme.get();
        list.replaceChildren.apply(list, OPTIONS.map(function (option) {
            var on = option.id === current;
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'start-option';
            button.dataset.theme = option.id;
            button.setAttribute('role', 'radio');
            button.setAttribute('aria-checked', String(on));
            button.tabIndex = on ? 0 : -1;

            var swatch = document.createElement('span');
            swatch.className = 'look-swatch';
            swatch.innerHTML = option.icon;   // our own fixed SVG strings
            var text = document.createElement('span');
            text.className = 'start-text';
            var name = document.createElement('strong');
            name.textContent = option.name;
            var note = document.createElement('small');
            note.textContent = option.note;
            text.append(name, note);
            var ring = document.createElement('span');
            ring.className = 'start-ring';
            button.append(swatch, text, ring);

            button.addEventListener('click', function () { choose(option.id); });
            return button;
        }));
        if (focus) {
            var picked = list.querySelector('[data-theme="' + focus + '"]');
            if (picked) picked.focus();
        }
    }

    var saveToken = 0;

    async function choose(id) {
        if (id === window.HopTheme.get()) return;
        window.HopTheme.set(id);
        render(id);
        setMessage('Saving…');

        var mine = ++saveToken;
        try {
            var response = await fetch(THEME_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ theme: id })
            });
            if (mine !== saveToken) return;
            if (response.status === 401) {
                window.location.href = '../auth/index.html';
                return;
            }
            var data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.error || 'HTTP ' + response.status);
            setMessage('Saved. Hop will look like this on all your devices.', 'ok');
        } catch (error) {
            if (mine !== saveToken) return;
            console.warn('Could not save the appearance:', error);
            setMessage("This is on for this device, but it couldn't be saved to your account. Please try again.", 'error');
        }
    }

    list.addEventListener('keydown', function (event) {
        var keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
        if (!(event.key in keys)) return;
        event.preventDefault();
        var at = OPTIONS.findIndex(function (o) { return o.id === window.HopTheme.get(); });
        choose(OPTIONS[(at + keys[event.key] + OPTIONS.length) % OPTIONS.length].id);
        render(window.HopTheme.get());
    });

    render();

    // The choice saved with the account, in case this device's copy is old
    fetch(THEME_URL, { cache: 'no-store' })
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(function (data) {
            if (data && ['light', 'dark', 'system'].indexOf(data.theme) >= 0 && data.theme !== window.HopTheme.get()) {
                window.HopTheme.set(data.theme);
                render();
            }
        })
        .catch(function () { /* offline: keep this device's choice */ });
})();
