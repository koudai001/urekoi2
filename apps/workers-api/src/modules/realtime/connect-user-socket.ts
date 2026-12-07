import { createRoute } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";

// GET /api/ws の定義
// 届くもの：{ type: "message", matchId, message: { id, from: "me" | "partner", body, createdAt } }
const route = createRoute({
  method: "get",
  path: "/",
  responses: {
    101: {
      description:
        "Upgrade: websocket 付きの GET を受け、ログインを確かめてから自分の UserSocket に渡し、WebSocket に切り替えた。アプリを開いている間つなぎ、新しいメッセージが届く",
    },
    401: jsonError("ログインしていない"),
    426: jsonError("WebSocket のリクエストではない"),
    500: jsonError("内部エラー"),
  },
});

export function connectUserSocketRoute() {
  return createApiApp().openapi(route, async (c) => {
    const userId = c.get("userId");

    if (c.req.header("Upgrade") !== "websocket") {
      return c.json(
        errorBody(ErrorCodes.validationError, "WebSocket でつないでください"),
        426,
      );
    }

    try {
      // DO はユーザーごとなので、自分の UserSocket にそのまま渡す
      return c.env.USER_SOCKET.getByName(userId).fetch(c.req.raw);
    } catch (err) {
      logger.error("UserSocket につなげなかった", { error: err, userId });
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
