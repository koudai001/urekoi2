import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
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

// 送る API が知らせる UserSocket の代わり。何もしない
const userSockets = {
  getByName: () => ({ notify: async () => {} }),
};

// テストごとに空の DB を作り、自分と相手をマッチさせる
beforeEach(async () => {
  const created = await createTestApp();
  app = created.app;
  db = created.db;
  userId = await createUserWithProfile(db, "自分");
  partner = await createUserWithProfile(db, "相手");
  matchId = await createMatch(app, userId, partner);
});

// id の user として呼ぶクライアント
function clientAs(id: string) {
  return testClient(
    app,
    { IMAGE_BASE_URL: "https://img.test", USER_SOCKET: userSockets },
    undefined,
    { headers: authHeaders(id) },
  );
}

// id の user として、マッチにメッセージを送る
async function send(id: string, targetMatchId: number, body: string) {
  const res = await clientAs(id).api.matches[":matchId"].messages.$post({
    param: { matchId: String(targetMatchId) },
    json: { body, clientId: crypto.randomUUID() },
  });
  expect(res.status).toBe(201);
}

// id の user として、マッチのメッセージを読み、200 であることを確かめて中身を返す
async function listMessages(
  id: string,
  targetMatchId: number,
  query: { limit?: string; cursor?: string } = {},
) {
  const res = await clientAs(id).api.matches[":matchId"].messages.$get({
    param: { matchId: String(targetMatchId) },
    query,
  });
  if (res.status !== 200) {
    throw new Error(`Expected 200, received ${res.status}`);
  }
  return res.json();
}

describe("GET /api/matches/:matchId/messages", () => {
  describe("読む", () => {
    it("新しい順に返り、自分が送ったものは me、相手が送ったものは partner", async () => {
      await send(userId, matchId, "わたしから");
      await send(partner, matchId, "あいてから");

      const { messages } = await listMessages(userId, matchId);
      expect(messages.map((m) => [m.from, m.body])).toEqual([
        ["partner", "あいてから"],
        ["me", "わたしから"],
      ]);
    });

    it("ほかのマッチのメッセージは出ない", async () => {
      const other = await createUserWithProfile(db, "ほかの人");
      const otherMatchId = await createMatch(app, userId, other);
      await send(userId, otherMatchId, "ほかのトーク");

      const { messages } = await listMessages(userId, matchId);
      expect(messages).toEqual([]);
    });
  });

  describe("ページ分け", () => {
    it("limit と cursor で、続きを古い方へ順に読める", async () => {
      await send(userId, matchId, "1通目");
      await send(userId, matchId, "2通目");

      const first = await listMessages(userId, matchId, { limit: "1" });
      expect(first.messages.map((m) => m.body)).toEqual(["2通目"]);
      expect(first.nextCursor).not.toBeNull();

      const second = await listMessages(userId, matchId, {
        limit: "1",
        cursor: first.nextCursor ?? "",
      });
      expect(second.messages.map((m) => m.body)).toEqual(["1通目"]);
      expect(second.nextCursor).toBeNull();
    });
  });

  describe("読めないとき", () => {
    it("当事者でなければ 404", async () => {
      const res = await clientAs(userId).api.matches[":matchId"].messages.$get({
        param: { matchId: "9999" },
        query: {},
      });
      expect(res.status).toBe(404);
    });

    it("不正な cursor → 400", async () => {
      const res = await clientAs(userId).api.matches[":matchId"].messages.$get({
        param: { matchId: String(matchId) },
        query: { cursor: "invalid" },
      });
      expect(res.status).toBe(400);
    });
  });
});
