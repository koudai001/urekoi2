CREATE TABLE `user_match` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`user_id` text NOT NULL,
	`match_id` integer NOT NULL,
	`partner_user_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `fk_user_match_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_match_match_id_match_id_fk` FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_match_partner_user_id_user_id_fk` FOREIGN KEY (`partner_user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_match_user_match_idx` ON `user_match` (`user_id`,`match_id`);--> statement-breakpoint
CREATE INDEX `user_match_user_created_idx` ON `user_match` (`user_id`,`created_at`,`id`);--> statement-breakpoint
-- すでにあるマッチから、2人それぞれの行を作る
INSERT INTO `user_match` (`user_id`, `match_id`, `partner_user_id`, `created_at`)
SELECT `user1_id`, `id`, `user2_id`, `created_at` FROM `match`
UNION ALL
SELECT `user2_id`, `id`, `user1_id`, `created_at` FROM `match`;
