import { eq } from "drizzle-orm";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { profile, profileImage, user } from "../../db/schema";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

let app: AppType;
let db: Db;
let client: ReturnType<typeof testClient<AppType>>;
let userId: string;

// テストごとに空の DB を作り、プロフィールのある user を作って、その user として呼ぶクライアントを用意する
beforeEach(async () => {
  const created = await createTestApp();
  app = created.app;
  db = created.db;
  userId = await createUserWithProfile("自分");
  client = clientAs(userId);
});

// 指定した user として呼ぶクライアント
function clientAs(id: string) {
  return testClient(app, { IMAGE_BASE_URL: "https://img.test" }, undefined, {
    headers: authHeaders(id),
  });
}

// プロフィールのある user を作って id を返す
async function createUserWithProfile(nickname: string) {
  const id = crypto.randomUUID();
  await db.insert(user).values({
    id,
    name: nickname,
    email: `test-${id}@test.example.com`,
  });
  await db.insert(profile).values({
    userId: id,
    nickname,
    gender: "female",
    birthdate: "1990-01-01",
    prefectureCode: 13,
  });
  return id;
}

// from の user から to の user へいいねを送る
async function sendLike(from: string, to: string) {
  const res = await clientAs(from).api.likes.$post({ json: { toUserId: to } });
  expect(res.status).toBe(201);
}

// a と b をマッチさせる（お互いにいいねを送る）
async function createMatch(a: string, b: string) {
  await sendLike(a, b);
  await sendLike(b, a);
}

// マッチの一覧を読み、200 であることを確かめて中身を返す
async function listMatches(query: { limit?: string; cursor?: string } = {}) {
  const res = await client.api.matches.$get({ query });
  if (res.status !== 200) {
    throw new Error(`Expected 200, received ${res.status}`);
  }
  return res.json();
}

describe("GET /api/matches", () => {
  describe("出す人・出さない人", () => {
    it("自分が user1 でも user2 でも、相手を返す", async () => {
      // id の大小に関係なく出ることを見るため、相手を何人か作る
      const partners = await Promise.all(
        ["相手A", "相手B", "相手C", "相手D"].map(createUserWithProfile),
      );
      for (const p of partners) await createMatch(userId, p);

      const { matches } = await listMatches();
      expect(matches.map((m) => m.partner.nickname).sort()).toEqual([
        "相手A",
        "相手B",
        "相手C",
        "相手D",
      ]);
    });

    it("ほかの人どうしのマッチは出さない", async () => {
      const a = await createUserWithProfile("相手A");
      const b = await createUserWithProfile("相手B");
      await createMatch(a, b);

      const { matches } = await listMatches();
      expect(matches).toEqual([]);
    });
  });

  describe("メッセージの状態", () => {
    it("マッチした直後は、未読 0・メッセージなし・動きはマッチした時刻", async () => {
      const a = await createUserWithProfile("相手A");
      await createMatch(userId, a);

      const { matches } = await listMatches();
      expect(matches[0]).toMatchObject({
        unreadCount: 0,
        lastMessageFrom: null,
        lastActivityAt: matches[0].matchedAt,
      });
    });
  });

  describe("並び順と写真", () => {
    it("マッチした新しい順に返す", async () => {
      const a = await createUserWithProfile("相手A");
      const b = await createUserWithProfile("相手B");
      await createMatch(userId, a);
      await createMatch(userId, b);

      const { matches } = await listMatches();
      expect(matches.map((m) => m.partner.nickname)).toEqual([
        "相手B",
        "相手A",
      ]);
    });

    it("相手のメインの写真（並び順の先頭）を url で返す", async () => {
      const a = await createUserWithProfile("相手A");
      const [found] = await db
        .select({ id: profile.id })
        .from(profile)
        .where(eq(profile.userId, a));
      await db.insert(profileImage).values([
        { profileId: found.id, imageKey: "key-b", sortOrder: 1 },
        { profileId: found.id, imageKey: "key-a", sortOrder: 0 },
      ]);
      await createMatch(userId, a);

      const { matches } = await listMatches();
      expect(matches[0].partner.imageUrl).toBe("https://img.test/key-a");
    });

    it("写真がない相手は imageUrl が null", async () => {
      const a = await createUserWithProfile("相手A");
      await createMatch(userId, a);

      const { matches } = await listMatches();
      expect(matches[0].partner.imageUrl).toBeNull();
    });
  });

  describe("ページ分け", () => {
    it("limit と cursor で、続きを順に読める", async () => {
      const a = await createUserWithProfile("相手A");
      const b = await createUserWithProfile("相手B");
      await createMatch(userId, a);
      await createMatch(userId, b);

      const first = await listMatches({ limit: "1" });
      expect(first.matches.map((m) => m.partner.nickname)).toEqual(["相手B"]);
      expect(first.nextCursor).not.toBeNull();

      const second = await listMatches({
        limit: "1",
        cursor: first.nextCursor ?? "",
      });
      expect(second.matches.map((m) => m.partner.nickname)).toEqual(["相手A"]);
      expect(second.nextCursor).toBeNull();
    });
  });

  describe("入力エラー", () => {
    it("不正な cursor → 400", async () => {
      const res = await client.api.matches.$get({
        query: { cursor: "invalid" },
      });
      expect(res.status).toBe(400);
    });
  });
});
