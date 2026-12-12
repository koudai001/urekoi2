import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { createMatch, createUserWithProfile } from "../../test/factories";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

let app: AppType;
let db: Db;
let userId: string;
let partner: string;
let matchId: number;
let sockets: ReturnType<typeof fakeUserSockets>;

// テストごとに空の DB を作り、自分と相手をマッチさせ、偽物の UserSocket を用意する
beforeEach(async () => {
  const created = await createTestApp();
  app = created.app;
  db = created.db;
  userId = await createUserWithProfile(db, "自分");
  partner = await createUserWithProfile(db, "相手");
  matchId = await createMatch(app, userId, partner);
  sockets = fakeUserSockets();
});

// 本物の UserSocket の代わり。ユーザーごとに、notify で知らされたものを覚える
function fakeUserSockets() {
  const notifies = new Map<string, ReturnType<typeof vi.fn>>();
  const binding = {
    getByName: (userId: string) => {
      const notify = notifies.get(userId) ?? vi.fn(async () => {});
      notifies.set(userId, notify);
      return { notify };
    },
  };
  // その人に知らされたもの
  const notifiedTo = (userId: string) =>
    notifies.get(userId)?.mock.calls.map((call) => call[0]) ?? [];
  return { binding, notifiedTo };
}

// id の user として、マッチにメッセージを送る
function sendMessage(
  id: string,
  targetMatchId: number,
  json = { body: "こんにちは", clientId: "c1" },
) {
  const client = testClient(
    app,
    { IMAGE_BASE_URL: "https://img.test", USER_SOCKET: sockets.binding },
    undefined,
    { headers: authHeaders(id) },
  );
  return client.api.matches[":matchId"].messages.$post({
    param: { matchId: String(targetMatchId) },
    json,
  });
}

// 一覧の写し（user_match）の、ある人の行を読む
function userMatchOf(id: string) {
  return db.query.userMatch.findFirst({ where: { userId: id, matchId } });
}

describe("POST /api/matches/:matchId/messages", () => {
  describe("送る", () => {
    it("送ると 201 で、保存したメッセージが返り、message に入る", async () => {
      const res = await sendMessage(userId, matchId);
      if (res.status !== 201) {
        throw new Error(`Expected 201, received ${res.status}`);
      }

      const body = await res.json();
      expect(body).toMatchObject({ from: "me", body: "こんにちは" });
      expect(await db.query.message.findMany()).toMatchObject([
        { id: body.id, matchId, senderUserId: userId, body: "こんにちは" },
      ]);
    });
  });

  describe("一覧の写し（user_match）", () => {
    it("相手の未読が 1 になり、最後に送った人と動きがあった時刻が変わる", async () => {
      await sendMessage(userId, matchId);
      const [saved] = await db.query.message.findMany();

      expect(await userMatchOf(partner)).toMatchObject({
        unreadCount: 1,
        lastSenderUserId: userId,
        lastActivityAt: saved.createdAt,
      });
      expect(await userMatchOf(userId)).toMatchObject({
        unreadCount: 0,
        lastSenderUserId: userId,
      });
    });
  });

  describe("UserSocket に知らせる", () => {
    it("自分には me、相手には partner として知らせる", async () => {
      await sendMessage(userId, matchId);

      expect(sockets.notifiedTo(userId)).toMatchObject([
        {
          type: "message",
          matchId,
          message: { from: "me", body: "こんにちは" },
        },
      ]);
      expect(sockets.notifiedTo(partner)).toMatchObject([
        {
          type: "message",
          matchId,
          message: { from: "partner", body: "こんにちは" },
        },
      ]);
    });
  });

  describe("再送", () => {
    it("同じ clientId で送り直しても、1通のまま・未読は増えない・知らせない", async () => {
      const first = await sendMessage(userId, matchId);
      const resent = await sendMessage(userId, matchId);

      expect(await resent.json()).toEqual(await first.json());
      expect(await db.query.message.findMany()).toHaveLength(1);
      expect((await userMatchOf(partner))?.unreadCount).toBe(1);
      expect(sockets.notifiedTo(partner)).toHaveLength(1);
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
      const res = await sendMessage(userId, matchId, {
        body: "   ",
        clientId: "c1",
      });
      expect(res.status).toBe(400);
    });
  });
});
