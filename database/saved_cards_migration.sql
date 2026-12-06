-- Saved cards: adds exp_month and exp_year to saved_cards so a user can save their own
-- card and see its expiry. Teammates with an existing database run this once; fresh
-- installs from hop_app_db.sql already include the columns.
-- Only brand, last 4 digits and expiry are stored. The full number and CVC never are.

ALTER TABLE `saved_cards`
  ADD COLUMN `exp_month` tinyint DEFAULT NULL AFTER `last4`,
  ADD COLUMN `exp_year` smallint DEFAULT NULL AFTER `exp_month`;
