import { OpenAPIHono } from "@hono/zod-openapi";
import type { AuthedEnv } from "../_shared/context";
import { requireAuth } from "../_shared/require-auth";
import { createMyProfileRoute } from "./create-my-profile";
import { deleteMyProfileImageRoute } from "./delete-my-profile-image";
import { getMyProfileRoute } from "./get-my-profile";
import { uploadMyProfileImageRoute } from "./upload-my-profile-image";

// myprofile 機能の API をまとめる（全部ログイン必須）
export function myprofileRoutes() {
  return new OpenAPIHono<AuthedEnv>()
    .use(requireAuth)
    .route("/", getMyProfileRoute())
    .route("/", createMyProfileRoute())
    .route("/images", uploadMyProfileImageRoute())
    .route("/images", deleteMyProfileImageRoute());
}
