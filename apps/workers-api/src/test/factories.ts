import { testClient } from "hono/testing";
import type { AppType } from "../app";
import type { Db } from "../db";
import { profile, user } from "../db/schema";
import { authHeaders } from "./test-auth";

// プロフィールのある user を作って id を返す。profileOverrides で一部を変えられる（性別・生年月日など）
export async function createUserWithProfile(
  db: Db,
  nickname: string,
  profileOverrides: Partial<Omit<typeof profile.$inferInsert, "userId">> = {},
) {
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
    ...profileOverrides,
  });
  return id;
}

// from の user から to の user へ、いいねの API でいいねを送り、返事を返す
export async function sendLike(app: AppType, from: string, to: string) {
  const client = testClient(app, {}, undefined, {
    headers: authHeaders(from),
  });
  const res = await client.api.likes.$post({ json: { toUserId: to } });
  if (res.status !== 201) throw new Error(`いいねに失敗（${res.status}）`);
  return res;
}

// a と b をいいねの API でマッチさせ、マッチの id を返す
export async function createMatch(app: AppType, a: string, b: string) {
  await sendLike(app, a, b);
  const res = await sendLike(app, b, a);
  const body = await res.json();
  if (!("matchId" in body) || body.matchId === undefined) {
    throw new Error("マッチができませんでした");
  }
  return body.matchId;
}
