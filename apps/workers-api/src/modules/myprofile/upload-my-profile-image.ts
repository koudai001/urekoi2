import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { count, eq, max } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { profile, profileImage } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { putObject } from "../_shared/storage";
import { imageUrl, storageKeys } from "../_shared/storage-keys";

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
    400: jsonError("ファイルがない、または空"),
    404: jsonError("プロフィールがまだない"),
    409: jsonError("画像が上限の6枚に達している"),
    413: jsonError("ファイルが5MBを超えている"),
    415: jsonError("jpeg / png / webp 以外の形式"),
    500: jsonError("内部エラー"),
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
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { file } = c.req.valid("form");

    if (file.size === 0)
      return c.json(
        errorBody(ErrorCodes.validationError, "写真を選んでください"),
        400,
      );
    if (file.size > MAX_IMAGE_BYTES) {
      return c.json(
        errorBody(ErrorCodes.payloadTooLarge, "写真は5MBまでです"),
        413,
      );
    }
    // Node と Workers の File の型がぶつかって arrayBuffer が見えないので、Blob として読む
    const bytes = new Uint8Array(await (file as Blob).arrayBuffer());
    const detected = detectImageType(bytes);
    if (detected === undefined) {
      return c.json(
        errorBody(
          ErrorCodes.unsupportedMediaType,
          "jpeg・png・webp の写真を選んでください",
        ),
        415,
      );
    }

    try {
      const [myProfile] = await db
        .select({ id: profile.id })
        .from(profile)
        .where(eq(profile.userId, userId))
        .limit(1);
      if (myProfile === undefined) {
        return c.json(
          errorBody(ErrorCodes.notFound, "先にプロフィールを作成してください"),
          404,
        );
      }

      const images = await db
        .select({ id: profileImage.id })
        .from(profileImage)
        .where(eq(profileImage.profileId, myProfile.id));
      if (images.length >= MAX_IMAGES) {
        return c.json(errorBody(ErrorCodes.conflict, "写真は6枚までです"), 409);
      }

      const key = storageKeys.profileImage({
        profileId: myProfile.id,
        imageId: crypto.randomUUID(),
        ext: detected.ext,
      });
      await putObject(c.env.STORAGE, key, bytes, detected.type);

      try {
        // 数えてから追加するまでを1つの transaction にし、同時に送られても上限を超えないようにする
        const result = await db.transaction(
          async (tx) => {
            const [current] = await tx
              .select({
                total: count(),
                maxSortOrder: max(profileImage.sortOrder),
              })
              .from(profileImage)
              .where(eq(profileImage.profileId, myProfile.id));
            if ((current?.total ?? 0) >= MAX_IMAGES) {
              return { kind: "limit" } as const;
            }
            const [created] = await tx
              .insert(profileImage)
              .values({
                profileId: myProfile.id,
                imageKey: key,
                sortOrder: (current?.maxSortOrder ?? -1) + 1,
              })
              .returning();
            return { kind: "created", image: created } as const;
          },
          { behavior: "immediate" },
        );
        if (result.kind === "limit") {
          await c.env.STORAGE.delete(key);
          return c.json(
            errorBody(ErrorCodes.conflict, "写真は6枚までです"),
            409,
          );
        }
        const { image } = result;
        return c.json(
          { ...image, url: imageUrl(c.env.IMAGE_BASE_URL, image.imageKey) },
          201,
        );
      } catch (err) {
        // DB に残せなかったファイルは R2 から消す
        await c.env.STORAGE.delete(key);
        throw err;
      }
    } catch (err) {
      logger.error("プロフィール画像の追加に失敗", { error: err, userId });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "写真を追加できませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
