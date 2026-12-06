import { and, eq } from "drizzle-orm";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { userMatch } from "../../db/schema";
import { createMatch, createUserWithProfile } from "../../test/factories";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

let app: AppType;
let db: Db;
let userId: string;
let partner: string;
let matchId: number;
let room: ReturnType<typeof fakeChatRoom>;

// テストごとに空の DB を作り、自分と相手をマッチさせ、偽物の部屋を用意する
beforeEach(async () => {
  const created = await createTestApp();
  app = created.app;
  db = created.db;
  userId = await createUserWithProfile(db, "自分");
  partner = await createUserWithProfile(db, "相手");
  matchId = await createMatch(app, userId, partner);
  room = fakeChatRoom();
});

// 本物の DO の代わり。呼ばれ方は vi.fn() で確かめる
function fakeChatRoom() {
  const stub = {
    ensureReadStates: vi.fn(async () => {}),
    markRead: vi.fn(async () => ({ lastReadMessageId: 3 })),
  };
  const binding = { getByName: vi.fn(() => stub) };
  return { binding, stub };
}

// id の user として、マッチのメッセージを既読にする
function markRead(id: string, targetMatchId: number) {
  const client = testClient(
    app,
    { IMAGE_BASE_URL: "https://img.test", CHAT_ROOM: room.binding },
    undefined,
    { headers: authHeaders(id) },
  );
  return client.api.matches[":matchId"].messages.read.$post({
    param: { matchId: String(targetMatchId) },
  });
}

// 一覧の写し（user_match）の、ある人の未読を入れる
function setUnread(id: string, unreadCount: number) {
  return db
    .update(userMatch)
    .set({ unreadCount })
    .where(and(eq(userMatch.userId, id), eq(userMatch.matchId, matchId)));
}

// 一覧の写し（user_match）の、ある人の未読を読む
async function unreadOf(id: string) {
  const row = await db.query.userMatch.findFirst({
    where: { userId: id, matchId },
  });
  return row?.unreadCount;
}

describe("POST /api/matches/:matchId/messages/read", () => {
  it("既読にすると 200 で、自分の未読が 0 になる（相手の未読は変わらない）", async () => {
    await setUnread(userId, 2);
    await setUnread(partner, 1);

    const res = await markRead(userId, matchId);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ lastReadMessageId: 3 });
    expect(await unreadOf(userId)).toBe(0);
    expect(await unreadOf(partner)).toBe(1);
  });

  it("部屋の markRead に、自分の user id を渡す", async () => {
    await markRead(userId, matchId);

    expect(room.stub.markRead).toHaveBeenCalledWith(userId);
  });

  it("当事者でなければ 404", async () => {
    const res = await markRead(userId, 9999);
    expect(res.status).toBe(404);
  });
});
