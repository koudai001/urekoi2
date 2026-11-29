import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, eq } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { like, profile } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { imageUrl } from "../_shared/storage-keys";

// パス（/:id）の検証。文字列で届くので数値に変換する
const ParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

// レスポンス：プロフィールに、自分がいいね済みかと、写真の一覧（先頭がメイン）を足す
const ResponseSchema = createSelectSchema(profile).extend({
  liked: z.boolean(),
  images: z.array(
    z.object({ id: z.number(), url: z.string(), sortOrder: z.number() }),
  ),
});

// GET /api/profiles/{id} の定義
const route = createRoute({
  method: "get",
  path: "/{id}",
  request: { params: ParamsSchema },
  responses: {
    200: {
      description: "お相手のプロフィール",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: jsonError("id が不正"),
    404: jsonError("プロフィールが存在しない"),
    500: jsonError("内部エラー"),
  },
});

export function getProfileRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { id } = c.req.valid("param");

    // 読み込みに失敗したら、ログを残して null にする（呼び出し側で 500 を返す）
    const logError = (err: unknown) => {
      logger.error("お相手のプロフィールの取得に失敗", {
        error: err,
        userId,
        id,
      });
      return null;
    };
    const serverError = () =>
      c.json(
        errorBody(
          ErrorCodes.internalError,
          "読み込めませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );

    // 写真も with で一緒に読む（検索と同じ書き方）。失敗したら null
    const found = await db.query.profile
      .findFirst({
        where: { id },
        with: {
          images: {
            columns: { id: true, imageKey: true, sortOrder: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      })
      .catch(logError);
    if (found === null) return serverError();
    if (found === undefined) {
      return c.json(
        errorBody(ErrorCodes.notFound, "お相手が見つかりませんでした"),
        404,
      );
    }

    // 自分がこの人にいいね済みか
    const myLikes = await db
      .select({ id: like.id })
      .from(like)
      .where(and(eq(like.fromUserId, userId), eq(like.toUserId, found.userId)))
      .limit(1)
      .catch(logError);
    if (myLikes === null) return serverError();
    const liked = myLikes.length > 0;

    return c.json(
      {
        ...found,
        liked,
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
