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

// お互いにいいねした2人（urekoi(Go版)の models.Match と同じ構成）
export const match = sqliteTable(
  "match",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    // 同じ2人の重複を防ぐため、user1 には id の小さい方を入れる
    user1Id: text("user1_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    user2Id: text("user2_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    // 同じ2人の組は1つまで。user1 の側から探すときにも使う
    uniqueIndex("match_pair_idx").on(table.user1Id, table.user2Id),
    // user2 の側から探す用
    index("match_user2_idx").on(table.user2Id),
    check("match_order", sql`${table.user1Id} < ${table.user2Id}`),
  ],
);
