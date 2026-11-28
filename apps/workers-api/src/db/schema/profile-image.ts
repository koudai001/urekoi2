import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profile } from "./profile";

// プロフィール画像（urekoi(Go版)の models.ProfileImage と同じ構成）
export const profileImage = sqliteTable(
  "profile_image",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profile.id, { onDelete: "cascade" }),
    imageKey: text("image_key").notNull(), // R2 上のファイル名
    sortOrder: integer("sort_order").notNull(), // 0 が先頭（メインの写真）
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [index("profile_image_profileId_idx").on(table.profileId)],
);
