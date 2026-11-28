import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { eq } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { profile } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";

type ProfileRow = typeof profile.$inferSelect;

// パス（/:id）の検証。文字列で届くので数値に変換する
const ParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

// GET /api/profiles/{id} の定義
const route = createRoute({
  method: "get",
  path: "/{id}",
  request: { params: ParamsSchema },
  responses: {
    200: {
      description: "お相手のプロフィール",
      content: { "application/json": { schema: createSelectSchema(profile) } },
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

    let found: ProfileRow | undefined;
    try {
      [found] = await db
        .select()
        .from(profile)
        .where(eq(profile.id, id))
        .limit(1);
    } catch (err) {
      logger.error("お相手のプロフィールの取得に失敗", {
        error: err,
        userId,
        id,
      });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "読み込めませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }

    if (found === undefined) {
      return c.json(
        errorBody(ErrorCodes.notFound, "お相手が見つかりませんでした"),
        404,
      );
    }

    return c.json(found, 200);
  });
}
