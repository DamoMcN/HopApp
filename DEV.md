# Developer notes

Extra setup details for the team. The main [README](README.md) covers what the app does and how to try it.

## Already have a local database?

If you already have a `hop_app_db` from an earlier version, run these once in phpMyAdmin (SQL tab), in order, instead of importing the full dump. Do **not** import `database/hop_app_db.sql` into a database you already use: it drops and recreates tables.

| # | File | If you skip it |
| --- | --- | --- |
| 1 | `database/topup_migration.sql` | Top up and saved cards fail |
| 2 | `database/card_reports_migration.sql` | **Report lost / stolen** fails |
| 3 | `database/card_expiry_migration.sql` | **Logging in bounces you straight back to the login page** |
| 4 | `database/saved_cards_migration.sql` | Saving your own card fails |
| 5 | `database/recurring_topups_migration.sql` | Recurring top ups fail |
| 6 | `database/ticket_travel_time_migration.sql` | Buying a ticket fails (no date and time saved) |
| 7 | `database/ticket_passengers_migration.sql` | Buying a ticket for more than one person fails (run after 6) |
| 8 | `database/favourites_migration.sql` | Saving favourites says "Favourites aren't available right now" |
| 9 | `database/nav_settings_migration.sql` | Customise app (bottom bar, start page, appearance) does not save |
| 10 | `database/stay_logged_in_migration.sql` | **Stay logged in** fails (run after 9) |
| 11 | `database/user_preferences_migration.sql` | Automatic top-up preferences and the chosen saved card do not save |

Each file starts with a comment saying what it is for. They are safe to run in this order, and a fresh import of `hop_app_db.sql` already includes all of them.

## Database tests

```bash
npm run test:db
```

These call the real PHP and MySQL, so WAMP must be running. They build a separate `hop_app_test` database from `database/hop_app_db.sql`, so your `hop_app_db` data is never touched. While they run, a git-ignored `backend/db_config.local.php` points the PHP at `hop_app_test`; it is deleted when they finish. They are in `tests-db/` and cover sign up, log in and out, top up and card status.

If this folder is not at `C:\wamp64\www\...`, set `HOP_APP_URL` (for example `http://localhost/HopApp/HopApp-tests/`); see `tests-db/db.js` for the other settings.
