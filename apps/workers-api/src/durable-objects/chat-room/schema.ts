import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// 部屋のメッセージ。id が部屋の中の通し番号（並び順と cursor に使う）
export const message = sqliteTable(
  "message",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    senderUserId: text("sender_user_id").notNull(),
    body: text("body").notNull(),
    // 送る側が作る id。送り直しても二重に入らないようにする
    clientId: text("client_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  // 同じ人が同じ clientId で送ったものは1通まで（送り直しを見分ける）
  (table) => [
    uniqueIndex("message_sender_client_idx").on(
      table.senderUserId,
      table.clientId,
    ),
    // 新しい順に、続きから読む用
    index("message_created_idx").on(table.createdAt, table.id),
  ],
);

// 部屋の2人と、それぞれがどこまで読んだか
export const readState = sqliteTable("read_state", {
  userId: text("user_id").primaryKey(),
  lastReadMessageId: integer("last_read_message_id").notNull().default(0),
});
