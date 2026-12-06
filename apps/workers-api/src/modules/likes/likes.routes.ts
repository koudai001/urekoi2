import { OpenAPIHono } from "@hono/zod-openapi";
import type { AuthedEnv } from "../_shared/context";
import { requireAuth } from "../_shared/require-auth";
import { listReceivedLikesRoute } from "./list-received-likes";
import { sendLikeRoute } from "./send-like";

// likes 機能の API をまとめる（全部ログイン必須）
export function likesRoutes() {
  return new OpenAPIHono<AuthedEnv>()
    .use(requireAuth)
    .route("/", sendLikeRoute())
    .route("/", listReceivedLikesRoute());
}
