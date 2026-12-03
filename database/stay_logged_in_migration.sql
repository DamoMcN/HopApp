-- Stay logged in: lets a person stay logged in on a device for 30 days.
-- Run this once on a database made before this feature (phpMyAdmin > the database > SQL, or Import).
-- A database made from the current hop_app_db.sql already has both parts.
-- The settings table comes from nav_settings_migration.sql, so run that first if it is missing.

ALTER TABLE `settings`
  ADD COLUMN `stay_logged_in` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Keep this person logged in on their devices for 30 days.';

CREATE TABLE IF NOT EXISTS `login_tokens` (
  `token_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `selector` char(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`token_id`),
  UNIQUE KEY `selector` (`selector`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `login_tokens_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
