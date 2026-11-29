CREATE TABLE `profile_image` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`profile_id` integer NOT NULL,
	`image_key` text NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `fk_profile_image_profile_id_profile_id_fk` FOREIGN KEY (`profile_id`) REFERENCES `profile`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `profile_image_profileId_idx` ON `profile_image` (`profile_id`);