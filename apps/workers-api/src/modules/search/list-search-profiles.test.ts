import { eq } from "drizzle-orm";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type { AppType } from "../../app";
import { profile, profileImage, user } from "../../db/schema";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";
import type { TestDb } from "../../test/test-db";

// ユーザーとプロフィールを DB に直接作る（作った順に新しくなる）
async function createUserWithProfile(
  db: TestDb,
  nickname: string,
): Promise<string> {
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
    birthdate: "1980-01-01",
    prefectureCode: 13,
  });
  return id;
}

let client: ReturnType<typeof testClient<AppType>>;
let db: TestDb;
let myId: string;
let olderId: string;
let newerId: string;

// テストごとに空の DB を作り、自分 → 相手A → 相手B の順に作って、自分として呼ぶクライアントを用意する
beforeEach(async () => {
  const created = await createTestApp();
  db = created.db;
  myId = await createUserWithProfile(db, "自分");
  olderId = await createUserWithProfile(db, "相手A");
  newerId = await createUserWithProfile(db, "相手B");
  client = testClient(
    created.app,
    { IMAGE_BASE_URL: "https://img.test" },
    undefined,
    { headers: authHeaders(myId) },
  );
});

describe("GET /api/search", () => {
  it("写真は並び順どおりに url 付きで返る", async () => {
    const [older] = await db
      .select({ id: profile.id })
      .from(profile)
      .where(eq(profile.userId, olderId));
    // わざと逆の順で入れる
    await db.insert(profileImage).values([
      { profileId: older.id, imageKey: "key-b", sortOrder: 1 },
      { profileId: older.id, imageKey: "key-a", sortOrder: 0 },
    ]);

    const res = await client.api.search.$get({ query: {} });
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }
    const { profiles } = await res.json();
    const urlsOf = (id: string) =>
      profiles.find((p) => p.userId === id)?.images.map((i) => i.url);
    expect(urlsOf(olderId)).toEqual([
      "https://img.test/key-a",
      "https://img.test/key-b",
    ]);
    // 写真がない人は空
    expect(urlsOf(newerId)).toEqual([]);
  });

  it("自分がいいね済みの人は出さない", async () => {
    await client.api.likes.$post({ json: { toUserId: newerId } });

    const res = await client.api.search.$get({ query: {} });
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }
    const ids = (await res.json()).profiles.map((p) => p.userId);
    expect(ids).toEqual([olderId]);
  });

  it("正常 → 200 + 新しい順で、自分は含まない", async () => {
    const res = await client.api.search.$get({ query: { limit: "2" } });
    expect(res.status).toBe(200);
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }

    const body = await res.json();
    const ids = body.profiles.map((p) => p.userId);
    expect(ids).toEqual([newerId, olderId]);
    expect(ids).not.toContain(myId);
  });

  it("nextCursor を渡す → 次のページを返す", async () => {
    const first = await client.api.search.$get({ query: { limit: "1" } });
    if (first.status !== 200) {
      throw new Error(`Expected 200, received ${first.status}`);
    }
    const firstBody = await first.json();
    expect(firstBody.profiles.map((p) => p.userId)).toEqual([newerId]);
    expect(firstBody.nextCursor).not.toBeNull();

    const second = await client.api.search.$get({
      query: { limit: "1", cursor: firstBody.nextCursor ?? "" },
    });
    if (second.status !== 200) {
      throw new Error(`Expected 200, received ${second.status}`);
    }
    const secondBody = await second.json();
    expect(secondBody.profiles.map((p) => p.userId)).toEqual([olderId]);
  });

  it("最後のページ → nextCursor が null", async () => {
    const res = await client.api.search.$get({ query: { limit: "2" } });
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }
    const body = await res.json();
    expect(body.profiles).toHaveLength(2);
    expect(body.nextCursor).toBeNull();
  });

  it("limit を指定 → その件数だけ返す", async () => {
    const res = await client.api.search.$get({ query: { limit: "1" } });
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }
    const body = await res.json();
    expect(body.profiles).toHaveLength(1);
  });

  it("不正な cursor → 400", async () => {
    const res = await client.api.search.$get({
      query: { cursor: "invalid" },
    });
    expect(res.status).toBe(400);
  });
});
