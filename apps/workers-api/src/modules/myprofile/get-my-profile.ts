import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { asc, eq } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { profile, profileImage } from "../../db/schema";
import type { AuthedEnv } from "../_shared/context";
import { imageUrl } from "../_shared/storage-keys";

type ProfileRow = typeof profile.$inferSelect;
type ImageRow = { id: number; imageKey: string; sortOrder: number };

// 画像は id・url・並び順だけ返す（先頭がメイン写真）
const ResponseSchema = createSelectSchema(profile).extend({
  images: z.array(
    z.object({ id: z.number(), url: z.string(), sortOrder: z.number() }),
  ),
});

// GET /api/myprofile の定義
const route = createRoute({
  method: "get",
  path: "/",
  responses: {
    200: {
      description: "プロフィール取得",
      content: { "application/json": { schema: ResponseSchema } },
    },
    404: { description: "プロフィール未作成" },
    500: { description: "内部エラー" },
  },
});

export function getMyProfileRoute() {
  return new OpenAPIHono<AuthedEnv>().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");

    let found: ProfileRow | undefined;
    let images: ImageRow[] = [];
    try {
      [found] = await db
        .select()
        .from(profile)
        .where(eq(profile.userId, userId))
        .limit(1);
      if (found !== undefined) {
        images = await db
          .select({
            id: profileImage.id,
            imageKey: profileImage.imageKey,
            sortOrder: profileImage.sortOrder,
          })
          .from(profileImage)
          .where(eq(profileImage.profileId, found.id))
          .orderBy(asc(profileImage.sortOrder));
      }
    } catch (err) {
      logger.error("プロフィールの取得に失敗", { error: err, userId });
      return c.json({ error: "internal server error" }, 500);
    }

    if (found === undefined) {
      return c.json({ error: "profile not found" }, 404);
    }

    return c.json(
      {
        ...found,
        images: images.map((i) => ({
          id: i.id,
          url: imageUrl(c.env.IMAGE_BASE_URL, i.imageKey),
          sortOrder: i.sortOrder,
        })),
      },
      200,
    );
  });
}
