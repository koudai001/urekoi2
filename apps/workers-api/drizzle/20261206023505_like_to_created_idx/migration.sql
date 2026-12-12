DROP INDEX IF EXISTS `like_to_idx`;--> statement-breakpoint
CREATE INDEX `like_to_created_idx` ON `like` (`to_user_id`,`created_at`,`id`);