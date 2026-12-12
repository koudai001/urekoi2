import { and, eq } from "drizzle-orm";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { like, match, user } from "../../db/schema";
import { createUserWithProfile } from "../../test/factories";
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
  userId = await createUserWithProfile(db, "テスト太郎", { gender: "male" });
  client = clientAs(userId);
});

// 指定した user として呼ぶクライアント（相手からいいねを送るときに使う）
function clientAs(id: string) {
  return testClient(app, undefined, undefined, { headers: authHeaders(id) });
}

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

describe("POST /api/likes", () => {
  it("相手がまだいいねしていない → 201、matched: false", async () => {
    const partnerId = await createUserWithProfile(db, "テスト太郎", {
      gender: "male",
    });

    const res = await client.api.likes.$post({ json: { toUserId: partnerId } });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ matched: false });

    const rows = await db
      .select()
      .from(like)
      .where(and(eq(like.fromUserId, userId), eq(like.toUserId, partnerId)));
    expect(rows).toHaveLength(1);
  });

  it("相手がすでにいいねしている → 201、matched: true でマッチができる", async () => {
    const partnerId = await createUserWithProfile(db, "テスト太郎", {
      gender: "male",
    });
    await clientAs(partnerId).api.likes.$post({ json: { toUserId: userId } });

    const res = await client.api.likes.$post({ json: { toUserId: partnerId } });
    expect(res.status).toBe(201);
    if (res.status !== 201) {
      throw new Error(`Expected 201, received ${res.status}`);
    }
    const body = await res.json();
    expect(body.matched).toBe(true);

    const matches = await db.select().from(match);
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe(body.matchId);
    // id の小さい方が user1
    expect(matches[0].user1Id < matches[0].user2Id).toBe(true);
  });

  it("自分にいいね → 400", async () => {
    const res = await client.api.likes.$post({ json: { toUserId: userId } });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: { code: "validation_error" },
    });
  });

  it("相手のプロフィールがない → 404", async () => {
    const partnerId = await createUser();
    const res = await client.api.likes.$post({ json: { toUserId: partnerId } });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("2回目のいいね → 409", async () => {
    const partnerId = await createUserWithProfile(db, "テスト太郎", {
      gender: "male",
    });
    await client.api.likes.$post({ json: { toUserId: partnerId } });

    const res = await client.api.likes.$post({ json: { toUserId: partnerId } });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: "conflict" } });
  });

  it("マッチ済みの相手にもう一度いいね → 409、マッチは増えない", async () => {
    const partnerId = await createUserWithProfile(db, "テスト太郎", {
      gender: "male",
    });
    await clientAs(partnerId).api.likes.$post({ json: { toUserId: userId } });
    await client.api.likes.$post({ json: { toUserId: partnerId } });

    const res = await client.api.likes.$post({ json: { toUserId: partnerId } });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: "conflict" } });
    expect(await db.select().from(match)).toHaveLength(1);
  });

  it("同じ相手に同時に2回いいね → 片方だけ 201、もう片方は 409、いいねは1つ", async () => {
    const partnerId = await createUserWithProfile(db, "テスト太郎", {
      gender: "male",
    });

    const responses = await Promise.all([
      client.api.likes.$post({ json: { toUserId: partnerId } }),
      client.api.likes.$post({ json: { toUserId: partnerId } }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);

    const likes = await db
      .select()
      .from(like)
      .where(and(eq(like.fromUserId, userId), eq(like.toUserId, partnerId)));
    expect(likes).toHaveLength(1);
  });

  it("お互いが同時にいいねしても、リトライで両方通り、マッチはちょうど1つ", async () => {
    const partnerId = await createUserWithProfile(db, "テスト太郎", {
      gender: "male",
    });

    const responses = await Promise.all([
      client.api.likes.$post({ json: { toUserId: partnerId } }),
      clientAs(partnerId).api.likes.$post({ json: { toUserId: userId } }),
    ]);
    // 後から来た方は、ロックが取れずに一度落ちるが、少し待ってやり直すので通る
    expect(responses.map((res) => res.status)).toEqual([201, 201]);

    const matched = await Promise.all(
      responses.map(async (res) => {
        if (res.status !== 201) {
          throw new Error(`Expected 201, received ${res.status}`);
        }
        return (await res.json()).matched;
      }),
    );
    // マッチしたのは、ちょうど片方だけ（後に処理された方）
    expect(matched.filter((m) => m)).toHaveLength(1);
    expect(await db.select().from(match)).toHaveLength(1);
  });
});
