import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { createMatch, createUserWithProfile } from "../../test/factories";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

// 部屋の DO が返すメッセージの形
type RoomMessage = {
  id: number;
  senderUserId: string;
  body: string;
  clientId: string;
  createdAt: Date;
};

let app: AppType;
let db: Db;
let userId: string;
let room: ReturnType<typeof fakeChatRoom>;

// テストごとに空の DB を作り、プロフィールのある user と、偽物の部屋を用意する
beforeEach(async () => {
  const created = await createTestApp();
  app = created.app;
  db = created.db;
  userId = await createUserWithProfile(db, "自分");
  room = fakeChatRoom([]);
});

// 本物の DO の代わり。呼ばれ方は vi.fn() で確かめる
function fakeChatRoom(messages: RoomMessage[]) {
  const stub = {
    ensureReadStates: vi.fn(async () => {}),
    listMessages: vi.fn(async () => ({ messages, nextCursor: null })),
  };
  const binding = { getByName: vi.fn(() => stub) };
  return { binding, stub };
}

// 指定した user として呼ぶクライアント（env.CHAT_ROOM に偽物の部屋を渡す）
function clientAs(id: string) {
  return testClient(
    app,
    { IMAGE_BASE_URL: "https://img.test", CHAT_ROOM: room.binding },
    undefined,
    { headers: authHeaders(id) },
  );
}

// id の user として、マッチのメッセージを読む
function listMessages(
  id: string,
  matchId: number,
  query: { cursor?: string } = {},
) {
  return clientAs(id).api.matches[":matchId"].messages.$get({
    param: { matchId: String(matchId) },
    query,
  });
}

describe("GET /api/matches/:matchId/messages", () => {
  describe("当事者でないとき", () => {
    it("当事者でなければ 404（確かめ方は openChatRoom のテストにある）", async () => {
      const res = await listMessages(userId, 9999);
      expect(res.status).toBe(404);
    });
  });

  describe("返す形", () => {
    it("自分が送ったものは me、相手が送ったものは partner。時刻は文字列", async () => {
      const partner = await createUserWithProfile(db, "相手");
      const matchId = await createMatch(app, userId, partner);
      const createdAt = new Date("2026-12-06T10:00:00.000Z");
      room = fakeChatRoom([
        {
          id: 2,
          senderUserId: partner,
          body: "あいてから",
          clientId: "c2",
          createdAt,
        },
        {
          id: 1,
          senderUserId: userId,
          body: "わたしから",
          clientId: "c1",
          createdAt,
        },
      ]);

      const res = await listMessages(userId, matchId);
      if (res.status !== 200)
        throw new Error(`Expected 200, received ${res.status}`);

      expect(await res.json()).toEqual({
        messages: [
          {
            id: 2,
            from: "partner",
            body: "あいてから",
            createdAt: "2026-12-06T10:00:00.000Z",
          },
          {
            id: 1,
            from: "me",
            body: "わたしから",
            createdAt: "2026-12-06T10:00:00.000Z",
          },
        ],
        nextCursor: null,
      });
    });
  });

  describe("入力エラー", () => {
    it("不正な cursor → 400", async () => {
      const partner = await createUserWithProfile(db, "相手");
      const matchId = await createMatch(app, userId, partner);

      const res = await listMessages(userId, matchId, { cursor: "invalid" });
      expect(res.status).toBe(400);
    });
  });
});
