-- SQLite は今の時刻を初期値にする列を ALTER TABLE で足せないので、表を作り直す
ALTER TABLE `user_match` RENAME TO `user_match_old`;--> statement-breakpoint
CREATE TABLE `user_match` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`user_id` text NOT NULL,
	`match_id` integer NOT NULL,
	`partner_user_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`last_activity_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`unread_count` integer DEFAULT 0 NOT NULL,
	`last_sender_user_id` text,
	CONSTRAINT `fk_user_match_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_match_match_id_match_id_fk` FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_match_partner_user_id_user_id_fk` FOREIGN KEY (`partner_user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_match_last_sender_user_id_user_id_fk` FOREIGN KEY (`last_sender_user_id`) REFERENCES `user`(`id`) ON DELETE SET NULL
);--> statement-breakpoint
-- 中身を写す。last_activity_at はマッチした時刻から始める
INSERT INTO `user_match` (`id`, `user_id`, `match_id`, `partner_user_id`, `created_at`, `last_activity_at`)
SELECT `id`, `user_id`, `match_id`, `partner_user_id`, `created_at`, `created_at` FROM `user_match_old`;--> statement-breakpoint
DROP TABLE `user_match_old`;--> statement-breakpoint
CREATE UNIQUE INDEX `user_match_user_match_idx` ON `user_match` (`user_id`,`match_id`);--> statement-breakpoint
CREATE INDEX `user_match_user_activity_idx` ON `user_match` (`user_id`,`last_activity_at`,`id`);
