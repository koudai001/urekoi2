import { desc } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { like, user } from "../../db/schema";
import { createTestDb } from "../../test/test-db";
import { afterCursor, decodeCursor, encodeCursor, paginate } from "./paginate";

describe("encodeCursor / decodeCursor", () => {
  it("encode したものを decode すると元に戻る", () => {
    const sortedAt = new Date("2026-12-05T11:26:00.123Z");
    expect(decodeCursor(encodeCursor(sortedAt, 42))).toEqual({
      sortedAt,
      id: 42,
    });
  });

  it.each([
    ["base64 でない", "%%%"],
    ["区切りがない", btoa("123")],
    ["時刻が数字でない", btoa("abc:1")],
    ["id が整数でない", btoa("123:1.5")],
  ])("壊れたカーソル（%s）→ undefined", (_, value) => {
    expect(decodeCursor(value)).toBeUndefined();
  });
});

describe("paginate", () => {
  const row = (id: number) => ({ id, createdAt: new Date(id * 1000) });

  it("limit + 1 件ある → limit 件を返し、最後の行から nextCursor を作る", () => {
    const { items, nextCursor } = paginate(
      [row(3), row(2), row(1)],
      2,
      (r) => r.createdAt,
    );
    expect(items.map((r) => r.id)).toEqual([3, 2]);
    expect(nextCursor && decodeCursor(nextCursor)).toEqual({
      sortedAt: row(2).createdAt,
      id: 2,
    });
  });

  it("limit 件以下 → 全部返し、nextCursor は null", () => {
    const { items, nextCursor } = paginate(
      [row(2), row(1)],
      2,
      (r) => r.createdAt,
    );
    expect(items.map((r) => r.id)).toEqual([2, 1]);
    expect(nextCursor).toBeNull();
  });

  it("0 件 → 空で、nextCursor は null", () => {
    expect(
      paginate([], 2, (r: { id: number; createdAt: Date }) => r.createdAt),
    ).toEqual({ items: [], nextCursor: null });
  });
});

describe("afterCursor", () => {
  it("カーソルがない → 条件なし", () => {
    expect(afterCursor(undefined, like.createdAt, like.id)).toBeUndefined();
  });

  it("新しい順で、カーソルの次の行から返す（同じ createdAt なら id の大きい順）", async () => {
    const db = await createTestDb();
    const ids = ["a", "b", "c", "to"];
    await db
      .insert(user)
      .values(
        ids.map((id) => ({ id, name: id, email: `${id}@test.example.com` })),
      );
    const older = new Date("2026-12-01T00:00:00Z");
    const newer = new Date("2026-12-02T00:00:00Z");
    const [a, b, c] = await db
      .insert(like)
      .values([
        { fromUserId: "a", toUserId: "to", createdAt: older },
        { fromUserId: "b", toUserId: "to", createdAt: newer },
        { fromUserId: "c", toUserId: "to", createdAt: newer },
      ])
      .returning({ id: like.id });

    // c をページの最後とすると、次は同じ時刻の b と、古い a
    const rows = await db
      .select({ id: like.id })
      .from(like)
      .where(
        afterCursor({ sortedAt: newer, id: c.id }, like.createdAt, like.id),
      )
      .orderBy(desc(like.createdAt), desc(like.id));
    expect(rows.map((r) => r.id)).toEqual([b.id, a.id]);
  });
});
