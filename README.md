<div align="center">

<img src="frontend/shared/img/HopBunnie.png" alt="Hop bunny mascot" width="120">

# Hop App

**A Leap Card alternative with a friendlier design, a live bus map and tickets on your phone.**
Built for our Project Management module at ATU Galway.

**🌍 Live app: [hop-app.freedev.app](https://hop-app.freedev.app/)**<br>
<sub>Payments are demo only and nothing real is charged. The live site starts with an empty database, so create an account to try the card features.</sub>

![Status](https://img.shields.io/badge/status-live%20demo-c7aeef?style=flat-square&labelColor=3d2a5c)
![PHP](https://img.shields.io/badge/PHP-PDO-777bb4?style=flat-square&logo=php&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-WAMP%20%2F%20InfinityFree-4479a1?style=flat-square&logo=mysql&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?style=flat-square&logo=leaflet&logoColor=white)
![Payments](https://img.shields.io/badge/payments-demo%20mode-f08a24?style=flat-square)
![Tests](https://img.shields.io/badge/tests-Playwright-2ead33?style=flat-square&logo=playwright&logoColor=white)

[Screens](#-the-screens) ·
[Try it](#-try-it) ·
[Team](#-team-and-process) ·
[User flows](#-user-flows) ·
[How it fits together](#-how-it-fits-together) ·
[Features](#-features) ·
[Bus map](#-bus-map-and-live-buses) ·
[Project structure](#-project-structure) ·
[Roadmap](#-roadmap) ·
[Credits](#-credits)

</div>

---

## 📱 The screens

Screenshots from the live app on a phone-sized screen. Each one is explained in the [user flows](#-user-flows) below.

<table>
  <tr>
    <td align="center"><img src="docs/screens/LoginSC.png" width="230" alt="Log in screen"><br><b>Log in</b><br><sub>Friendly pop-ups for every mistake</sub></td>
    <td align="center"><img src="docs/screens/CardSC.png" width="230" alt="My Card screen"><br><b>My Card</b><br><sub>Live balance, expiry, recent trips</sub></td>
    <td align="center"><img src="docs/screens/TopUpSC.png" width="230" alt="Top up screen"><br><b>Top Up</b><br><sub>Circular dial, €5 to €100</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screens/MapSC.png" width="230" alt="Bus map screen"><br><b>Bus map</b><br><sub>Search routes and stops, see live buses</sub></td>
    <td align="center"><img src="docs/screens/TicketSC.png" width="230" alt="Tickets screen"><br><b>Tickets</b><br><sub>QR codes, Valid and Expired</sub></td>
    <td align="center"><img src="docs/screens/HelpSC.png" width="230" alt="Help and Support screen"><br><b>Help &amp; Support</b><br><sub>Searchable FAQ and Contact Support</sub></td>
  </tr>
</table>

<details>
<summary><b>🎨 Colour palette</b> (click to open)</summary>

<br>

| Used for | Colour | Value |
| --- | --- | --- |
| Primary (buttons, card) | ![](https://img.shields.io/badge/%20-%20-c7aeef?style=flat-square) | `#c7aeef` |
| Surface (inputs, panels) | ![](https://img.shields.io/badge/%20-%20-ecdef0?style=flat-square) | `#ecdef0` |
| Text and card ink | ![](https://img.shields.io/badge/%20-%20-3d2a5c?style=flat-square) | `#3d2a5c` |
| TFI / public bus routes | ![](https://img.shields.io/badge/%20-%20-008559?style=flat-square) | `#008559` |
| Citylink routes | ![](https://img.shields.io/badge/%20-%20-ffd700?style=flat-square) | `#ffd700` |
| Live buses | ![](https://img.shields.io/badge/%20-%20-f08a24?style=flat-square) | `#f08a24` |
| You (location) | ![](https://img.shields.io/badge/%20-%20-2563eb?style=flat-square) | `#2563eb` |

Hop's own screens are purple. Bus companies keep their own colours on the map because they are separate from Hop. Shared colours live in `frontend/shared/css/main.css`, map colours at the top of `frontend/map/map.css`.

</details>

---

## 🚀 Try it

**The app is live at [hop-app.freedev.app](https://hop-app.freedev.app/). There is nothing to install.**

1. **Create an account** on the sign-up page. A card type is recommended from your age and student status.
2. **Log in** to see your Hop Card, then **top up** with the demo wallet or a demo card.
3. Open the **map**, pick a route to see live buses, and **buy a ticket** with a QR code.

Good to know:

- Payments are demo only, so nothing real is charged.
- The live site starts with an empty database, so you need to create an account first.
- It runs on free hosting, so the first visit can be slow. Live buses can take about a minute to appear the first time, while the free server wakes up.

<details>
<summary><b>💻 Run your own copy locally (WAMP)</b></summary>

<br>

You need **WampServer** (PHP and MySQL) and a browser. Node.js is only needed for the tests and for rebuilding map data.

**1. Put the project in WAMP.** Clone or copy the repo to `C:\wamp64\www\HopApp`, start WAMP, and open:

```
http://localhost/HopApp/frontend/auth/index.html
```

**2. Set up the database.** In phpMyAdmin create a database called `hop_app_db`, then import `database/hop_app_db.sql`.

> ⚠️ Do **not** import that file into a database you already use. It drops and recreates tables. To start again from a clean copy, drop the old `hop_app_db` first, then import.

**3. Live buses need no setup.** Live positions come from our hosted server, so there is no key to add. Pick one route on the map and buses appear. Details in [Bus map and live buses](#-bus-map-and-live-buses).

**4. Run the tests (optional).**

```bash
npm install
npx playwright install     # first time only
npx playwright test
```

These tests fake the PHP replies, so they need no WAMP and run on GitHub Actions. There are also database tests (`npm run test:db`) that call the real PHP and MySQL, so WAMP must be running. They use a separate `hop_app_test` database, so your own data is never touched.

</details>

---

## 👥 Team and process

Hop App is a team project for the Project Management module at ATU Galway.

**How we work**

- Week-long sprints, with tasks tracked in Jira.
- Each feature is built on its own branch and merged into `main` through a pull request.
- Playwright tests run on GitHub Actions.

<!-- Teammates: fill in your "What they worked on" cell in the table below. -->

| Team member | Role | What they worked on |
| --- | --- | --- |
| **Oleksandra** | Project Owner | Built card expiry, saved payment cards, ticket payment with the Hop Card balance, FAQ and Contact Support, and search in Settings. |
| **Diana** | Scrum Master | Ran the sprints, stand-ups and Jira board, and kept the OneNote records. Built freezing and blocking the card, fast top-up, connecting log in and sign up to the database, recurring top-ups, saving favourite stops and routes, ticket date and time with a QR code for each ticket, and grouping stops with the same name. Also tried out push notifications with Expo Go and fixed the layout on iPhone. |
| **Damon** | DevOps | Hosting: the live site on InfinityFree and the live bus server on Render. The bus map (search, journey planner, live buses, favourites), plus some settings and light and dark mode. |
| **Min** | Tester | | Set up automated testing with Playwright for the project, and wrote and fixed the test cases for pages and databases. Also reviewed and merged pull requests, contributed in setting page, auto-payment when balance low, accessibility routes, bus alerts, login page fixes. |
---

## 🧭 User flows

Click a flow to open it. These are drawn with Mermaid, which GitHub renders for you.

<details open>
<summary><b>Sign up and log in</b></summary>

```mermaid
flowchart TD
    A([Open Hop]) --> B{Have an account?}
    B -- No --> C[Sign up]
    C --> D[Enter details and date of birth]
    D --> E[Eligibility pop-up recommends a card type]
    E --> F{Details valid?}
    F -- No --> G[Friendly pop-up shows exactly what to fix]
    G --> D
    F -- Yes --> H[8-digit card number created]
    B -- Yes --> I[Log in]
    H --> I
    I --> J{Correct email and password?}
    J -- No --> K[One message for both mistakes]
    K --> I
    J -- Yes --> L([Your start page])
```

After logging in you land on your start page. That is **My Card** by default, and you can pick a different one in Settings, Customise app.

</details>

<details>
<summary><b>See your card and top up</b></summary>

```mermaid
flowchart TD
    A([My Card]) --> B[See balance, expiry and recent transactions]
    B --> C[Menu or Top up button]
    C --> D[Drag the dial: €5 to €100]
    D --> E{Pay with}
    E --> F[Saved demo card]
    E --> G[Demo wallet sheet]
    E --> H[Add demo card: brand and last 4 digits only]
    H --> F
    F --> I[Server checks: active card, €1 to €500, key not used before]
    G --> I
    I --> J[Balance updated in a locked database transaction]
    J --> K([Back to My Card with new balance])
```

A dropped connection and a retry can never credit the money twice, because every attempt carries a one-time idempotency key.

</details>

<details>
<summary><b>Card actions</b></summary>

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Frozen: Freeze
    Frozen --> Active: Unfreeze
    Active --> ReportedLost: Report lost
    Active --> ReportedStolen: Report stolen
    Frozen --> ReportedLost: Report lost
    Frozen --> ReportedStolen: Report stolen
    ReportedLost --> [*]: Permanently blocked
    ReportedStolen --> [*]: Permanently blocked
```

Press the card to open the actions. Frozen, lost and stolen cards show a status veil, and the menu adapts to the card's state.

</details>

<details>
<summary><b>Plan a journey and buy a ticket</b></summary>

```mermaid
flowchart TD
    A([Open the map]) --> B[Search a place, bus stop or route number]
    B --> C{What did you pick?}
    C -- A place or a stop --> D[It becomes your destination]
    D --> E{Where do you start?}
    E -- My location is on --> F[From: your location]
    E -- It is off --> G[Search for a start, use my location or drop a pin]
    F --> H[Ways to get there: next bus, walk and ride time, quickest first]
    G --> H
    H --> I[Pick a bus]
    C -- A route --> J[Route, stops and live buses appear]
    J --> K[Choose the From and To stops on that route]
    I --> L[Get a ticket for this journey]
    I --> P([Or just head to the stop and catch it, with live times on the map])
    K --> L
    L --> M([Tickets page opens with your journey])
    M --> N[Pick date, time and passengers, pay from the card balance]
    N --> O([Ticket with QR code in My tickets])
```

The chosen journey is handed to the Tickets page and is checked again there before it is shown. There you pick a date, time and number of passengers, pay from the Hop Card balance, and the ticket appears in My tickets with a QR code. You can also start on the Tickets page: **Buy a ticket** lets you pick a route and its stops directly, and **Plan a journey** there opens the map. Tapping any stop on the map shows the buses that stop there, with next arrivals and delays.

</details>

<details>
<summary><b>My location (always optional)</b></summary>

```mermaid
flowchart TD
    A([First time the map opens]) --> B[Pop-up: Show your location?]
    B -- Not now --> C[Off. Switch stays available]
    B -- Turn on --> D[Browser asks permission]
    D -- Allowed --> E[Blue dot, Stops near you, and your location as the start of a journey]
    D -- Blocked --> F[Switch and locate button grey out and say why]
    C --> G[Switch on at any time]
    G --> D
    E --> H[Switch off]
    H --> C
    F --> I[Allow it in browser site settings]
    I --> E
```

If the browser blocks location, everything that needs it is hidden. Change your mind in the browser's site settings and the map reacts straight away. Your position stays in your browser and is never sent to our servers.

</details>

---

## 🧩 How it fits together

```mermaid
flowchart LR
    subgraph Browser
        UI[HTML, CSS and JavaScript pages]
        MAP[Leaflet map]
    end
    subgraph Host["InfinityFree: hop-app.freedev.app (WAMP when run locally)"]
        FILES[Pages and images in frontend]
        PHP[PHP endpoints in backend/auth]
        DB[(MySQL hop_app_db)]
    end
    subgraph Cloud[Render free tier]
        LIVE[Node live bus server]
    end
    NTA[(Transport API: GTFS-Realtime)]

    UI -- loads pages from --> FILES
    UI -- JSON over fetch --> PHP
    PHP -- PDO --> DB
    MAP -- every 30 s --> LIVE
    LIVE -- key kept here --> NTA
```

- The **logged-in user always comes from the session**, never from the request.
- State-changing endpoints require a JSON `Content-Type` (a simple CSRF guard).
- Balance changes run in a database transaction with a row lock.
- Technical errors go to the PHP error log, never to the person using the app.
- The transport API key lives only on the live server, never in this repo.
- The same code runs on WAMP and on InfinityFree. Only `backend/db_config.local.php` (git-ignored) differs between them.

---

## ✨ Features

| | Feature | Where |
| --- | --- | --- |
| ✅ | Sign up with age-based card recommendation, login with friendly errors | `frontend/auth/` |
| ✅ | **Stay logged in** on a device for 30 days (Settings) | `frontend/setting/stay-logged-in.js`, `backend/auth/stay_logged_in.php` |
| ✅ | Card with 8-digit number, live balance, expiry date, transactions | `frontend/card/` |
| ✅ | Freeze, unfreeze, report lost or stolen | `frontend/card/`, `card_status.php` |
| ✅ | Card tilts in 3D as you move it and springs back flat when you let go | `frontend/card/card.js` |
| ✅ | Top up with a circular dial, saved demo cards, demo wallet | `frontend/topup/` |
| ✅ | Save your own card (brand, last 4 and expiry only) | `frontend/topup/`, `backend/auth/topup.php` |
| ✅ | Recurring top ups (weekly, fortnightly, monthly) and automatic top-up when the balance is low | `frontend/recurring/`, `frontend/setting/automatic-topup.js`, `backend/auth/recurring.php` |
| ✅ | Bus map with one search bar for places, stops and routes | `frontend/map/` |
| ✅ | Journey planner: From and To, which buses go there, waiting time and delays | `frontend/map/`, `journey.js` |
| ✅ | Live bus positions | `backend/live/` (hosted on Render) |
| ✅ | Tap a stop: buses that stop there, next arrivals and delays | `frontend/map/`, `backend/live/` |
| ✅ | **Bus alerts:** a heads-up when a bus is close to your stop or running late | `frontend/map/bus-alerts.js` |
| ✅ | **Favourites:** save routes and stops and find them again at the top of the map | `frontend/map/`, `backend/auth/favourites.php` |
| ✅ | Search routes by number or name, including city buses (Galway 401 to 412, Cork, Limerick, Waterford) | `frontend/map/` |
| ✅ | "Only show wheelchair accessible stops" checkbox for stop search and journeys, accessible stops in purple, ♿ on stop cards (stop data from the NTA PTIMS survey) | `frontend/map/` |
| ✅ | Optional **My location** with nearby stops, and a switch in Settings to turn it off | `frontend/map/`, `frontend/setting/location-setting.js` |
| ✅ | **Buy a ticket** with a date and time, number of passengers, paid from the Hop Card balance, with a QR code | `frontend/tickets/`, `backend/auth/ticket.php` |
| ✅ | Tickets open without signal (the page and the last tickets are kept on the phone) | `frontend/tickets/sw.js` |
| ✅ | **Light and dark mode** (or match the device), kept with the account | `frontend/setting/appearance.js`, `frontend/shared/js/theme.js`, `frontend/shared/css/dark.css` |
| ✅ | **Customise app:** choose the bottom bar buttons, their order and the page the app opens on | `frontend/setting/customise.js`, `backend/auth/nav_settings.php` |
| ✅ | Search inside Settings | `frontend/setting/settings-search.js` |
| ✅ | Change your name, email or password in Settings (email and password need the current password) | `frontend/setting/account.js`, `backend/auth/account.php` |
| ✅ | Help and Support with searchable FAQ and contact support | `frontend/support/` |
| ✅ | **Add to home screen** with the Hop bunny icon on iPhone and Android, opening full screen | `frontend/manifest.webmanifest`, `frontend/shared/img/icons/` |
| ✅ | Accessibility checks and Playwright tests for every page | `tests/`, `tests-db/` |
| 🚧 | Password reset | "Coming soon" pop-up for now |
| 🚧 | Replacement cards in the app | The FAQ points to Contact Support |

**Install it like an app.** Open the site in Safari on iPhone and choose Share, then **Add to Home Screen**. On Android open it in Chrome and choose the menu, then **Install app** (or **Add to home screen**). It needs the HTTPS address. If an older shortcut shows a plain letter instead of the bunny, remove it and add it again.

> **Payments are in demo mode.** `PAYMENTS_MODE` in `backend/auth/topup.php` is `'mock'`. No real payment provider is contacted and no real money moves. "Add demo card" stores only a brand and the last 4 digits, never a full card number. `charge_payment()` is the single place a real provider (for example Stripe in test mode) would be added later.

---

## 🚌 Bus map and live buses

<details open>
<summary><b>Route data</b></summary>

<br>

The split route files in `frontend/map/data/` (`index.json` and `geo-*.json`) are committed, so routes work straight after pulling. Route lines load per region as you need them, and some data is fetched quietly in the background while you log in.

Only the huge source file `routes.geojson` stays out of git. To rebuild the split files, put it in `frontend/map/data/` and run `node build-data.js` from `frontend/map/`.

</details>

<details>
<summary><b>Accessible stops and routes</b></summary>

<br>

The journey panel has an **Only show wheelchair accessible stops** checkbox, under the **My location** switch. When it's ticked:

- the search bar and "Where are you starting from?" only suggest accessible stops, and **Stops near you** only lists accessible ones
- journeys only get on and get off at accessible stops. If no direct bus does that, the panel says so
- a chosen start or destination stop that isn't accessible is cleared, with a short message
- a line under the box says how many stops are marked accessible (for example "Only stops marked wheelchair accessible are shown (2 of 9,500).")

Unticking brings every stop back. Route search is never filtered.

The checkbox is in the map's journey panel (there is no separate menu item or page; `map.html?accessible=1` still opens the map with it ticked). On the map, accessible stops are violet (on a picked route and in **Stops near you**). Stop cards and route pop-ups say "♿ Wheelchair accessible" or "Not wheelchair accessible". If nothing is known about a stop or route, they say nothing.

Access values come from three places. When more than one has a value, the later one in this list wins.

1. **The timetable data (GTFS).** `convert.js` reads `wheelchair_boarding` from `stops.txt` and `wheelchair_accessible` from `trips.txt`. A stop with 0 inside a station takes the station's value. A route counts as accessible only when all its trips are. `build-data.js` saves the value as the last item of each stop and route in `index.json` (0 = not known, 1 = yes, 2 = no). Rebuild with `node convert.js "path/to/GTFS folder"` and then `node build-data.js`. In the November 2026 NTA feed every stop is 0 and trips have no column, so this gives nothing yet.
2. **The NTA stop survey (PTIMS).** This is where most of the stop values come from. Download **PTIMS Map** (`ptims.zip`) from [Transport for Ireland's open data page](https://www.transportforireland.ie/transitData/PT_Data.html), unzip it outside the repo, and from `frontend/map/` run `node import-ptims.js "path/to/ptims folder"`. It fills the `ptims` part of `accessibility.json` from each stop's `WheelchairAccessibility`. The PTIMS `AtcoCode` is our stop id. Stops never surveyed are left as not known, because PTIMS marks them all False. The October 2026 file covers about 12,700 of the map's 13,532 stops. PTIMS has nothing about routes. Run it again when a new file comes out; it keeps your hand-checked values. The data is CC BY 4.0, so the map credits the NTA in its corner.
3. **Checked by hand: the `stops` and `routes` parts of `frontend/map/data/accessibility.json`.** No rebuild is needed. Just edit the file and reload the map. Don't edit the `ptims` part by hand: the next import replaces it.

```json
{
    "stops":  { "8460B525641": true, "8460B5232101": false },
    "routes": { "2_409_c_a": true },
    "ptims":  { "accessible": ["…"], "not_accessible": ["…"] }
}
```

Keys are the stop id and route id from `index.json`. A stop card shows its stop id ("Stop 8460B525641"). To find a route's id, search `index.json` for the route number. `true` (or 1) means accessible and `false` (or 2) means not accessible. Leave out anything you haven't checked. If the file is missing or broken, the map ignores it.

</details>

<details>
<summary><b>Live buses (hosted, no setup for the team)</b></summary>

<br>

Live positions come from a small Node server hosted free on Render at `https://hopapp.onrender.com/api/vehicles`. The same server answers `/api/stop-times?stop_id=…` with the next buses and delays at one stop, read from the transport API's trip-updates feed. The PHP copy on WAMP does not have stop times. It holds the transport API key so nobody else needs one. `map.js` points at it through `HOSTED_LIVE_URL`. Pick one route and buses appear, refreshing every 30 seconds.

- **It sleeps.** Render's free tier sleeps after about 15 minutes idle. The first request afterwards can take around a minute, so the map may say "Live bus positions are not available right now". Wait a minute and pick the route again.
- **🔒 Never commit or paste the API key.** It only goes in Render's environment variables, or in a git-ignored `.env` or `backend/live/config.local.php` for local use.

</details>

<details>
<summary><b>Run the live server yourself (optional)</b></summary>

<br>

**PHP on WAMP:** set `HOSTED_LIVE_URL` in `map.js` to an empty string, then copy `backend/live/config.local.php.example` to `backend/live/config.local.php` and add your key. Failures are logged to `backend/live/live-error.log`.

**Node locally:** in `backend/live/` copy `.env.example` to `.env`, add your key, run `npm install` then `node server.js`, and set `LIVE_URL` in `map.js` to `http://localhost:3000/api/vehicles`.

</details>

<details>
<summary><b>My location</b></summary>

<br>

The first time the map opens it asks whether to show your location. After that:

- The **My location** switch in the map sheet, and the **My location** switch in Settings, turn it on or off at any time. The choice is saved on that device only.
- A round **locate button** under the zoom buttons recentres on you.
- When on you get a **blue dot**, a **Stops near you** list, and your location is used as the starting point when you search for a journey. When it is off, the journey panel asks where you are starting from, with **Use my location** and **Drop a pin on the map** as options.
- If the browser blocks location, the switch and button grey out and say why.
- Browsers only allow location on `https://` or `http://localhost`, so it will not work over a plain `http://` address on your network.

</details>

---

## 📁 Project structure

<details>
<summary><b>Folders at a glance</b></summary>

```
HopApp/
├── frontend/
│   ├── shared/     Design system: main.css, navbar, menu, prefetch, images
│   ├── auth/       Login and sign up
│   ├── card/       My Card (the app home)
│   ├── topup/      Top Up dial and saved cards
│   ├── recurring/  Recurring top up
│   ├── setting/    Settings: account, appearance, customise app, location, stay logged in
│   ├── map/        Bus map, journey planner, live buses, location
│   ├── tickets/    Buy a ticket, My tickets with QR codes, offline copy
│   ├── support/    Help and Support FAQ
│   └── manifest.webmanifest   App name and icons for "Add to home screen"
├── backend/
│   ├── auth/       PHP: signup, login, session, card, top up, tickets, settings
│   ├── live/       Live bus servers (Node hosted, PHP alternative)
│   └── db_connect.php
├── database/       Schema and migrations (each file says what it is for)
├── docs/screens/   Screen previews used in this README
├── tests/          Playwright tests (fake backend)
└── tests-db/       Database tests (real PHP and MySQL on WAMP)
```

</details>

<details>
<summary><b>Backend endpoints</b></summary>

<br>

| File | What it does |
| --- | --- |
| `signup.php` | Validates input, hashes the password, checks for an existing email, creates a unique 8-digit card number and the user |
| `login.php` | Verifies credentials and starts the session. One message for "no such email" and "wrong password" |
| `session.php` | Returns the logged-in user's details, card expiry and wallet balance |
| `transactions.php` | Recent transactions for the logged-in user |
| `topup.php` | `GET` balance and saved cards. `POST` (JSON) `add_card` and `top_up` with strict validation (€1 to €500, idempotency key, active cards only) |
| `card_status.php` | `POST` (JSON) `freeze`, `unfreeze`, `report_lost`, `report_stolen`. Reported cards are permanently blocked |
| `logout.php` | Ends the session |
| `account.php` | Changes name, email or password (email and password need the current password) |
| `ticket.php` | Buys a ticket from the card balance and lists the user's tickets |
| `favourites.php` | Saved routes and stops |
| `recurring.php` | Recurring top up settings (shared rules in `recurring_lib.php`) |
| `user_settings.php` | Automatic top-up preferences and the selected saved card |
| `nav_settings.php` | Bottom bar buttons and start page |
| `theme.php` | Light, dark or match-device choice |
| `stay_logged_in.php` | Turns Stay logged in on or off and manages the saved login |

</details>

<details>
<summary><b>Frontend modules</b></summary>

<br>

- **`frontend/shared/`**: `css/main.css` (variables, resets, forms, buttons, header, slide-out menu), `js/menu.js` (hamburger menu), `js/navbar.js` (bottom navigation), `js/prefetch.js` (quiet background loading), `img/` (optimised `.webp` images, `.png` originals kept).
- **`frontend/auth/`**: login and sign up with an eligibility pop-up (Child, Young Adult, Student, Adult, Free Travel), one reusable `showNotice()` pop-up instead of browser alerts, and a live "passwords match" hint.
- **`frontend/card/`**: card face, balance, transactions, status veil and the actions drop-down. Refreshes the balance whenever the page is shown.
- **`frontend/topup/`**: circular dial (drag, tap or arrow keys), saved cards, "Add demo card", demo wallet sheet.
- **`frontend/setting/`**: Settings page, account details, appearance, customise app, My location switch, stay logged in, and a search box over all of them.
- **`frontend/recurring/`**: recurring top up form and summary (Review, then Confirm).
- **`frontend/support/`**: accordion FAQ with search. To add questions edit the `faqSections` list at the top of `support.js`.
- **`frontend/map/`**: `map.js` (Leaflet map, route and stop search, bus finder, stop card, live buses, location), `build-data.js` (builds the per-region data files and files city buses under their city).
- **`frontend/tickets/`**: Buy a ticket (date, time, passengers, pay from the balance) and My tickets with QR codes. `sw.js` keeps a copy so tickets open offline.

</details>

---

## 🛣️ Roadmap

- [x] Authentication and card experience
- [x] Top up (demo mode), card freeze and reporting
- [x] Bus map with route data for all of Ireland
- [x] Journey planner and Tickets hand-off
- [x] Live buses and optional My location
- [x] Stop card with next buses and delays
- [x] Buy the ticket you planned, with a date, time and QR code
- [x] Light and dark mode, Customise app, Stay logged in, recurring top ups, favourites and bus alerts
- [x] Hosted on InfinityFree with live buses from Render, installable on iPhone and Android
- [ ] Password reset
- [ ] Replacement cards in the app (the FAQ points to Contact Support for now)
- [ ] Real payments (the demo mode in `topup.php` is the single place to swap in a provider)

---

## 🙏 Credits

- **Bus routes, timetables and live positions:** open data from the National Transport Authority (NTA) and Transport for Ireland (GTFS and GTFS-Realtime). The wheelchair accessibility data comes from the NTA's PTIMS survey, licensed CC BY 4.0.
- **Map tiles:** © Esri, DeLorme, NAVTEQ (Light Gray Canvas base map).
- **Place search:** Photon, built on © OpenStreetMap contributors.
- **Map library:** Leaflet.

---

<div align="center">

Made at ATU Galway · Payments are demo only · Please never commit API keys

</div>
