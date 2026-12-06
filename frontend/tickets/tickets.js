// Tickets page. Two tabs: Buy a ticket (choose a route and stops here, or bring a journey over from
// the map, then pick the date and time and pay with the Hop Card balance) and My tickets (each with a QR code).

const DRAFT_KEY = 'hop.ticketDraft';
const byId = (id) => document.getElementById(id);

function text(value, maxLength) {
    return typeof value === 'string' && value.length > 0 && value.length <= maxLength ? value : null;
}

// Anything in storage could have been changed, so check it before showing it
function readDraft() {
    let raw = null;
    try { raw = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { return null; }
    if (!raw || typeof raw !== 'object') return null;

    const draft = {
        routeId: text(raw.routeId, 64),
        shortName: text(raw.shortName, 20),
        longName: text(raw.longName, 200),
        agency: typeof raw.agency === 'string' && raw.agency.length <= 120 ? raw.agency : '',
        fromId: text(raw.fromId, 64),
        fromName: text(raw.fromName, 160),
        toId: text(raw.toId, 64),
        toName: text(raw.toName, 160),
        stopsBetween: raw.stopsBetween
    };

    const ok = draft.routeId && draft.shortName && draft.fromId && draft.fromName &&
        draft.toId && draft.toName &&
        Number.isInteger(draft.stopsBetween) && draft.stopsBetween >= 1 && draft.stopsBetween <= 500;
    return ok ? draft : null;
}

let tickets = [];   // the user's tickets from the server

// The My tickets tab: the list, or a short message with a way to buy the first one
function updateEmpty() {
    document.getElementById('tickets-empty').hidden = tickets.length > 0;
    // With tickets: a button to plan the next journey
    document.getElementById('plan-btn').hidden = tickets.length === 0;
}

// ---------- Tabs ----------

function setTab(name, byPerson) {
    byId('panel-buy').hidden = name !== 'buy';
    byId('panel-tickets').hidden = name !== 'tickets';
    ['buy', 'tickets'].forEach((tabName) => {
        const tab = byId('tab-' + tabName);
        tab.setAttribute('aria-selected', String(tabName === name));
        tab.tabIndex = tabName === name ? 0 : -1;
    });
    if (byPerson && name === 'buy') prepareBuilder();
}

['buy', 'tickets'].forEach((name) => {
    const tab = byId('tab-' + name);
    tab.addEventListener('click', () => setTab(name, true));
    tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const other = name === 'buy' ? 'tickets' : 'buy';
        setTab(other, true);
        byId('tab-' + other).focus();
    });
});

// The number of valid tickets, next to the tab name
function updateTabCount() {
    const valid = tickets.filter((t) => t.status === 'active').length;
    const badge = byId('tab-count');
    badge.textContent = String(valid);
    badge.hidden = valid === 0;
}

function show(draft) {
    document.getElementById('journey').hidden = !draft;
    document.getElementById('builder').hidden = Boolean(draft);   // choosing a journey is only needed without one
    updateEmpty();
    if (!draft) return;

    const badge = document.getElementById('j-badge');
    badge.textContent = draft.shortName;
    badge.classList.toggle('is-citylink', draft.agency.toLowerCase().includes('citylink'));

    document.getElementById('j-name').textContent = draft.longName || 'Bus route';
    document.getElementById('j-agency').textContent = draft.agency || 'Unknown operator';
    document.getElementById('j-from').textContent = draft.fromName;
    document.getElementById('j-to').textContent = draft.toName;
    document.getElementById('j-between').textContent =
        draft.stopsBetween + (draft.stopsBetween === 1 ? ' stop' : ' stops') + ' on this journey.';
}

document.getElementById('clear-journey').addEventListener('click', () => {
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) { /* nothing to clear */ }
    show(null);
    resetBuilder();
    prepareBuilder();
});

// Travelling the other way: From and To change places
byId('swap-journey').addEventListener('click', () => {
    const draft = readDraft();
    if (!draft) return;
    const swapped = Object.assign({}, draft, {
        fromId: draft.toId, fromName: draft.toName, toId: draft.fromId, toName: draft.fromName
    });
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(swapped)); } catch (e) { return; }
    show(readDraft());
});

show(readDraft());
// A journey from the map opens on the Buy a ticket tab, otherwise on My tickets
setTab(readDraft() ? 'buy' : 'tickets', false);

// =========================================
//  HOP Up Priority Payment: pay with the Hop Card balance
// =========================================

const TICKET_API = '../../backend/auth/ticket.php';
const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const $ = (id) => document.getElementById(id);
const payDialog = $('pay-dialog');
let fare = null;          // { price, balance, card_type } from the server
let lastTimes = null;     // the dates and times a ticket can be bought for, from the server
let pendingKey = null;    // kept for a retry, so one ticket can't be paid for twice

function newKey() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function journeyLabel(d) {
    return (d.shortName + ' ' + d.fromName + ' → ' + d.toName).slice(0, 100);
}

// Price comes from the server, worked out from the person's card type
async function loadFare() {
    let reached = false;   // the server answered (even with an error), so the connection is fine
    try {
        const response = await fetch(TICKET_API, { cache: 'no-store' });
        reached = true;
        const data = await response.json();
        if (data.logged_in === false) {
            forgetTickets();   // the server says nobody is logged in: don't keep their tickets on the device
            $('buy-btn').textContent = 'Log in to buy';
            $('buy-btn').disabled = false;
            $('buy-btn').onclick = () => { window.location.href = '../auth/index.html'; };
            return;
        }
        if (typeof data.price !== 'number') throw new Error(data.error || 'No price');
        fare = data;
        if (data.times && Number.isInteger(data.times.valid_minutes)) ticketMinutes = data.times.valid_minutes;
        showOffline(false);
        fillPassengers();
        updatePrice();
        setTickets(data.tickets);
        rememberTickets(data.tickets, data.times);
        lastTimes = data.times;
        setupWhen(data.times);
    } catch (error) {
        console.error('Could not load the ticket price:', error);
        // No connection: the tickets saved on this device can still be shown, so the person can board
        const saved = savedTickets();
        showOffline(true, saved, reached);
        if (saved) {
            ticketMinutes = saved.validMinutes;
            setTickets(saved.tickets);
            setTab('tickets', false);
        }
        $('ticket-price').textContent = !reached && navigator.onLine === false
            ? "You're offline. Buying a ticket needs an internet connection."
            : "Couldn't load the ticket price. Please refresh the page.";
        $('ticket-price').hidden = false;
    }
}

// How many people the ticket is for. The price is for one person; the server works out the total.
function passengerCount() {
    const n = Number($('passengers').value);
    return Number.isInteger(n) && n >= 1 ? n : 1;
}

function totalPrice() {
    return fare ? Math.round(fare.price * passengerCount() * 100) / 100 : 0;
}

function fillPassengers() {
    const select = $('passengers');
    const max = fare && Number.isInteger(fare.max_passengers) ? fare.max_passengers : 10;
    const previous = select.value || '1';
    select.innerHTML = '';
    for (let i = 1; i <= max; i++) select.add(new Option(i === 1 ? '1 passenger' : i + ' passengers', String(i)));
    select.value = Number(previous) <= max ? previous : '1';
}

function updatePrice() {
    if (!fare) return;
    const n = passengerCount();
    $('ticket-price').textContent = n === 1
        ? 'Ticket price: ' + money.format(fare.price) + ' (' + fare.card_type + ' fare)'
        : 'Ticket price: ' + money.format(totalPrice()) + ' (' + n + ' × ' + money.format(fare.price) + ', ' + fare.card_type + ' fare)';
    $('ticket-price').hidden = false;
}

function passengersText(count) {
    return count > 1 ? ' · ' + count + ' passengers' : '';
}

$('passengers').addEventListener('change', updatePrice);

function showResult(ok, title, text, offerTopUp) {
    $('pay-review').hidden = true;
    $('pay-result').hidden = false;
    $('pay-title').textContent = ok ? 'Payment successful' : 'Payment declined';
    $('pay-mark').className = 'pay-mark ' + (ok ? 'ok' : 'err');
    $('pay-mark').textContent = ok ? '✓' : '!';
    $('pay-result-title').textContent = title;
    $('pay-result-text').textContent = text;
    $('pay-topup').hidden = !offerTopUp;
}

function openPayment() {
    const draft = readDraft();
    if (!draft || !fare || !checkWhen()) return;
    $('pay-title').textContent = 'Confirm payment';
    $('pay-journey').textContent = journeyLabel(draft) + passengersText(passengerCount());
    $('pay-when').textContent = formatWhen(chosenWhen());
    $('pay-qr').hidden = true;
    $('pay-price').textContent = money.format(totalPrice());
    $('pay-balance').textContent = money.format(fare.balance);
    $('pay-after').textContent = money.format(fare.balance - totalPrice());
    $('pay-review').hidden = false;
    $('pay-result').hidden = true;
    $('pay-confirm').disabled = false;
    payDialog.showModal();
}

async function confirmPayment() {
    const draft = readDraft();
    if (!draft) return;
    $('pay-confirm').disabled = true;
    if (!pendingKey) pendingKey = newKey();

    try {
        const response = await fetch(TICKET_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'buy', route: journeyLabel(draft),
                travel_date: $('travel-date').value, travel_time: $('travel-time').value,
                passengers: passengerCount(), idempotency_key: pendingKey
            })
        });
        const data = await response.json();
        if (data.logged_in === false) { window.location.href = '../auth/index.html'; return; }
        if (typeof data.balance === 'number') fare.balance = data.balance;

        if (data.success) {
            pendingKey = null;
            // Bought: the journey form goes away and the page shows just the tickets
            try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) { /* nothing to clear */ }
            show(null);
            resetBuilder();
            $('passengers').value = '1';
            updatePrice();
            setTab('tickets', false);   // behind the pop-up: the new ticket is waiting in My tickets
            if (Array.isArray(data.tickets)) {
                setTickets(data.tickets);
                rememberTickets(data.tickets, lastTimes);
            } else {
                loadFare();
            }
            showResult(true, money.format(data.price) + ' paid from your Hop Card.',
                'Your new balance is ' + money.format(data.balance) + '. Show this QR code when you board. ' +
                'It is also saved in My tickets.', false);
            const bought = tickets.find((t) => t.id === data.ticket_id);
            if (bought && bought.qr_token) {
                drawQr($('pay-qr'), bought.qr_token, 'QR code for your new ticket');
                $('pay-qr').hidden = false;
            }
        } else if (data.declined === 'time_unavailable') {
            pendingKey = null;   // nothing was charged
            showResult(false, data.error, 'You have not been charged. Choose another date or time and try again.', false);
            loadFare();          // refresh the times that are left today
        } else if (data.declined) {
            pendingKey = null;   // nothing was charged, a new attempt gets a new key
            showResult(false, data.error,
                data.declined === 'insufficient_balance'
                    ? 'The ticket costs ' + money.format(data.price) + ' and your balance is ' + money.format(data.balance) + '. Top up your card and try again.'
                    : 'Unfreeze your card from the card page, then try again.',
                data.declined === 'insufficient_balance');
        } else {
            throw new Error(data.error || 'Payment failed');
        }
    } catch (error) {
        // pendingKey is kept, so trying again can't charge twice
        showResult(false, 'Payment failed, you have not been charged.', 'Please check your connection and try again.', false);
    }
}

$('buy-btn').addEventListener('click', () => { if (fare) openPayment(); });
$('pay-confirm').addEventListener('click', confirmPayment);
$('pay-cancel').addEventListener('click', () => payDialog.close());
$('pay-close').addEventListener('click', () => payDialog.close());

// =========================================
//  Date and time of the ticket (SCRUM-120)
// =========================================

let times = null;   // from the server: first, last, step, days_ahead, today, now (Irish time)

const pad = (n) => String(n).padStart(2, '0');
const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const toHhmm = (minutes) => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);

function addDays(isoDate, days) {
    const d = new Date(isoDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

// Departure times for a date. Today only offers the ones that haven't gone yet.
function slotsFor(date) {
    const slots = [];
    const earliest = date === times.today ? toMinutes(times.now) - times.step : -1;
    for (let m = toMinutes(times.first); m <= toMinutes(times.last); m += times.step) {
        if (m >= earliest) slots.push(toHhmm(m));
    }
    return slots;
}

function fillTimes() {
    const select = $('travel-time');
    const previous = select.value;
    const date = $('travel-date').value;
    select.innerHTML = '';
    const valid = date >= times.today && date <= addDays(times.today, times.days_ahead);
    (valid ? slotsFor(date) : []).forEach((slot) => select.add(new Option(slot, slot)));
    if (Array.from(select.options).some((o) => o.value === previous)) select.value = previous;
    select.disabled = select.options.length === 0;
}

function setupWhen(serverTimes) {
    if (!serverTimes || !readDraft()) return;
    times = serverTimes;
    const date = $('travel-date');
    date.min = times.today;
    date.max = addDays(times.today, times.days_ahead);
    if (!date.value || date.value < date.min) {
        // No buses left today: start on tomorrow
        date.value = slotsFor(times.today).length ? times.today : addDays(times.today, 1);
    }
    $('when').disabled = false;
    fillTimes();
    checkWhen();
}

// Says what is wrong with the choice, and only lets the user pay when it is fine
function checkWhen() {
    if (!times) return false;
    const date = $('travel-date').value;
    let error = '';
    if (!date) {
        error = 'Choose a date for your journey.';
    } else if (date < times.today) {
        error = 'That date has already passed. Choose today or a later date.';
    } else if (date > addDays(times.today, times.days_ahead)) {
        error = 'Tickets can only be bought up to ' + times.days_ahead + ' days ahead.';
    } else if (!$('travel-time').value) {
        error = date === times.today
            ? 'There are no more buses today. Choose another date.'
            : 'Choose a departure time.';
    }
    $('when-error').textContent = error;
    $('when-error').hidden = !error;
    $('buy-btn').disabled = Boolean(error) || !fare;
    return !error;
}

function chosenWhen() {
    return $('travel-date').value + ' ' + $('travel-time').value;
}

// "2026-11-18 14:30(:00)" -> "Wed 18 Nov 2026, 14:30" (the time is already Irish time)
function formatWhen(value) {
    if (!value) return 'Any time';
    const d = new Date(value.slice(0, 10) + 'T00:00:00Z');
    const day = d.toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    return day + ', ' + value.slice(11, 16);
}

$('travel-date').addEventListener('change', () => { if (times) { fillTimes(); checkWhen(); } });
$('travel-time').addEventListener('change', checkWhen);

// =========================================
//  My tickets with their QR code (SCRUM-122)
// =========================================

const STATUS_TEXT = { active: 'Valid', used: 'Used', expired: 'Expired' };

function drawQr(box, token, label) {
    box.innerHTML = '';
    if (typeof qrcode !== 'function') {
        box.textContent = "The QR code couldn't be drawn. Please refresh the page.";
        return;
    }
    const qr = qrcode(0, 'M');
    qr.addData('HOP-TICKET:' + token);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 3, scalable: true });
    const svg = box.querySelector('svg');
    if (svg) {
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', label);
    }
}

// Valid tickets first (soonest journey first), then used and expired ones
function sortTickets(list) {
    const valid = list.filter((t) => t.status === 'active')
        .sort((a, b) => String(a.travel_at).localeCompare(String(b.travel_at)));
    const old = list.filter((t) => t.status !== 'active');
    return valid.concat(old);
}

function renderTicket(t) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ticket-item is-' + t.status;

    const info = document.createElement('div');
    info.className = 'ticket-info';
    const route = document.createElement('strong');
    route.textContent = t.route;
    const when = document.createElement('span');
    when.textContent = formatWhen(t.travel_at) + passengersText(t.passengers);
    const status = document.createElement('span');
    status.className = 'ticket-status is-' + t.status;
    status.textContent = STATUS_TEXT[t.status] || t.status;
    info.append(route, when, status);
    button.appendChild(info);

    if (t.qr_token) {
        const thumb = document.createElement('div');
        thumb.className = 'qr-box qr-thumb';
        drawQr(thumb, t.qr_token, 'QR code');
        thumb.setAttribute('aria-hidden', 'true');
        button.appendChild(thumb);
        button.setAttribute('aria-label', 'Show QR code: ' + t.route + ', ' + formatWhen(t.travel_at));
    }
    button.addEventListener('click', () => openTicket(t));
    li.appendChild(button);
    return li;
}

// Valid tickets are listed first; used and expired ones wait in a closed section underneath
function setTickets(list) {
    tickets = Array.isArray(list) ? sortTickets(list) : [];
    const valid = tickets.filter((t) => t.status === 'active');
    const past = tickets.filter((t) => t.status !== 'active');

    $('ticket-list').replaceChildren(...valid.map(renderTicket));
    $('past-list').replaceChildren(...past.map(renderTicket));
    $('no-valid').hidden = valid.length > 0 || tickets.length === 0;
    $('past-tickets').hidden = past.length === 0;
    $('past-count').textContent = String(past.length);

    $('my-tickets').hidden = tickets.length === 0;
    updateEmpty();
    updateTabCount();
}

const qrDialog = $('qr-dialog');

let shownTicket = null;   // the ticket in the QR pop-up, for Save ticket image

function openTicket(t) {
    shownTicket = t;
    $('qr-save').hidden = !t.qr_token;   // only a ticket that can still be used
    $('qr-save').disabled = false;
    $('qr-save-status').hidden = true;
    clearSavedImage();
    $('qr-route').textContent = t.route;
    $('qr-when').textContent = formatWhen(t.travel_at) + passengersText(t.passengers) + ' · ' + (STATUS_TEXT[t.status] || t.status);
    const box = $('qr-code');
    if (t.qr_token) {
        drawQr(box, t.qr_token, 'QR code for your ticket');
        $('qr-hint').textContent = 'Show this code to the driver when you board. Valid for ' +
            ((times && times.valid_minutes) || 90) + ' minutes from ' + (t.travel_at ? t.travel_at.slice(11, 16) : 'boarding') + '.';
    } else {
        box.innerHTML = '';
        $('qr-hint').textContent = t.status === 'used'
            ? 'This ticket has already been used, so it has no QR code.'
            : 'This ticket has expired, so it can no longer be used. Buy a new ticket for your next journey.';
    }
    box.hidden = !t.qr_token;
    qrDialog.showModal();
}

$('qr-close').addEventListener('click', () => qrDialog.close());

// =========================================
//  Offline tickets: the last list from the server, kept on this device
// =========================================
// Saved after every successful load, so a ticket (and its QR code) can still be shown on a bus with
// no signal. The QR code is drawn on the device from the token, so nothing else is needed.
// Cleared on Log Out, when another person logs in, and when the server says nobody is logged in.

const OFFLINE_KEY = 'hop.offlineTickets';
const MAX_SAVED = 20;   // the server sends at most 20
const TICKET_STATUSES = ['active', 'used', 'expired'];
const DATE_TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/;

// Only what is needed to show a ticket
function offlineCopy(t) {
    return {
        id: t.id, route: t.route, travel_at: t.travel_at,
        passengers: t.passengers, status: t.status, qr_token: t.qr_token
    };
}

function rememberTickets(list, serverTimes) {
    if (!Array.isArray(list)) return;
    const validMinutes = serverTimes && Number.isInteger(serverTimes.valid_minutes) ? serverTimes.valid_minutes : 90;
    const saved = { saved_at: new Date().toISOString(), valid_minutes: validMinutes, tickets: list.slice(0, MAX_SAVED).map(offlineCopy) };
    try { localStorage.setItem(OFFLINE_KEY, JSON.stringify(saved)); } catch (e) { /* storage full or blocked: nothing saved */ }
}

function forgetTickets() {
    try { localStorage.removeItem(OFFLINE_KEY); } catch (e) { /* nothing to forget */ }
}

// Anything in storage could have been changed, so each ticket is checked before it is shown
function checkedTicket(t, validMinutes, now) {
    if (!t || typeof t !== 'object') return null;
    if (!Number.isInteger(t.id) || t.id < 1) return null;
    if (typeof t.route !== 'string' || !t.route || t.route.length > 200) return null;
    if (t.travel_at !== null && !(typeof t.travel_at === 'string' && DATE_TIME.test(t.travel_at))) return null;
    if (!Number.isInteger(t.passengers) || t.passengers < 1 || t.passengers > 10) return null;
    if (!TICKET_STATUSES.includes(t.status)) return null;
    const token = typeof t.qr_token === 'string' && /^[A-Za-z0-9]{16,128}$/.test(t.qr_token) ? t.qr_token : null;

    const ticket = { id: t.id, route: t.route, travel_at: t.travel_at, passengers: t.passengers, status: t.status, qr_token: token };
    // Time has moved on since the list was saved: a ticket past its 90 minutes is expired now
    if (ticket.status === 'active' && ticket.travel_at && endOfTicket(ticket.travel_at, validMinutes) < now) {
        ticket.status = 'expired';
    }
    if (ticket.status !== 'active') ticket.qr_token = null;
    return ticket;
}

// "2026-11-18 14:30:00" plus the minutes a ticket lasts, in the same "YYYY-MM-DD HH:MM:SS" form
function endOfTicket(travelAt, validMinutes) {
    const d = new Date(travelAt.slice(0, 10) + 'T' + travelAt.slice(11, 16) + ':00Z');
    d.setUTCMinutes(d.getUTCMinutes() + validMinutes);
    return d.toISOString().slice(0, 19).replace('T', ' ');
}

// Now in Irish time, the time ticket times are in, whatever the phone's own time zone
function irishNow() {
    const parts = {};
    new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date()).forEach((p) => { parts[p.type] = p.value; });
    return parts.year + '-' + parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute + ':' + parts.second;
}

// The saved list, checked, or null when there is nothing usable
function savedTickets() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(OFFLINE_KEY) || 'null'); } catch (e) { return null; }
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tickets)) return null;
    const savedAt = new Date(raw.saved_at);
    if (typeof raw.saved_at !== 'string' || Number.isNaN(savedAt.getTime())) return null;
    const validMinutes = Number.isInteger(raw.valid_minutes) && raw.valid_minutes > 0 && raw.valid_minutes <= 24 * 60
        ? raw.valid_minutes : 90;

    const now = irishNow();
    const list = raw.tickets.slice(0, MAX_SAVED).map((t) => checkedTicket(t, validMinutes, now)).filter(Boolean);
    return { savedAt, validMinutes, tickets: list };
}

// The note at the top of My tickets: offline is false to hide it, saved is the saved list or null,
// reached is true when the server answered but with an error (so it isn't the connection)
function showOffline(offline, saved, reached) {
    const note = $('offline-note');
    if (!offline) { note.hidden = true; return; }
    const when = saved
        ? saved.savedAt.toLocaleString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
        : '';
    $('offline-title').textContent = reached ? "Your tickets couldn't be loaded"
        : navigator.onLine === false ? "You're offline" : "Can't connect right now";
    $('offline-text').textContent = saved
        ? 'Showing the tickets saved on this phone (' + when + '). You can still show their QR codes when you board.'
        : 'No tickets are saved on this phone yet. Open My tickets once while you are online to keep them for offline use.';
    note.hidden = false;
}

// Back online: get the latest from the server
window.addEventListener('online', () => { if (!$('offline-note').hidden) loadFare(); });

// =========================================
//  Save ticket image: the ticket as a picture, to keep in Photos
// =========================================
// Drawn on the phone from the ticket and its QR token, so it works offline too. Anyone with the picture
// has the QR code, the same as with a screenshot: the scanner must check the code with the server.

let ticketMinutes = 90;   // how long a ticket lasts, from the server (or the saved list)

const CARD = { width: 600, height: 920, scale: 2 };   // drawn at 2x, so it is sharp on a phone
const INK = '#3d2a5c';
const LILAC = '#c7aeef';
const MIST = '#ecdef0';
const MUTED = '#6b6478';
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

// Splits text into lines that fit the width, at most maxLines (the last one ends in … when cut)
function wrapLines(ctx, text, width, maxLines) {
    const lines = [];
    let line = '';
    text.split(/\s+/).forEach((word) => {
        const next = line ? line + ' ' + word : word;
        if (!line || ctx.measureText(next).width <= width) { line = next; return; }
        lines.push(line);
        line = word;
    });
    if (line) lines.push(line);

    const kept = lines.slice(0, maxLines);
    const cut = lines.length > maxLines;
    return kept.map((l, i) => {
        const ending = cut && i === kept.length - 1 ? '…' : '';
        if (!ending && ctx.measureText(l).width <= width) return l;
        let shorter = l;   // one long word, or the last line when there is more
        while (shorter && ctx.measureText(shorter + '…').width > width) shorter = shorter.slice(0, -1);
        return shorter + '…';
    });
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

// "Valid until 11:00" (or "until 00:30, Fri 20 Nov" when the 90 minutes run past midnight)
function validUntilText(t) {
    if (!t.travel_at) return 'Valid for one journey';
    const end = endOfTicket(t.travel_at, ticketMinutes);
    const sameDay = end.slice(0, 10) === t.travel_at.slice(0, 10);
    return 'Valid until ' + end.slice(11, 16) + (sameDay ? '' : ', ' + formatWhen(end).split(',')[0]);
}

function drawTicketCard(t) {
    const canvas = document.createElement('canvas');
    canvas.width = CARD.width * CARD.scale;
    canvas.height = CARD.height * CARD.scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(CARD.scale, CARD.scale);
    const W = CARD.width;
    const H = CARD.height;
    const pad = 40;

    // The ticket: a rounded card with a notch on each side where it "tears"
    ctx.fillStyle = MIST;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 20, 20, W - 40, H - 40, 28);
    ctx.fill();

    // Header
    ctx.save();
    roundRect(ctx, 20, 20, W - 40, H - 40, 28);
    ctx.clip();
    ctx.fillStyle = LILAC;
    ctx.fillRect(20, 20, W - 40, 120);
    ctx.restore();
    ctx.fillStyle = INK;
    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 44px ' + FONT;
    ctx.fillText('HOP', pad + 12, 96);
    ctx.font = '600 22px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('Bus ticket', W - pad - 12, 92);
    ctx.textAlign = 'left';

    // Route, date and time, passengers
    let y = 196;
    ctx.font = '700 30px ' + FONT;
    wrapLines(ctx, t.route, W - 2 * pad - 24, 2).forEach((line) => {
        ctx.fillText(line, pad + 12, y);
        y += 40;
    });
    y += 6;
    ctx.fillStyle = MUTED;
    ctx.font = '500 22px ' + FONT;
    ctx.fillText(formatWhen(t.travel_at), pad + 12, y);
    y += 34;
    ctx.fillText(t.passengers > 1 ? t.passengers + ' passengers' : '1 passenger', pad + 12, y);

    // Tear line with notches
    const tearY = 330;
    ctx.fillStyle = MIST;
    [20, W - 20].forEach((x) => { ctx.beginPath(); ctx.arc(x, tearY, 18, 0, Math.PI * 2); ctx.fill(); });
    ctx.strokeStyle = '#d9cbe6';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(48, tearY);
    ctx.lineTo(W - 48, tearY);
    ctx.stroke();
    ctx.setLineDash([]);

    // QR code, one square per module, with the white margin scanners need
    const qr = qrcode(0, 'M');
    qr.addData('HOP-TICKET:' + t.qr_token);
    qr.make();
    const modules = qr.getModuleCount();
    const quiet = 4;
    const size = 380;
    const cell = Math.floor(size / (modules + quiet * 2));
    const drawn = cell * (modules + quiet * 2);
    const qx = Math.round((W - drawn) / 2);
    const qy = tearY + 34;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qx, qy, drawn, drawn);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < modules; r++) {
        for (let c = 0; c < modules; c++) {
            if (qr.isDark(r, c)) ctx.fillRect(qx + (c + quiet) * cell, qy + (r + quiet) * cell, cell, cell);
        }
    }

    // How long it lasts, and what to do with it
    y = qy + drawn + 52;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    const until = validUntilText(t);
    let untilSize = 30;   // smaller when it runs past midnight and the date is added
    do { ctx.font = '800 ' + untilSize + 'px ' + FONT; } while (ctx.measureText(until).width > W - 2 * pad - 24 && --untilSize > 18);
    ctx.fillText(until, W / 2, y);
    y += 38;
    ctx.fillStyle = MUTED;
    ctx.font = '500 20px ' + FONT;
    ctx.fillText('Show this code to the driver when you board.', W / 2, y);
    ctx.font = '500 16px ' + FONT;
    ctx.fillText('Ticket ' + t.id + ' · One journey · Hop App', W / 2, H - 52);
    ctx.textAlign = 'left';

    return canvas;
}

// hop-ticket-7-2026-11-19-0930.png
function ticketFileName(t) {
    const when = t.travel_at ? '-' + t.travel_at.slice(0, 10) + '-' + t.travel_at.slice(11, 16).replace(':', '') : '';
    return 'hop-ticket-' + t.id + when + '.png';
}

function saveStatus(message) {
    $('qr-save-status').textContent = message;
    $('qr-save-status').hidden = !message;
}

let savedImageUrl = null;   // the picture's blob: address, kept while the pop-up shows it

function clearSavedImage() {
    $('qr-save-done').hidden = true;
    $('qr-save-preview').removeAttribute('src');
    $('qr-save-link').removeAttribute('href');
    if (savedImageUrl) URL.revokeObjectURL(savedImageUrl);
    savedImageUrl = null;
}

// Starts the download, and shows the picture with a Download image link. Some browsers hold back a
// download the page starts by itself; a link the person clicks, or right-clicking the picture, always works.
function downloadFile(blob, name) {
    clearSavedImage();
    savedImageUrl = URL.createObjectURL(blob);
    $('qr-save-preview').src = savedImageUrl;
    $('qr-save-link').href = savedImageUrl;
    $('qr-save-link').download = name;
    $('qr-save-done').hidden = false;

    // Inside the pop-up: while it is open, the rest of the page can't be clicked, even by script
    const link = document.createElement('a');
    link.href = savedImageUrl;
    link.download = name;
    link.hidden = true;
    qrDialog.appendChild(link);
    link.click();
    link.remove();
}

// Phones get the share sheet (Save Image puts it in Photos); computers get a normal download
async function saveTicketImage() {
    const t = shownTicket;
    if (!t || !t.qr_token) return;
    if (typeof qrcode !== 'function') { saveStatus("The ticket image couldn't be made. Please refresh the page."); return; }

    $('qr-save').disabled = true;
    try {
        const blob = await new Promise((resolve, reject) =>
            drawTicketCard(t).toBlob((b) => (b ? resolve(b) : reject(new Error('No image'))), 'image/png'));
        const name = ticketFileName(t);

        const phone = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
        if (phone && file && navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({ files: [file], title: 'Hop ticket' });
                saveStatus('');
                return;
            } catch (error) {
                if (error && error.name === 'AbortError') { saveStatus(''); return; }   // closed the share sheet
                // Sharing didn't work: fall back to a download below
            }
        }
        downloadFile(blob, name);
        saveStatus('Ticket image ready. If it isn\'t in your Downloads folder, use Download image. ' +
            ' Anyone with this picture can use the ticket, so keep it to yourself.');
    } catch (error) {
        console.error('Could not generate the ticket image:', error);
        saveStatus("The ticket image couldn't be saved. Please try again.");
    } finally {
        $('qr-save').disabled = false;
    }
}

$('qr-save').addEventListener('click', saveTicketImage);
qrDialog.addEventListener('close', clearSavedImage);

// Keeps the page (not the tickets, they are above) on the phone so it opens without a connection
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Offline page not available:', error));
}

// =========================================
//  Choose a journey on this page (Buy a ticket tab)
// =========================================
// A journey can also come from the map. Either way it ends up as the same saved journey
// ('hop.ticketDraft'), so there is only one way to pay.

const ROUTES_URL = '../map/data/index.json';   // the route list the map uses
let routeCatalog = null;    // { stops, routes } once loaded
let catalogLoad = null;
let pickedRoute = null;     // the route chosen here, with its stops

// index.json: stops [id, name, lat, lon, ...], routes [id, number, name, operator, region, label, geoKey, [stop positions], ...]
function buildCatalog(data) {
    if (!data || !Array.isArray(data.stops) || !Array.isArray(data.routes)) throw new Error('Bad route list');
    const best = new Map();   // the two directions and variants of a route: keep the longest of each
    data.routes.forEach((r) => {
        if (!Array.isArray(r[7]) || r[7].length < 2 || !r[1]) return;
        const route = { id: String(r[0]), shortName: String(r[1]), longName: String(r[2] || ''), agency: String(r[3] || ''), positions: r[7] };
        const key = route.shortName + '|' + route.longName + '|' + route.agency;
        const old = best.get(key);
        if (!old || route.positions.length > old.positions.length) best.set(key, route);
    });
    return { stops: data.stops, routes: Array.from(best.values()) };
}

function loadCatalog() {
    if (!catalogLoad) {
        catalogLoad = fetch(ROUTES_URL)
            .then((response) => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.json();
            })
            .then((data) => { routeCatalog = buildCatalog(data); return routeCatalog; })
            .catch((error) => { catalogLoad = null; throw error; });   // so it can be tried again
    }
    return catalogLoad;
}

function setBuilderStatus(message) {
    byId('builder-status').textContent = message || '';
    byId('builder-status').hidden = !message;
}

// Starts loading the route list, and says if it can't
function prepareBuilder() {
    if (routeCatalog) return Promise.resolve();
    setBuilderStatus('Loading routes…');
    return loadCatalog().then(() => {
        setBuilderStatus('');
        if (byId('route-search').value.trim()) showResults();
    }).catch((error) => {
        console.error('Could not load the route list:', error);
        setBuilderStatus("Couldn't load the route list. Check your connection and try again, or find your journey on the map.");
    });
}

// Routes whose number or name matches, exact numbers first
function findRoutes(query) {
    const q = query.trim().toLowerCase();
    if (!q || !routeCatalog) return [];
    const found = [];
    routeCatalog.routes.forEach((route) => {
        const number = route.shortName.toLowerCase();
        let score = -1;
        if (number === q) score = 0;
        else if (number.startsWith(q)) score = 1;
        else if (route.longName.toLowerCase().includes(q)) score = 2;
        if (score >= 0) found.push({ route, score });
    });
    found.sort((a, b) => a.score - b.score ||
        a.route.shortName.localeCompare(b.route.shortName, undefined, { numeric: true }) ||
        a.route.longName.localeCompare(b.route.longName));
    return found.slice(0, 8).map((f) => f.route);
}

function closeResults() {
    byId('route-results').hidden = true;
    byId('route-results').innerHTML = '';
    byId('route-search').setAttribute('aria-expanded', 'false');
}

function showResults() {
    const list = byId('route-results');
    const query = byId('route-search').value;
    list.innerHTML = '';
    if (!query.trim() || !routeCatalog) { closeResults(); return; }

    const routes = findRoutes(query);
    if (routes.length === 0) {
        const none = document.createElement('li');
        none.className = 'builder-none';
        none.textContent = 'No routes match "' + query.trim().slice(0, 40) + '".';
        list.appendChild(none);
    }
    routes.forEach((route) => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'builder-result';
        button.setAttribute('role', 'option');

        const badge = document.createElement('span');
        badge.className = 'journey-badge result-badge' + (route.agency.toLowerCase().includes('citylink') ? ' is-citylink' : '');
        badge.textContent = route.shortName;
        const text = document.createElement('span');
        text.className = 'result-text';
        const name = document.createElement('strong');
        name.textContent = route.longName || 'Bus route';
        const agency = document.createElement('small');
        agency.textContent = route.agency || 'Unknown operator';
        text.append(name, agency);
        button.append(badge, text);

        button.addEventListener('click', () => pickRoute(route));
        li.appendChild(button);
        list.appendChild(li);
    });
    list.hidden = false;
    byId('route-search').setAttribute('aria-expanded', 'true');
}

byId('route-search').addEventListener('input', () => {
    if (routeCatalog) showResults(); else prepareBuilder();
});
byId('route-search').addEventListener('focus', () => { if (!routeCatalog) prepareBuilder(); });
byId('route-search').addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
        const first = byId('route-results').querySelector('.builder-result');
        if (first) { event.preventDefault(); first.focus(); }
    } else if (event.key === 'Escape') {
        closeResults();
    }
});
byId('route-results').addEventListener('keydown', (event) => {
    const buttons = Array.from(byId('route-results').querySelectorAll('.builder-result'));
    const at = buttons.indexOf(document.activeElement);
    if (at === -1) return;
    if (event.key === 'ArrowDown' && buttons[at + 1]) { event.preventDefault(); buttons[at + 1].focus(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); (buttons[at - 1] || byId('route-search')).focus(); }
    if (event.key === 'Escape') { closeResults(); byId('route-search').focus(); }
});

function routeStops(route) {
    if (!route.stops) {
        route.stops = route.positions
            .map((i) => routeCatalog.stops[i])
            .filter(Boolean)
            .map((stop) => ({ id: String(stop[0]), name: String(stop[1]) }));
    }
    return route.stops;
}

function fillFromStops() {
    const stops = routeStops(pickedRoute);
    const from = byId('from-stop');
    from.innerHTML = '';
    for (let i = 0; i < stops.length - 1; i++) from.add(new Option((i + 1) + '. ' + stops[i].name, String(i)));
    from.value = '0';
}

// To can only be a stop after From. Keeps the earlier choice when it is still possible.
function fillToStops() {
    const stops = routeStops(pickedRoute);
    const to = byId('to-stop');
    const previous = Number(to.value);
    const from = Number(byId('from-stop').value);
    to.innerHTML = '';
    for (let i = from + 1; i < stops.length; i++) to.add(new Option((i + 1) + '. ' + stops[i].name, String(i)));
    to.value = String(previous > from && previous < stops.length ? previous : stops.length - 1);
    updateBetween();
}

function updateBetween() {
    const n = Number(byId('to-stop').value) - Number(byId('from-stop').value);
    byId('b-between').textContent = n + (n === 1 ? ' stop' : ' stops') + ' on this journey.';
}

function pickRoute(route) {
    if (routeStops(route).length < 2) return;
    pickedRoute = route;
    closeResults();
    byId('route-field').hidden = true;
    byId('route-picked').hidden = false;
    byId('b-badge').textContent = route.shortName;
    byId('b-badge').classList.toggle('is-citylink', route.agency.toLowerCase().includes('citylink'));
    byId('b-name').textContent = route.longName || 'Bus route';
    byId('b-agency').textContent = route.agency || 'Unknown operator';
    fillFromStops();
    byId('to-stop').innerHTML = '';
    fillToStops();
    byId('stop-fields').hidden = false;
    setBuilderStatus('');
    byId('from-stop').focus();
}

function resetBuilder() {
    pickedRoute = null;
    byId('route-search').value = '';
    closeResults();
    byId('route-field').hidden = false;
    byId('route-picked').hidden = true;
    byId('stop-fields').hidden = true;
    setBuilderStatus('');
}

byId('b-change').addEventListener('click', () => {
    resetBuilder();
    byId('route-search').focus();
});
byId('from-stop').addEventListener('change', fillToStops);
byId('to-stop').addEventListener('change', updateBetween);
byId('empty-buy').addEventListener('click', () => setTab('buy', true));

// Saves the choice like the map does and shows it, ready for date, time and payment
byId('b-use').addEventListener('click', () => {
    if (!pickedRoute) return;
    const stops = routeStops(pickedRoute);
    const a = Number(byId('from-stop').value);
    const b = Number(byId('to-stop').value);
    if (!stops[a] || !stops[b] || b <= a) { setBuilderStatus('Choose a From stop that comes before the To stop.'); return; }

    const draft = {
        routeId: pickedRoute.id, shortName: pickedRoute.shortName.slice(0, 20),
        longName: pickedRoute.longName.slice(0, 200), agency: pickedRoute.agency.slice(0, 120),
        fromId: stops[a].id, fromName: stops[a].name.slice(0, 160),
        toId: stops[b].id, toName: stops[b].name.slice(0, 160),
        stopsBetween: b - a
    };
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* checked below */ }
    if (!readDraft()) { setBuilderStatus("That journey couldn't be saved. Try different stops."); return; }

    show(readDraft());
    if (fare && lastTimes) setupWhen(lastTimes); else loadFare();
    byId('travel-date').focus();
});

loadFare();
