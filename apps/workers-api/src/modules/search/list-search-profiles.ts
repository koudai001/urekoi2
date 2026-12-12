import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, eq, ne, notExists, type SQL } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { like, profile } from "../../db/schema";
import type { AuthedEnv } from "../_shared/context";
import { afterCursor, decodeCursor, paginate } from "../_shared/paginate";
import { withImages } from "../_shared/profile-query";
import { imageUrl } from "../_shared/storage-keys";

// 1 回に返す件数（既定と上限）
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// クエリ（?limit=&cursor=）の検証。クエリは文字列で届くので limit は数値に変換する
const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).optional(),
  cursor: z.string().optional(),
});

// レスポンスの形。続きがなければ nextCursor は null
const ResponseSchema = z.object({
  profiles: z.array(
    // 写真の一覧（先頭がメイン）を足す
    createSelectSchema(profile).extend({
      images: z.array(
        z.object({ id: z.number(), url: z.string(), sortOrder: z.number() }),
      ),
    }),
  ),
  nextCursor: z.string().nullable(),
});

// GET /api/search の定義（OpenAPI ドキュメントにも使われる）
const route = createRoute({
  method: "get",
  path: "/",
  request: { query: QuerySchema },
  responses: {
    200: {
      description: "お相手の一覧（新しい順）",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: { description: "cursor が不正" },
    500: { description: "内部エラー" },
  },
});

export function listSearchProfilesRoute() {
  return new OpenAPIHono<AuthedEnv>().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const query = c.req.valid("query");
    const limit = query.limit ?? DEFAULT_LIMIT;

    // カーソルがあれば、前ページの最後より古いものだけにする（壊れていたら 400）
    const cursor =
      query.cursor === undefined ? undefined : decodeCursor(query.cursor);
    if (query.cursor !== undefined && cursor === undefined) {
      return c.json({ error: "cursor が不正です" }, 400);
    }

    // 写真も with で一緒に読む。次ページの有無を判定するため 1 件多く取る
    const rows = await db.query.profile
      .findMany({
        where: {
          RAW: (t) =>
            and(
              // 自分のプロフィールは除く
              ne(t.userId, userId),
              // 自分がいいね済みの人は出さない（マッチした人も含む）
              notExists(
                db
                  .select({ id: like.id })
                  .from(like)
                  .where(
                    and(
                      eq(like.fromUserId, userId),
                      eq(like.toUserId, t.userId),
                    ),
                  ),
              ),
              // 新しい順で、前ページの続きから
              afterCursor(cursor, t.createdAt, t.id),
            ) as SQL,
        },
        orderBy: { createdAt: "desc", id: "desc" },
        limit: limit + 1,
        with: withImages,
      })
      .catch((err: unknown) => {
        logger.error("お相手一覧の取得に失敗", { error: err, userId });
        return null;
      });
    if (rows === null) {
      return c.json({ error: "internal server error" }, 500);
    }

    // limit + 1 件取った行を、今回返す行と次のカーソルに分ける
    const { items, nextCursor } = paginate(rows, limit, (r) => r.createdAt);

    // 写真に、表示用の url を付ける
    const profiles = items.map((p) => ({
      ...p,
      images: p.images.map((i) => ({
        id: i.id,
        url: imageUrl(c.env.IMAGE_BASE_URL, i.imageKey),
        sortOrder: i.sortOrder,
      })),
    }));

    return c.json({ profiles, nextCursor }, 200);
  });
}
