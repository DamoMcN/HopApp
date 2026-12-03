// Light / dark mode. Loaded in the <head> of every page so the right colours are there from the first paint.
//
// The choice is "light", "dark" or "system" (match the phone or computer). It is kept in this browser
// (localStorage) for instant use, and with the account (backend/auth/theme.php) so it follows the person
// to other devices. Customise app > Appearance changes it with HopTheme.set().
//
// <html> gets data-theme="light" or "dark" (what is actually shown) and data-theme-choice (what was picked).
(function () {
    'use strict';

    var KEY = 'hop.theme';
    var SYNCED = 'hop.theme.synced';
    var CHOICES = ['light', 'dark', 'system'];
    var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function stored() {
        try {
            var value = localStorage.getItem(KEY);
            return CHOICES.indexOf(value) >= 0 ? value : 'system';
        } catch (error) {
            return 'system';
        }
    }

    function resolve(choice) {
        if (choice === 'system') return media && media.matches ? 'dark' : 'light';
        return choice;
    }

    function apply(choice) {
        var root = document.documentElement;
        var shown = resolve(choice);
        root.setAttribute('data-theme', shown);
        root.setAttribute('data-theme-choice', choice);
        root.style.colorScheme = shown;   // dark scrollbars and form controls
    }

    // Remembers a choice in this browser and shows it. Saving it with the account is the caller's job.
    function set(choice) {
        if (CHOICES.indexOf(choice) < 0) choice = 'system';
        try { localStorage.setItem(KEY, choice); } catch (error) { /* private mode: it still applies to this page */ }
        apply(choice);
    }

    apply(stored());

    if (media && media.addEventListener) {
        media.addEventListener('change', function () {
            if (stored() === 'system') apply('system');
        });
    }

    // Once per tab, on pages where someone is logged in: use the choice saved with the account
    function sync() {
        if (/\/auth\//.test(window.location.pathname)) return;
        try { if (sessionStorage.getItem(SYNCED)) return; } catch (error) { return; }
        fetch('../../backend/auth/theme.php', { cache: 'no-store' })
            .then(function (response) { return response.ok ? response.json() : null; })
            .then(function (data) {
                if (!data || CHOICES.indexOf(data.theme) < 0) return;
                try { sessionStorage.setItem(SYNCED, '1'); } catch (error) { /* ignore */ }
                if (data.theme !== stored()) set(data.theme);
            })
            .catch(function () { /* offline: keep what this browser has */ });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();

    window.HopTheme = { get: stored, set: set, shown: function () { return resolve(stored()); } };
})();
