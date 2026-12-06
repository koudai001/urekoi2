import { and, eq, lt, or, type SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

// 前ページ最終行の createdAt + id
export type Cursor = { createdAt: Date; id: number };

// "ミリ秒:id" を base64 にした不透明な文字列
export function encodeCursor(createdAt: Date, id: number): string {
  return btoa(`${createdAt.getTime()}:${id}`);
}

// 壊れたカーソルは undefined を返す
export function decodeCursor(value: string): Cursor | undefined {
  try {
    const [time, id] = atob(value).split(":").map(Number);
    if (!Number.isFinite(time) || !Number.isInteger(id)) return undefined;
    return { createdAt: new Date(time), id };
  } catch {
    return undefined;
  }
}

// limit + 1 件取った行を、今回返す行と次のカーソルに分ける（続きがなければ nextCursor は null）
export function paginate<T extends { createdAt: Date; id: number }>(
  rows: T[],
  limit: number,
): { items: T[]; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  const nextCursor =
    hasMore && last !== undefined
      ? encodeCursor(last.createdAt, last.id)
      : null;
  return { items, nextCursor };
}

// 新しい順（createdAt, id の降順）で、カーソルの次の行からにする条件
export function afterCursor(
  cursor: Cursor | undefined,
  table: { createdAt: SQLiteColumn; id: SQLiteColumn },
): SQL | undefined {
  if (cursor === undefined) return undefined;
  return or(
    lt(table.createdAt, cursor.createdAt),
    and(eq(table.createdAt, cursor.createdAt), lt(table.id, cursor.id)),
  );
}
