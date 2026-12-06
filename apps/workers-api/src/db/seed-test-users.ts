/** biome-ignore-all lint/suspicious/noConsole: 手元で実行するスクリプト */
import "dotenv/config";
import { createClient } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { like, profile, user } from "./schema";

const { DATABASE_URL, DATABASE_AUTH_TOKEN } = process.env;
if (!DATABASE_URL || !DATABASE_AUTH_TOKEN) {
  throw new Error(
    "DATABASE_URL と DATABASE_AUTH_TOKEN を .env に設定してください",
  );
}

const client = createClient({
  url: DATABASE_URL,
  authToken: DATABASE_AUTH_TOKEN,
});

const db = drizzle({ client });

type TestUser = {
  id: string;
  nickname: string;
  gender: "male" | "female";
  birthdate: string;
  bio: string;
};

// 自分で操作するテストのアカウント（ローカルでは mailpit で認証コードを受け取ってログインする）
const me: TestUser = {
  id: "test-koudai",
  nickname: "こうだい",
  gender: "male",
  birthdate: "2000-04-01",
  bio: "テスト用のアカウントです",
};

// お相手のテストのユーザー（女性は35歳以上、男性は35歳未満）
const others: TestUser[] = [
  {
    id: "test-user-1",
    nickname: "ちひろ",
    gender: "female",
    birthdate: "1988-05-10",
    bio: "カフェ巡りが好きです",
  },
  {
    id: "test-user-2",
    nickname: "ゆき",
    gender: "female",
    birthdate: "1985-11-02",
    bio: "休日は映画を観ています",
  },
  {
    id: "test-user-3",
    nickname: "まい",
    gender: "female",
    birthdate: "1982-03-21",
    bio: "お酒が好きです",
  },
  {
    id: "test-user-4",
    nickname: "あや",
    gender: "female",
    birthdate: "1979-08-15",
    bio: "旅行が趣味です",
  },
  {
    id: "test-user-5",
    nickname: "えり",
    gender: "female",
    birthdate: "1990-01-30",
    bio: "料理が得意です",
  },
  {
    id: "test-user-6",
    nickname: "たける",
    gender: "male",
    birthdate: "1998-06-12",
    bio: "サッカーをしています",
  },
  {
    id: "test-user-7",
    nickname: "しょう",
    gender: "male",
    birthdate: "1996-09-03",
    bio: "エンジニアです",
  },
  {
    id: "test-user-8",
    nickname: "りく",
    gender: "male",
    birthdate: "2001-12-24",
    bio: "大学生です",
  },
  {
    id: "test-user-9",
    nickname: "けんた",
    gender: "male",
    birthdate: "1994-02-18",
    bio: "筋トレが好きです",
  },
  {
    id: "test-user-10",
    nickname: "ゆうと",
    gender: "male",
    birthdate: "1999-07-07",
    bio: "音楽が好きです",
  },
];

// 自分に先にいいねしておく人（いいねし返すとマッチする）
// 続きの読み込みを確かめられるよう、1ページ（20件）より多くする。seed-user は db:seed で作られる
const likedMe = [
  "test-user-1",
  "test-user-2",
  "test-user-3",
  "test-user-4",
  "test-user-5",
  ...Array.from(
    { length: 60 },
    (_, i) => `seed-user-${String(i * 2 + 1).padStart(2, "0")}`,
  ),
];

// user とプロフィールを入れる（すでにあれば何もしない）
async function seedUser(u: TestUser, email: string) {
  await db
    .insert(user)
    .values({ id: u.id, name: u.nickname, email, emailVerified: true })
    .onConflictDoNothing();

  await db
    .insert(profile)
    .values({
      userId: u.id,
      nickname: u.nickname,
      gender: u.gender,
      birthdate: u.birthdate,
      prefectureCode: 13,
      bio: u.bio,
    })
    .onConflictDoNothing();
}

// テストのユーザーとプロフィール、いいねを入れる（何度実行しても増えない）
async function main() {
  // 自分のアカウント。.env の TEST_ACCOUNT_EMAIL があれば、そのメールでログインできるようにする
  const meEmail = process.env.TEST_ACCOUNT_EMAIL ?? `${me.id}@urekoi.local`;
  // すでにそのメールでログイン済みなら、そのユーザーを自分として使う
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, meEmail))
    .limit(1);
  const meId = existing?.id ?? me.id;

  await seedUser({ ...me, id: meId }, meEmail);
  for (const u of others) {
    await seedUser(u, `${u.id}@urekoi.local`);
  }
  console.log(`Seeded ${others.length + 1} test users`);

  // 新しい順の並びを確かめられるよう、いいねの日時を1分ずつずらす（先頭がいちばん新しい）
  const now = Date.now();
  for (const [i, fromUserId] of likedMe.entries()) {
    await db
      .insert(like)
      .values({
        fromUserId,
        toUserId: meId,
        createdAt: new Date(now - i * 60_000),
      })
      .onConflictDoNothing();
  }
  console.log(`Seeded ${likedMe.length} likes to ${meId}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => client.close());
