import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { createSelectSchema } from "drizzle-zod";
import { profile } from "../../db/schema";
import type { AuthedEnv } from "../_shared/context";
import { imageUrl } from "../_shared/storage-keys";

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

    // 写真も with で一緒に読む（検索・詳細と同じ書き方）。失敗したら null
    const found = await db.query.profile
      .findFirst({
        where: { userId },
        with: {
          images: {
            columns: { id: true, imageKey: true, sortOrder: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      })
      .catch((err: unknown) => {
        logger.error("プロフィールの取得に失敗", { error: err, userId });
        return null;
      });
    if (found === null) {
      return c.json({ error: "internal server error" }, 500);
    }
    if (found === undefined) {
      return c.json({ error: "profile not found" }, 404);
    }

    return c.json(
      {
        ...found,
        images: found.images.map((i) => ({
          id: i.id,
          url: imageUrl(c.env.IMAGE_BASE_URL, i.imageKey),
          sortOrder: i.sortOrder,
        })),
      },
      200,
    );
  });
}
