CREATE TABLE `message` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`sender_user_id` text NOT NULL,
	`body` text NOT NULL,
	`client_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `read_state` (
	`user_id` text PRIMARY KEY,
	`last_read_message_id` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `message_sender_client_idx` ON `message` (`sender_user_id`,`client_id`);--> statement-breakpoint
CREATE INDEX `message_created_idx` ON `message` (`created_at`,`id`);