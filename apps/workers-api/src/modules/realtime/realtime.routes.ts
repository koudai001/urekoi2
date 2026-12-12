import { OpenAPIHono } from "@hono/zod-openapi";
import type { AuthedEnv } from "../_shared/context";
import { requireAuth } from "../_shared/require-auth";
import { connectUserSocketRoute } from "./connect-user-socket";

// アプリを開いている間つなぐ WebSocket（全部ログイン必須）。/api/ws に登録する
export function realtimeRoutes() {
  return new OpenAPIHono<AuthedEnv>()
    .use(requireAuth)
    .route("/", connectUserSocketRoute());
}
