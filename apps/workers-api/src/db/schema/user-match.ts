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

// ユーザーごとのマッチ。1つのマッチにつき、2人それぞれから見た行を1つずつ持つ
export const userMatch = sqliteTable(
  "user_match",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    matchId: integer("match_id")
      .notNull()
      .references(() => match.id, { onDelete: "cascade" }),
    partnerUserId: text("partner_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // マッチした時刻
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    // 最後に動きがあった時刻（最初はマッチした時刻、メッセージが来るたびに更新）。一覧の並び順に使う
    lastActivityAt: integer("last_activity_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    // 未読の数（相手から届いて、まだ読んでいないメッセージの数）
    unreadCount: integer("unread_count").notNull().default(0),
    // どのメッセージまで読んだか（message.id。まだ何も読んでいなければ 0）
    lastReadMessageId: integer("last_read_message_id").notNull().default(0),
    // 最後にメッセージを送った人。null ならまだメッセージがない
    lastSenderUserId: text("last_sender_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    // 同じマッチは1人1行まで
    uniqueIndex("user_match_user_match_idx").on(table.userId, table.matchId),
    // 自分のマッチを、動きがあった新しい順に続きから読む用
    index("user_match_user_activity_idx").on(
      table.userId,
      table.lastActivityAt,
      table.id,
    ),
  ],
);
