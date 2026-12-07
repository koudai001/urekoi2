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

// id の user として、マッチにメッセージを送り、保存したメッセージの id を返す
async function send(id: string, body: string) {
  const res = await clientAs(id).api.matches[":matchId"].messages.$post({
    param: { matchId: String(matchId) },
    json: { body, clientId: crypto.randomUUID() },
  });
  if (res.status !== 201) {
    throw new Error(`Expected 201, received ${res.status}`);
  }
  return (await res.json()).id;
}

// id の user として、マッチのメッセージを既読にする
function markRead(id: string, targetMatchId = matchId) {
  return clientAs(id).api.matches[":matchId"].messages.read.$post({
    param: { matchId: String(targetMatchId) },
  });
}

// 一覧の写し（user_match）の、ある人の行を読む
function userMatchOf(id: string) {
  return db.query.userMatch.findFirst({ where: { userId: id, matchId } });
}

describe("POST /api/matches/:matchId/messages/read", () => {
  it("既読にすると、自分の未読が 0 になり、既読の位置が一番新しいメッセージになる（相手の行は変わらない）", async () => {
    await send(partner, "1通目");
    const latestId = await send(partner, "2通目");

    const res = await markRead(userId);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ lastReadMessageId: latestId });
    expect(await userMatchOf(userId)).toMatchObject({
      unreadCount: 0,
      lastReadMessageId: latestId,
    });
    expect(await userMatchOf(partner)).toMatchObject({ lastReadMessageId: 0 });
  });

  it("メッセージがなければ、既読の位置は 0", async () => {
    const res = await markRead(userId);

    expect(await res.json()).toEqual({ lastReadMessageId: 0 });
  });

  it("当事者でなければ 404", async () => {
    const res = await markRead(userId, 9999);
    expect(res.status).toBe(404);
  });
});
