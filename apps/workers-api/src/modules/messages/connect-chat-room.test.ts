import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { USER_ID_HEADER } from "../../durable-objects/chat-room/headers";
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

// 本物の DO の代わり。受け取ったリクエストを覚え、決まった返事を返す（Node では 101 と WebSocket を作れないので 200）
function fakeChatRoom() {
  const stub = {
    ensureReadStates: vi.fn(async () => {}),
    fetch: vi.fn(
      async (_request: Request) => new Response("部屋の返事", { status: 200 }),
    ),
  };
  const binding = { getByName: vi.fn(() => stub) };
  return { binding, stub };
}

// id の user として、マッチの部屋に WebSocket でつなぐリクエストを送る
function connect(
  id: string,
  targetMatchId: number,
  headers: Record<string, string> = { Upgrade: "websocket" },
) {
  const client = testClient(
    app,
    { IMAGE_BASE_URL: "https://img.test", CHAT_ROOM: room.binding },
    undefined,
    { headers: authHeaders(id) },
  );
  return client.api.matches[":matchId"].messages.ws.$get(
    { param: { matchId: String(targetMatchId) } },
    { headers },
  );
}

// 部屋の fetch に渡されたリクエストの X-User-Id
function passedUserId() {
  const request = room.stub.fetch.mock.calls[0]?.[0];
  return request?.headers.get(USER_ID_HEADER);
}

describe("GET /api/matches/:matchId/messages/ws", () => {
  describe("部屋に渡すもの", () => {
    it("当事者なら、確かめた user id を付けて部屋に渡し、部屋の返事をそのまま返す", async () => {
      const res = await connect(userId, matchId);

      expect(passedUserId()).toBe(userId);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe("部屋の返事");
    });

    it("別の人の X-User-Id を付けてきても、確かめた user id で上書きする", async () => {
      await connect(userId, matchId, {
        Upgrade: "websocket",
        [USER_ID_HEADER]: partner,
      });

      expect(passedUserId()).toBe(userId);
    });
  });

  describe("つなげないとき", () => {
    it("Upgrade: websocket がなければ 426（部屋は開かない）", async () => {
      const res = await connect(userId, matchId, {});

      expect(res.status).toBe(426);
      expect(room.binding.getByName).not.toHaveBeenCalled();
    });

    it("当事者でなければ 404", async () => {
      const res = await connect(userId, 9999);

      expect(res.status).toBe(404);
    });
  });
});
