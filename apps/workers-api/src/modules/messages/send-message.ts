import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, eq, sql } from "drizzle-orm";
import { userMatch } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { openChatRoom } from "./chat-room-access";

// パス（/api/matches/:matchId/messages）。matchId は正の整数
const RequestParamsSchema = z.object({
  matchId: z.coerce.number().int().positive(),
});

// 送るもの。clientId は再送で二重にしないための id（アプリがメッセージごとに作る）
const RequestBodySchema = z.object({
  body: z.string().trim().min(1).max(1000),
  clientId: z.string().min(1).max(100),
});

// 返すもの：保存したメッセージ（GET の1件と同じ形）
const ResponseSchema = z.object({
  id: z.number(),
  from: z.enum(["me", "partner"]),
  body: z.string(),
  createdAt: z.string(),
});

// POST /api/matches/:matchId/messages の定義
const route = createRoute({
  method: "post",
  path: "/",
  request: {
    params: RequestParamsSchema,
    body: { content: { "application/json": { schema: RequestBodySchema } } },
  },
  responses: {
    201: {
      description: "保存したメッセージ（再送なら前に保存したもの）",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: jsonError("本文が空、または長すぎる"),
    404: jsonError("マッチがない、または当事者ではない"),
    500: jsonError("内部エラー"),
  },
});

export function sendMessageRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { matchId } = c.req.valid("param");
    const input = c.req.valid("json");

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

      const { message, created } = await opened.room.sendMessage({
        senderUserId: userId,
        body: input.body,
        clientId: input.clientId,
      });

      // 新しく保存できたときだけ、一覧の写し（user_match）を更新する。再送で未読を二重に増やさない
      if (created) {
        const activity = {
          lastActivityAt: message.createdAt,
          lastSenderUserId: userId,
        };
        await db.batch([
          // 自分の行：最後の時刻・最後に送った人
          db
            .update(userMatch)
            .set(activity)
            .where(
              and(eq(userMatch.userId, userId), eq(userMatch.matchId, matchId)),
            ),
          // 相手の行：上の2つと、未読 +1
          db
            .update(userMatch)
            .set({
              ...activity,
              unreadCount: sql`${userMatch.unreadCount} + 1`,
            })
            .where(
              and(
                eq(userMatch.userId, opened.partnerUserId),
                eq(userMatch.matchId, matchId),
              ),
            ),
        ]);
      }

      return c.json(
        {
          id: message.id,
          from: "me" as const,
          body: message.body,
          createdAt: message.createdAt.toISOString(),
        },
        201,
      );
    } catch (err) {
      logger.error("メッセージの送信に失敗", { error: err, userId, matchId });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "送れませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
