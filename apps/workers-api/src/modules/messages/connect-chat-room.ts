import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { USER_ID_HEADER } from "../../durable-objects/chat-room/headers";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { openChatRoom } from "./chat-room-access";

// パス（/api/matches/:matchId/messages/ws）。matchId は正の整数
const RequestParamsSchema = z.object({
  matchId: z.coerce.number().int().positive(),
});

// GET /api/matches/:matchId/messages/ws の定義
// 届くもの：{ type: "message", message: { id, from: "me" | "partner", body, createdAt } }
const route = createRoute({
  method: "get",
  path: "/ws",
  request: { params: RequestParamsSchema },
  responses: {
    101: {
      description:
        'Upgrade: websocket 付きの GET を受け、ログインと当事者を確かめてから部屋の DO に渡し、WebSocket に切り替えた。新しいメッセージが { type: "message", message } で届く',
    },
    404: jsonError("マッチがない、または当事者ではない"),
    426: jsonError("WebSocket のリクエストではない"),
    500: jsonError("内部エラー"),
  },
});

export function connectChatRoomRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { matchId } = c.req.valid("param");

    if (c.req.header("Upgrade") !== "websocket") {
      return c.json(
        errorBody(ErrorCodes.validationError, "WebSocket でつないでください"),
        426,
      );
    }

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

      // 届いた X-User-Id は信じず、確かめた user id で上書きして部屋に渡す
      const headers = new Headers(c.req.raw.headers);
      headers.set(USER_ID_HEADER, userId);
      return opened.room.fetch(new Request(c.req.raw, { headers }));
    } catch (err) {
      logger.error("トークにつなげなかった", { error: err, userId, matchId });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "つなげませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
