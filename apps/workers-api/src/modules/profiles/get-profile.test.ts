import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type { AppType } from "../../app";
import { profile, profileImage, user } from "../../db/schema";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";
import type { TestDb } from "../../test/test-db";

// 任意項目まで全部埋めた相手のプロフィール
const fullProfile = {
  nickname: "相手",
  gender: "female",
  birthdate: "1980-01-01",
  prefectureCode: 13,
  bio: "よろしくお願いします",
  occupation: "会社員",
  hometown: "東京都",
  bloodType: "A",
  mbti: "INFP",
  bodyType: "普通",
  education: "大卒",
  holiday: "土日",
  alcohol: "たまに",
  smoking: "吸わない",
  heightCm: 160,
} as const;

// ユーザーとプロフィールを DB に直接作り、user の id とプロフィールの id を返す
async function createUserWithProfile(
  db: TestDb,
  values: Omit<typeof profile.$inferInsert, "userId">,
) {
  const userId = crypto.randomUUID();
  await db.insert(user).values({
    id: userId,
    name: values.nickname,
    email: `test-${userId}@test.example.com`,
  });
  const [created] = await db
    .insert(profile)
    .values({ userId, ...values })
    .returning({ id: profile.id });
  if (created === undefined) throw new Error("profile の作成に失敗");
  return { userId, profileId: created.id };
}

let client: ReturnType<typeof testClient<AppType>>;
let guestClient: ReturnType<typeof testClient<AppType>>;
let db: TestDb;
let otherProfileId: number;
let otherUserId: string;

// テストごとに空の DB を作り、自分と相手を作って、自分として呼ぶクライアントを用意する
beforeEach(async () => {
  const created = await createTestApp();
  const app = created.app;
  db = created.db;
  const me = await createUserWithProfile(db, {
    nickname: "自分",
    gender: "male",
    birthdate: "1975-01-01",
    prefectureCode: 13,
  });
  const other = await createUserWithProfile(db, fullProfile);
  otherProfileId = other.profileId;
  otherUserId = other.userId;
  client = testClient(app, { IMAGE_BASE_URL: "https://img.test" }, undefined, {
    headers: authHeaders(me.userId),
  });
  guestClient = testClient(app);
});

describe("GET /api/profiles/{id}", () => {
  it("未ログイン → 401", async () => {
    const res = await guestClient.api.profiles[":id"].$get({
      param: { id: String(otherProfileId) },
    });
    expect(res.status).toBe(401);
  });

  it("正常 → 200 + 相手のプロフィール", async () => {
    const res = await client.api.profiles[":id"].$get({
      param: { id: String(otherProfileId) },
    });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toMatchObject({
      id: otherProfileId,
      ...fullProfile,
      liked: false,
    });
  });

  it("自分がいいね済みなら liked: true", async () => {
    await client.api.likes.$post({ json: { toUserId: otherUserId } });

    const res = await client.api.profiles[":id"].$get({
      param: { id: String(otherProfileId) },
    });
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }
    expect((await res.json()).liked).toBe(true);
  });

  it("写真は並び順どおりに url 付きで返る", async () => {
    // わざと逆の順で入れる
    await db.insert(profileImage).values([
      { profileId: otherProfileId, imageKey: "key-b", sortOrder: 1 },
      { profileId: otherProfileId, imageKey: "key-a", sortOrder: 0 },
    ]);

    const res = await client.api.profiles[":id"].$get({
      param: { id: String(otherProfileId) },
    });
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }
    expect((await res.json()).images.map((i) => i.url)).toEqual([
      "https://img.test/key-a",
      "https://img.test/key-b",
    ]);
  });

  it("存在しない id → 404", async () => {
    const res = await client.api.profiles[":id"].$get({
      param: { id: "99999" },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("数値でない id → 400", async () => {
    const res = await client.api.profiles[":id"].$get({
      param: { id: "abc" },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: { code: "validation_error" },
    });
  });
});
