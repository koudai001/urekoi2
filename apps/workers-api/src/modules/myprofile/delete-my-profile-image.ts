import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { profile, profileImage } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";

// パス（/:id）の検証。文字列で届くので数値に変換する
const ParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

// DELETE /api/myprofile/images/{id} の定義
const route = createRoute({
  method: "delete",
  path: "/{id}",
  request: { params: ParamsSchema },
  responses: {
    204: { description: "削除した" },
    400: jsonError("id が不正"),
    404: jsonError("プロフィールがない、または自分の写真ではない"),
    409: jsonError("メインの写真は削除できない"),
    500: jsonError("内部エラー"),
  },
});

export function deleteMyProfileImageRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { id } = c.req.valid("param");

    try {
      const [myProfile] = await db
        .select({ id: profile.id })
        .from(profile)
        .where(eq(profile.userId, userId))
        .limit(1);
      if (myProfile === undefined) {
        return c.json(
          errorBody(ErrorCodes.notFound, "先にプロフィールを作成してください"),
          404,
        );
      }

      // 確かめる・消す・番号を振り直すまでを1つの transaction にする
      const result = await db.transaction(
        async (tx) => {
          const images = await tx
            .select({
              id: profileImage.id,
              imageKey: profileImage.imageKey,
              sortOrder: profileImage.sortOrder,
            })
            .from(profileImage)
            .where(eq(profileImage.profileId, myProfile.id))
            .orderBy(asc(profileImage.sortOrder));
          const target = images.find((image) => image.id === id);
          if (target === undefined) return { kind: "notFound" } as const;
          if (images[0]?.id === id) return { kind: "main" } as const;

          await tx.delete(profileImage).where(eq(profileImage.id, id));
          // 消した写真より後ろの写真を、まとめて1つ前にずらす（1回の SQL）
          await tx
            .update(profileImage)
            .set({ sortOrder: sql`${profileImage.sortOrder} - 1` })
            .where(
              and(
                eq(profileImage.profileId, myProfile.id),
                gt(profileImage.sortOrder, target.sortOrder),
              ),
            );
          return { kind: "deleted", imageKey: target.imageKey } as const;
        },
        { behavior: "immediate" },
      );

      if (result.kind === "notFound") {
        return c.json(
          errorBody(ErrorCodes.notFound, "写真が見つかりませんでした"),
          404,
        );
      }
      if (result.kind === "main") {
        return c.json(
          errorBody(ErrorCodes.conflict, "メインの写真は削除できません"),
          409,
        );
      }

      // DB から消えたあとに R2 も消す。失敗しても使われないファイルが残るだけなので、画面には成功を返す
      await c.env.STORAGE.delete(result.imageKey).catch((err: unknown) =>
        logger.warn("R2 の写真の削除に失敗", {
          error: err,
          key: result.imageKey,
        }),
      );
      return c.body(null, 204);
    } catch (err) {
      logger.error("プロフィール画像の削除に失敗", { error: err, userId, id });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "写真を削除できませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
