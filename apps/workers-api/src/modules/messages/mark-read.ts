import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, eq } from "drizzle-orm";
import { userMatch } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { openChatRoom } from "./chat-room-access";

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
      // 当事者でなければ、マッチがあることも知らせない
      const opened = await openChatRoom({
        db,
        chatRooms: c.env.CHAT_ROOM,
        userId,
        matchId,
      });
      if (opened === undefined) {
        return c.json(
          errorBody(ErrorCodes.notFound, "トークが見つかりません"),
          404,
        );
      }

      const { lastReadMessageId } = await opened.room.markRead(userId);

      // 一覧の写し（user_match）の、自分の未読を 0 に戻す
      await db
        .update(userMatch)
        .set({ unreadCount: 0 })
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
