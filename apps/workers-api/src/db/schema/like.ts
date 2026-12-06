import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth";

export const like = sqliteTable(
  "like",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    // 同じ相手には1回まで
    uniqueIndex("like_from_to_idx").on(table.fromUserId, table.toUserId),
    // もらったいいねを、新しい順に続きから読む用
    index("like_to_created_idx").on(table.toUserId, table.createdAt, table.id),
    // 自分にはいいねできない
    check("like_no_self", sql`${table.fromUserId} <> ${table.toUserId}`),
  ],
);
