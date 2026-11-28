import { eq } from "drizzle-orm";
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

// 先頭が png の目印になっている、最小の画像っぽいファイル
const pngFile = () =>
  new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])], "a.png", {
    type: "image/png",
  });

// テストごとに空の DB と R2 を作り、user を作ってその user として呼ぶクライアントを用意する
beforeEach(async () => {
  const created = await createTestApp();
  db = created.db;
  r2 = createInMemoryR2();
  userId = crypto.randomUUID();
  await db.insert(user).values({
    id: userId,
    name: "テストユーザー",
    email: `test-${userId}@test.example.com`,
  });
  client = testClient(
    created.app,
    { STORAGE: r2, IMAGE_BASE_URL: "https://img.test" },
    undefined,
    {
      headers: authHeaders(userId),
    },
  );
});

// 自分のプロフィールを作って id を返す
async function createMyProfile() {
  const [row] = await db
    .insert(profile)
    .values({
      userId,
      nickname: "テスト太郎",
      gender: "male",
      birthdate: "1990-01-01",
      prefectureCode: 13,
    })
    .returning();
  return row.id;
}

describe("POST /api/myprofile/images", () => {
  it("正常 → 201、R2 と DB に1件ずつ", async () => {
    const profileId = await createMyProfile();
    const res = await client.api.myprofile.images.$post({
      form: { file: pngFile() },
    });
    expect(res.status).toBe(201);
    if (res.status !== 201) {
      throw new Error(`Expected 201, received ${res.status}`);
    }

    const body = await res.json();
    expect(body.sortOrder).toBe(0);
    expect(body.url).toBe(`https://img.test/${body.imageKey}`);
    expect(r2.store.get(body.imageKey)?.contentType).toBe("image/png");

    const rows = await db
      .select()
      .from(profileImage)
      .where(eq(profileImage.profileId, profileId));
    expect(rows).toHaveLength(1);
  });

  it("中身が画像でない → 415、R2 に保存しない", async () => {
    await createMyProfile();
    const file = new File(["hello"], "a.png", { type: "image/png" });
    const res = await client.api.myprofile.images.$post({ form: { file } });
    expect(res.status).toBe(415);
    expect(await res.json()).toMatchObject({
      error: { code: "unsupported_media_type" },
    });
    expect(r2.store.size).toBe(0);
  });

  it("5MB を超える → 413", async () => {
    await createMyProfile();
    const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "a.png");
    const res = await client.api.myprofile.images.$post({ form: { file } });
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({
      error: { code: "payload_too_large" },
    });
  });

  it("プロフィールがない → 404", async () => {
    const res = await client.api.myprofile.images.$post({
      form: { file: pngFile() },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("既に6枚ある → 409、R2 に保存しない", async () => {
    const profileId = await createMyProfile();
    await db.insert(profileImage).values(
      [0, 1, 2, 3, 4, 5].map((i) => ({
        profileId,
        imageKey: `key-${i}`,
        sortOrder: i,
      })),
    );
    const res = await client.api.myprofile.images.$post({
      form: { file: pngFile() },
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: "conflict" } });
    expect(r2.store.size).toBe(0);
  });

  it("5枚のときに2枚同時に送っても、追加されるのは1枚だけ", async () => {
    const profileId = await createMyProfile();
    await db.insert(profileImage).values(
      [0, 1, 2, 3, 4].map((i) => ({
        profileId,
        imageKey: `key-${i}`,
        sortOrder: i,
      })),
    );

    const responses = await Promise.all([
      client.api.myprofile.images.$post({ form: { file: pngFile() } }),
      client.api.myprofile.images.$post({ form: { file: pngFile() } }),
    ]);

    // どちらが先に処理されるかは毎回違うので、並べ替えてから比べる
    expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
    const rows = await db
      .select()
      .from(profileImage)
      .where(eq(profileImage.profileId, profileId));
    expect(rows).toHaveLength(6);
    // 断られた方のファイルは R2 から消えている
    expect(r2.store.size).toBe(1);
  });

  it("途中の番号が抜けていても、sortOrder は最後の次になる", async () => {
    const profileId = await createMyProfile();
    await db.insert(profileImage).values([
      { profileId, imageKey: "key-0", sortOrder: 0 },
      { profileId, imageKey: "key-2", sortOrder: 2 },
    ]);
    const res = await client.api.myprofile.images.$post({
      form: { file: pngFile() },
    });
    expect(res.status).toBe(201);
    if (res.status !== 201) {
      throw new Error(`Expected 201, received ${res.status}`);
    }

    const body = await res.json();
    expect(body.sortOrder).toBe(3);
  });
});
