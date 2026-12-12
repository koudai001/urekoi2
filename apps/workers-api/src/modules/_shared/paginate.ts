import { and, eq, lt, or, type SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

// 前ページ最終行の、並べるのに使った時刻 + id
export type Cursor = { sortedAt: Date; id: number };

// "ミリ秒:id" を base64 にした不透明な文字列
export function encodeCursor(sortedAt: Date, id: number): string {
  return btoa(`${sortedAt.getTime()}:${id}`);
}

// 壊れたカーソルは undefined を返す
export function decodeCursor(value: string): Cursor | undefined {
  try {
    const [time, id] = atob(value).split(":").map(Number);
    if (!Number.isFinite(time) || !Number.isInteger(id)) return undefined;
    return { sortedAt: new Date(time), id };
  } catch {
    return undefined;
  }
}

// limit + 1 件取った行を、今回返す行と次のカーソルに分ける（続きがなければ nextCursor は null）。sortedAtOf は行から並べた時刻を取り出す
export function paginate<T extends { id: number }>(
  rows: T[],
  limit: number,
  sortedAtOf: (row: T) => Date,
): { items: T[]; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  const nextCursor =
    hasMore && last !== undefined
      ? encodeCursor(sortedAtOf(last), last.id)
      : null;
  return { items, nextCursor };
}

// 新しい順（sortedAt, id の降順）で、カーソルの次の行からにする条件
export function afterCursor(
  cursor: Cursor | undefined,
  sortedAt: SQLiteColumn,
  id: SQLiteColumn,
): SQL | undefined {
  if (cursor === undefined) return undefined;
  return or(
    lt(sortedAt, cursor.sortedAt),
    and(eq(sortedAt, cursor.sortedAt), lt(id, cursor.id)),
  );
}
