CREATE TABLE `message` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`match_id` integer NOT NULL,
	`sender_user_id` text NOT NULL,
	`body` text NOT NULL,
	`client_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `fk_message_match_id_match_id_fk` FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_message_sender_user_id_user_id_fk` FOREIGN KEY (`sender_user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `user_match` ADD `last_read_message_id` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `message_match_sender_client_idx` ON `message` (`match_id`,`sender_user_id`,`client_id`);--> statement-breakpoint
CREATE INDEX `message_match_created_idx` ON `message` (`match_id`,`created_at`,`id`);