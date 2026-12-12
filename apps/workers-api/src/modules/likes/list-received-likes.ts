import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import type { SQL } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { profile } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { afterCursor, decodeCursor, paginate } from "../_shared/paginate";
import { withImages } from "../_shared/profile-query";
import { imageUrl } from "../_shared/storage-keys";

// 1 回に返す件数（既定と上限）
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// クエリ（?limit=&cursor=）。クエリは文字列で届くので limit は数値に変換する
const RequestQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).optional(),
  cursor: z.string().optional(),
});

// 返すもの：いいねをくれた人のプロフィール（写真付き）。続きがなければ nextCursor は null
const ResponseSchema = z.object({
  profiles: z.array(
    createSelectSchema(profile).extend({
      images: z.array(
        z.object({ id: z.number(), url: z.string(), sortOrder: z.number() }),
      ),
    }),
  ),
  nextCursor: z.string().nullable(),
});

// GET /api/likes/received の定義
const route = createRoute({
  method: "get",
  path: "/received",
  request: { query: RequestQuerySchema },
  responses: {
    200: {
      description:
        "自分にいいねをくれた人（いいねの新しい順。いいねを返した人は除く）",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: jsonError("cursor が不正"),
    500: jsonError("内部エラー"),
  },
});

export function listReceivedLikesRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const query = c.req.valid("query");
    const limit = query.limit ?? DEFAULT_LIMIT;

    // カーソルがあれば、その続きから（壊れていたら 400）
    const cursor =
      query.cursor === undefined ? undefined : decodeCursor(query.cursor);
    if (query.cursor !== undefined && cursor === undefined) {
      return c.json(
        errorBody(ErrorCodes.validationError, "cursor が不正です"),
        400,
      );
    }

    try {
      // 自分へのいいねを、くれた人のプロフィールと写真ごと読む。次ページの有無を判定するため 1 件多く取る
      const rows = await db.query.like.findMany({
        where: {
          toUserId: userId,
          // いいねを返した人（マッチした人）は出さない
          likeBack: false,
          // 新しい順で、前ページの続きから
          RAW:
            cursor === undefined
              ? undefined
              : (t) => afterCursor(cursor, t.createdAt, t.id) as SQL,
        },
        orderBy: { createdAt: "desc", id: "desc" },
        limit: limit + 1,
        with: {
          senderProfile: { with: withImages },
        },
      });

      // limit + 1 件取った行を、今回返す行と次のカーソルに分ける
      const { items, nextCursor } = paginate(rows, limit, (r) => r.createdAt);

      // 写真に、表示用の url を付ける
      const profiles = items.map(({ senderProfile: p }) => ({
        ...p,
        images: p.images.map((i) => ({
          id: i.id,
          url: imageUrl(c.env.IMAGE_BASE_URL, i.imageKey),
          sortOrder: i.sortOrder,
        })),
      }));

      return c.json({ profiles, nextCursor }, 200);
    } catch (err) {
      logger.error("もらったいいねの取得に失敗", { error: err, userId });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "読み込めませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
