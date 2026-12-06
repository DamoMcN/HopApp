-- Migration (hop_app_db): allows the "Report stolen" card status.
-- The same change is already included in hop_app_db.sql for fresh installs. Safe to run more than once.

ALTER TABLE `users`
  MODIFY `card_status` enum('active','frozen','reported_lost','reported_stolen')
  COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active';
