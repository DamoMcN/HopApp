-- Ticket passengers: adds tickets.passengers so one ticket can cover several people.
-- Teammates with an existing database run this once, after ticket_travel_time_migration.sql.

ALTER TABLE `tickets`
  ADD COLUMN `passengers` tinyint unsigned NOT NULL DEFAULT 1 COMMENT 'How many people the ticket is for.' AFTER `travel_at`;
