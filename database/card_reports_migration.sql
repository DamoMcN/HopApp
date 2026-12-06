-- Report stolen: extends the users card status so a card can be marked as stolen.
-- Teammates with an existing database run this once (safe to repeat); fresh installs
-- from hop_app_db.sql already include it.

ALTER TABLE `users`
  MODIFY `card_status` enum('active','frozen','reported_lost','reported_stolen')
  COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active';
