import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { eq, sql } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { profile, profileImage } from "../../db/schema";
import type { AuthedEnv } from "../_shared/context";
import { putObject } from "../_shared/storage";
import { storageKeys } from "../_shared/storage-keys";

const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// フォームの検証（file にバイナリの画像が入る）
const FormSchema = z.object({
  file: z.file().openapi({ type: "string", format: "binary" }),
});

// 201 のスキーマ：行に、表示用の url を足す
const ResponseSchema = createSelectSchema(profileImage).extend({
  url: z.string(),
});

// POST /api/myprofile/images の定義
const route = createRoute({
  method: "post",
  path: "/",
  request: {
    body: {
      content: { "multipart/form-data": { schema: FormSchema } },
      required: true,
    },
  },
  responses: {
    201: {
      description: "画像を追加した",
      content: {
        "application/json": { schema: ResponseSchema },
      },
    },
    400: { description: "ファイルがない、または空" },
    404: { description: "プロフィールがまだない" },
    409: { description: "画像が上限の6枚に達している" },
    413: { description: "ファイルが5MBを超えている" },
    415: { description: "jpeg / png / webp 以外の形式" },
    500: { description: "内部エラー" },
  },
});

// ファイルの先頭のバイトで形式を判定する（file.type は送る側が自由に書けるため）
function detectImageType(bytes: Uint8Array) {
  const startsWith = (sig: number[], offset = 0) =>
    sig.every((b, i) => bytes[offset + i] === b);
  if (startsWith([0xff, 0xd8, 0xff])) return { type: "image/jpeg", ext: "jpg" };
  if (startsWith([0x89, 0x50, 0x4e, 0x47])) {
    return { type: "image/png", ext: "png" };
  }
  // webp は "RIFF" + 4バイトのサイズ + "WEBP"
  if (
    startsWith([0x52, 0x49, 0x46, 0x46]) &&
    startsWith([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { type: "image/webp", ext: "webp" };
  }
  return undefined;
}

export function uploadMyProfileImageRoute() {
  return new OpenAPIHono<AuthedEnv>().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { file } = c.req.valid("form");

    if (file.size === 0) return c.json({ error: "ファイルが空です" }, 400);
    if (file.size > MAX_IMAGE_BYTES) {
      return c.json({ error: "画像は5MBまでです" }, 413);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectImageType(bytes);
    if (detected === undefined) {
      return c.json({ error: "jpeg / png / webp のみ対応しています" }, 415);
    }

    try {
      const [myProfile] = await db
        .select({ id: profile.id })
        .from(profile)
        .where(eq(profile.userId, userId))
        .limit(1);
      if (myProfile === undefined) {
        return c.json({ error: "プロフィールがありません" }, 404);
      }

      const images = await db
        .select({ id: profileImage.id })
        .from(profileImage)
        .where(eq(profileImage.profileId, myProfile.id));
      if (images.length >= MAX_IMAGES) {
        return c.json({ error: "画像は6枚までです" }, 409);
      }

      const key = storageKeys.profileImage({
        profileId: myProfile.id,
        imageId: crypto.randomUUID(),
        ext: detected.ext,
      });
      await putObject(c.env.STORAGE, key, bytes, detected.type);

      try {
        // 数えると追加を1つの SQL にし、同時に送られても上限を超えないようにする
        const [created] = await db
          .insert(profileImage)
          .select(
            db
              .select({
                profileId: sql<number>`${myProfile.id}`.as("profile_id"),
                imageKey: sql<string>`${key}`.as("image_key"),
                sortOrder:
                  sql<number>`coalesce(max(${profileImage.sortOrder}), -1) + 1`.as(
                    "sort_order",
                  ),
              })
              .from(profileImage)
              .where(eq(profileImage.profileId, myProfile.id))
              .having(sql`count(*) < ${MAX_IMAGES}`),
          )
          .returning();
        if (created === undefined) {
          await c.env.STORAGE.delete(key);
          return c.json({ error: "画像は6枚までです" }, 409);
        }
        return c.json(
          { ...created, url: `${c.env.IMAGE_BASE_URL}/${created.imageKey}` },
          201,
        );
      } catch (err) {
        // DB に残せなかったファイルは R2 から消す
        await c.env.STORAGE.delete(key);
        throw err;
      }
    } catch (err) {
      logger.error("プロフィール画像の追加に失敗", { error: err, userId });
      return c.json({ error: "internal server error" }, 500);
    }
  });
}
