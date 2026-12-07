import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import { match } from "./match";

// トークのメッセージ
export const message = sqliteTable(
  "message",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    matchId: integer("match_id")
      .notNull()
      .references(() => match.id, { onDelete: "cascade" }),
    senderUserId: text("sender_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    // 送る側が作る id。同じ人が同じ clientId で送り直しても、二重に入らないようにする
    clientId: text("client_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    // 送り直しを見分ける（同じマッチ・同じ人・同じ clientId は1通まで）
    uniqueIndex("message_match_sender_client_idx").on(
      table.matchId,
      table.senderUserId,
      table.clientId,
    ),
    // トークのメッセージを、新しい順に続きから読む
    index("message_match_created_idx").on(
      table.matchId,
      table.createdAt,
      table.id,
    ),
  ],
);
