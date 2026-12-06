-- Ticket travel time (SCRUM-120): adds tickets.travel_at, the date and time a ticket is
-- for, stored as Irish local time and valid for 90 minutes from then. Teammates with an
-- existing database run this once.

ALTER TABLE `tickets`
  ADD COLUMN `travel_at` datetime DEFAULT NULL COMMENT 'Irish local time the ticket is for. Valid for 90 minutes from then.' AFTER `route`,
  ADD KEY `user_travel` (`user_id`, `travel_at`);
