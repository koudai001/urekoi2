import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, desc, eq } from "drizzle-orm";
import { message, userMatch } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";

// パス（/api/matches/:matchId/messages/read）。matchId は正の整数
const RequestParamsSchema = z.object({
  matchId: z.coerce.number().int().positive(),
});

// 返すもの：進めた既読の位置（メッセージの id。まだなければ 0）
const ResponseSchema = z.object({
  lastReadMessageId: z.number(),
});

// POST /api/matches/:matchId/messages/read の定義
const route = createRoute({
  method: "post",
  path: "/read",
  request: { params: RequestParamsSchema },
  responses: {
    200: {
      description: "部屋の一番新しいメッセージまで既読にした",
      content: { "application/json": { schema: ResponseSchema } },
    },
    404: jsonError("マッチがない、または当事者ではない"),
    500: jsonError("内部エラー"),
  },
});

export function markReadRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { matchId } = c.req.valid("param");

    try {
      // 当事者か（自分の user_match があるか）。ちがえば、マッチがあることも知らせない
      const mine = await db.query.userMatch.findFirst({
        where: { userId, matchId },
      });
      if (mine === undefined) {
        return c.json(
          errorBody(ErrorCodes.notFound, "トークが見つかりません"),
          404,
        );
      }

      // このマッチの一番新しいメッセージまで既読にし、未読を 0 に戻す
      const [latest] = await db
        .select({ id: message.id })
        .from(message)
        .where(eq(message.matchId, matchId))
        .orderBy(desc(message.id))
        .limit(1);
      const lastReadMessageId = latest?.id ?? 0;
      await db
        .update(userMatch)
        .set({ lastReadMessageId, unreadCount: 0 })
        .where(
          and(eq(userMatch.userId, userId), eq(userMatch.matchId, matchId)),
        );

      return c.json({ lastReadMessageId }, 200);
    } catch (err) {
      logger.error("既読にできなかった", { error: err, userId, matchId });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "既読にできませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
