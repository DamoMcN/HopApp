-- Stay logged in: adds the settings.stay_logged_in flag and the login_tokens table so a
-- user can remain logged in on a device for 30 days. Teammates with an older database
-- run this once; fresh installs from hop_app_db.sql already include both parts.
-- Requires nav_settings_migration.sql to have been applied first (it creates settings).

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
