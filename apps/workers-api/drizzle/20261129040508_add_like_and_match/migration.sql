CREATE TABLE `like` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`from_user_id` text NOT NULL,
	`to_user_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `fk_like_from_user_id_user_id_fk` FOREIGN KEY (`from_user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_like_to_user_id_user_id_fk` FOREIGN KEY (`to_user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT "like_no_self" CHECK("from_user_id" <> "to_user_id")
);
--> statement-breakpoint
CREATE TABLE `match` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`user1_id` text NOT NULL,
	`user2_id` text NOT NULL,
	`matched_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `fk_match_user1_id_user_id_fk` FOREIGN KEY (`user1_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_match_user2_id_user_id_fk` FOREIGN KEY (`user2_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT "match_order" CHECK("user1_id" < "user2_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `like_from_to_idx` ON `like` (`from_user_id`,`to_user_id`);--> statement-breakpoint
CREATE INDEX `like_to_idx` ON `like` (`to_user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `match_pair_idx` ON `match` (`user1_id`,`user2_id`);--> statement-breakpoint
CREATE INDEX `match_user2_idx` ON `match` (`user2_id`);