import { OpenAPIHono } from "@hono/zod-openapi";
import type { AuthedEnv } from "../_shared/context";
import { requireAuth } from "../_shared/require-auth";
import { connectChatRoomRoute } from "./connect-chat-room";
import { listMessagesRoute } from "./list-messages";
import { markReadRoute } from "./mark-read";
import { sendMessageRoute } from "./send-message";

// messages 機能の API をまとめる（全部ログイン必須）。/api/matches/:matchId/messages に登録する
export function messagesRoutes() {
  return new OpenAPIHono<AuthedEnv>()
    .use(requireAuth)
    .route("/", listMessagesRoute())
    .route("/", sendMessageRoute())
    .route("/", markReadRoute())
    .route("/", connectChatRoomRoute());
}
