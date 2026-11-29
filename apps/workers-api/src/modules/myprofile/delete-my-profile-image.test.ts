import { asc, eq } from "drizzle-orm";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { profile, profileImage, user } from "../../db/schema";
import {
  createInMemoryR2,
  type InMemoryR2Bucket,
} from "../../test/in-memory-r2";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

let client: ReturnType<typeof testClient<AppType>>;
let db: Db;
let r2: InMemoryR2Bucket;
let userId: string;

// テストごとに空の DB と R2 を作り、user を作ってその user として呼ぶクライアントを用意する
beforeEach(async () => {
  const created = await createTestApp();
  db = created.db;
  r2 = createInMemoryR2();
  userId = await createUser();
  client = testClient(
    created.app,
    { STORAGE: r2, IMAGE_BASE_URL: "https://img.test" },
    undefined,
    { headers: authHeaders(userId) },
  );
});

// user を作って id を返す
async function createUser() {
  const id = crypto.randomUUID();
  await db.insert(user).values({
    id,
    name: "テストユーザー",
    email: `test-${id}@test.example.com`,
  });
  return id;
}

// 指定した user のプロフィールを作って id を返す
async function createProfile(ownerId: string) {
  const [row] = await db
    .insert(profile)
    .values({
      userId: ownerId,
      nickname: "テスト太郎",
      gender: "male",
      birthdate: "1990-01-01",
      prefectureCode: 13,
    })
    .returning();
  return row.id;
}

// 写真を並び順どおりに DB と R2 に入れ、作った行を返す
async function addImages(profileId: number, keys: string[]) {
  for (const key of keys) {
    await r2.put(key, new Uint8Array([1]));
  }
  return db
    .insert(profileImage)
    .values(keys.map((imageKey, i) => ({ profileId, imageKey, sortOrder: i })))
    .returning();
}

describe("DELETE /api/myprofile/images/:id", () => {
  it("正常 → 204、行と R2 のファイルが消え、残りが 0 から振り直される", async () => {
    const profileId = await createProfile(userId);
    const [a, b, c] = await addImages(profileId, ["key-a", "key-b", "key-c"]);

    const res = await client.api.myprofile.images[":id"].$delete({
      param: { id: String(b.id) },
    });
    expect(res.status).toBe(204);

    const rows = await db
      .select({ id: profileImage.id, sortOrder: profileImage.sortOrder })
      .from(profileImage)
      .where(eq(profileImage.profileId, profileId))
      .orderBy(asc(profileImage.sortOrder));
    expect(rows).toEqual([
      { id: a.id, sortOrder: 0 },
      { id: c.id, sortOrder: 1 },
    ]);
    expect(r2.store.has("key-b")).toBe(false);
    expect(r2.store.has("key-a")).toBe(true);
  });

  it("メインの写真 → 409、何も消えない", async () => {
    const profileId = await createProfile(userId);
    const [main] = await addImages(profileId, ["key-a", "key-b"]);

    const res = await client.api.myprofile.images[":id"].$delete({
      param: { id: String(main.id) },
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: "conflict" } });

    const rows = await db
      .select()
      .from(profileImage)
      .where(eq(profileImage.profileId, profileId));
    expect(rows).toHaveLength(2);
    expect(r2.store.has("key-a")).toBe(true);
  });

  it("他人の写真 → 404、他人の写真は消えない", async () => {
    await createProfile(userId);
    const otherProfileId = await createProfile(await createUser());
    const [, otherImage] = await addImages(otherProfileId, [
      "other-a",
      "other-b",
    ]);

    const res = await client.api.myprofile.images[":id"].$delete({
      param: { id: String(otherImage.id) },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });

    const rows = await db
      .select()
      .from(profileImage)
      .where(eq(profileImage.profileId, otherProfileId));
    expect(rows).toHaveLength(2);
    expect(r2.store.has("other-b")).toBe(true);
  });

  it("存在しない id → 404", async () => {
    await createProfile(userId);
    const res = await client.api.myprofile.images[":id"].$delete({
      param: { id: "99999" },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("プロフィールがない → 404", async () => {
    const res = await client.api.myprofile.images[":id"].$delete({
      param: { id: "1" },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });
});
