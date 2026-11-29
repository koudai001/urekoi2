import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { profileImage, user } from "../../db/schema";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

let client: ReturnType<typeof testClient<AppType>>;
let guestClient: ReturnType<typeof testClient<AppType>>;
let db: Db;
let userId: string;

// テストごとに空の DB を作り、user を作ってその user として呼ぶクライアントを用意する
beforeEach(async () => {
  const created = await createTestApp();
  db = created.db;
  userId = crypto.randomUUID();
  await db.insert(user).values({
    id: userId,
    name: "テストユーザー",
    email: `test-${userId}@test.example.com`,
  });
  client = testClient(
    created.app,
    { IMAGE_BASE_URL: "https://img.test" },
    undefined,
    { headers: authHeaders(userId) },
  );
  guestClient = testClient(created.app);
});

const validBody = {
  nickname: "テスト太郎",
  gender: "male" as const,
  birthdate: "1990-01-01",
  prefectureCode: 13,
};

describe("GET /api/myprofile", () => {
  it("未ログイン → 401", async () => {
    const res = await guestClient.api.myprofile.$get();
    expect(res.status).toBe(401);
  });

  it("プロフィール未作成 → 404", async () => {
    const res = await client.api.myprofile.$get();
    expect(res.status).toBe(404);
  });

  it("正常 → 200 + 作成済みのプロフィール", async () => {
    await client.api.myprofile.$post({ json: validBody });

    const res = await client.api.myprofile.$get();
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toMatchObject({ userId, nickname: "テスト太郎", images: [] });
  });

  it("画像は sortOrder 順で、url 付きで返る", async () => {
    const createdRes = await client.api.myprofile.$post({ json: validBody });
    if (createdRes.status !== 201) {
      throw new Error(`Expected 201, received ${createdRes.status}`);
    }
    const { id: profileId } = await createdRes.json();
    // わざと逆の順で入れる
    await db.insert(profileImage).values([
      { profileId, imageKey: "key-b", sortOrder: 1 },
      { profileId, imageKey: "key-a", sortOrder: 0 },
    ]);

    const res = await client.api.myprofile.$get();
    if (res.status !== 200) {
      throw new Error(`Expected 200, received ${res.status}`);
    }
    const body = await res.json();
    expect(body.images.map((i) => i.url)).toEqual([
      "https://img.test/key-a",
      "https://img.test/key-b",
    ]);
  });
});
