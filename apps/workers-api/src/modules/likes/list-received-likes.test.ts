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

// 指定した user として呼ぶクライアント（相手からいいねを送るときに使う）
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

// もらったいいねの一覧を読み、200 であることを確かめて中身を返す
async function listReceived(query: { limit?: string; cursor?: string } = {}) {
  const res = await client.api.likes.received.$get({ query });
  if (res.status !== 200) {
    throw new Error(`Expected 200, received ${res.status}`);
  }
  return res.json();
}

describe("GET /api/likes/received", () => {
  describe("出す人・出さない人", () => {
    it("自分にいいねをくれた人を返す", async () => {
      const a = await createUserWithProfile("相手A");
      await sendLike(a, userId);

      const { profiles } = await listReceived();
      expect(profiles.map((p) => p.userId)).toEqual([a]);
    });

    it("自分が送っただけのいいねは出さない", async () => {
      const c = await createUserWithProfile("相手C");
      await sendLike(userId, c);

      const { profiles } = await listReceived();
      expect(profiles).toEqual([]);
    });

    it("いいねを返した人（マッチした人）は出さない", async () => {
      const a = await createUserWithProfile("相手A");
      await sendLike(a, userId);
      await sendLike(userId, a);

      const { profiles } = await listReceived();
      expect(profiles).toEqual([]);
    });
  });

  describe("並び順と写真", () => {
    it("いいねをもらった新しい順に返す", async () => {
      const a = await createUserWithProfile("相手A");
      const b = await createUserWithProfile("相手B");
      await sendLike(a, userId);
      await sendLike(b, userId);

      const { profiles } = await listReceived();
      expect(profiles.map((p) => p.userId)).toEqual([b, a]);
    });

    it("写真は並び順どおりに url 付きで返る", async () => {
      const a = await createUserWithProfile("相手A");
      const [found] = await db
        .select({ id: profile.id })
        .from(profile)
        .where(eq(profile.userId, a));
      await db.insert(profileImage).values([
        { profileId: found.id, imageKey: "key-b", sortOrder: 1 },
        { profileId: found.id, imageKey: "key-a", sortOrder: 0 },
      ]);
      await sendLike(a, userId);

      const { profiles } = await listReceived();
      expect(profiles[0].images.map((i) => i.url)).toEqual([
        "https://img.test/key-a",
        "https://img.test/key-b",
      ]);
    });
  });

  describe("ページ分け", () => {
    it("limit と cursor で、続きを順に読める", async () => {
      const a = await createUserWithProfile("相手A");
      const b = await createUserWithProfile("相手B");
      await sendLike(a, userId);
      await sendLike(b, userId);

      const first = await listReceived({ limit: "1" });
      expect(first.profiles.map((p) => p.userId)).toEqual([b]);
      expect(first.nextCursor).not.toBeNull();

      const second = await listReceived({
        limit: "1",
        cursor: first.nextCursor ?? "",
      });
      expect(second.profiles.map((p) => p.userId)).toEqual([a]);
      expect(second.nextCursor).toBeNull();
    });
  });

  describe("入力エラー", () => {
    it("不正な cursor → 400", async () => {
      const res = await client.api.likes.received.$get({
        query: { cursor: "invalid" },
      });
      expect(res.status).toBe(400);
    });
  });
});
