import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { createMatch, createUserWithProfile } from "../../test/factories";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

const createdAt = new Date("2026-12-06T10:00:00.000Z");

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
  room = fakeChatRoom(true);
});

// 本物の DO の代わり。created で、新しく保存できたか（false なら再送）を決める
function fakeChatRoom(created: boolean) {
  const stub = {
    ensureReadStates: vi.fn(async () => {}),
    sendMessage: vi.fn(
      async (input: {
        senderUserId: string;
        body: string;
        clientId: string;
      }) => ({
        message: { id: 1, ...input, createdAt },
        created,
      }),
    ),
  };
  const binding = { getByName: vi.fn(() => stub) };
  return { binding, stub };
}

// id の user として、マッチにメッセージを送る
function sendMessage(id: string, targetMatchId: number, body = "こんにちは") {
  const client = testClient(
    app,
    { IMAGE_BASE_URL: "https://img.test", CHAT_ROOM: room.binding },
    undefined,
    { headers: authHeaders(id) },
  );
  return client.api.matches[":matchId"].messages.$post({
    param: { matchId: String(targetMatchId) },
    json: { body, clientId: "c1" },
  });
}

// 一覧の写し（user_match）の、ある人の行を読む
function userMatchOf(id: string) {
  return db.query.userMatch.findFirst({ where: { userId: id, matchId } });
}

describe("POST /api/matches/:matchId/messages", () => {
  describe("送る", () => {
    it("送ると 201 で、保存したメッセージが返る", async () => {
      const res = await sendMessage(userId, matchId);

      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({
        id: 1,
        from: "me",
        body: "こんにちは",
        createdAt: "2026-12-06T10:00:00.000Z",
      });
      expect(room.stub.sendMessage).toHaveBeenCalledWith({
        senderUserId: userId,
        body: "こんにちは",
        clientId: "c1",
      });
    });
  });

  describe("一覧の写し（user_match）", () => {
    it("新しく保存できたら、相手の未読が 1 になり、最後に送った人と動きがあった時刻が変わる", async () => {
      await sendMessage(userId, matchId);

      expect(await userMatchOf(partner)).toMatchObject({
        unreadCount: 1,
        lastSenderUserId: userId,
        lastActivityAt: createdAt,
      });
      expect(await userMatchOf(userId)).toMatchObject({
        unreadCount: 0,
        lastSenderUserId: userId,
        lastActivityAt: createdAt,
      });
    });

    it("再送なら、未読は増えない", async () => {
      room = fakeChatRoom(false);

      await sendMessage(userId, matchId);

      expect(await userMatchOf(partner)).toMatchObject({
        unreadCount: 0,
        lastSenderUserId: null,
      });
    });
  });

  describe("当事者でないとき", () => {
    it("当事者でなければ 404", async () => {
      const res = await sendMessage(userId, 9999);
      expect(res.status).toBe(404);
    });
  });

  describe("入力エラー", () => {
    it("本文が空なら 400", async () => {
      const res = await sendMessage(userId, matchId, "   ");
      expect(res.status).toBe(400);
    });
  });
});
