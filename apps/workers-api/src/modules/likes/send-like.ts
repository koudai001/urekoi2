import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, eq } from "drizzle-orm";
import { like, match, profile, userMatch } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { isSqliteBusyError, withBusyRetry } from "../_shared/sqlite-error";

// 送るもの：いいねする相手の user id
const RequestBodySchema = z.object({
  toUserId: z.string().min(1),
});

// 返すもの：マッチしたら、そのマッチの id も返す
const ResponseSchema = z.object({
  matched: z.boolean(),
  matchId: z.number().optional(),
});

// POST /api/likes の定義
const route = createRoute({
  method: "post",
  path: "/",
  request: {
    body: {
      content: { "application/json": { schema: RequestBodySchema } },
      required: true,
    },
  },
  responses: {
    201: {
      description: "いいねした（相手もいいね済みならマッチした）",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: jsonError("自分自身へのいいね、または入力が不正"),
    404: jsonError("相手のプロフィールがない"),
    409: jsonError(
      "すでにいいねしている、または同時の書き込みで混み合っている",
    ),
    500: jsonError("内部エラー"),
  },
});

export function sendLikeRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { toUserId } = c.req.valid("json");

    if (toUserId === userId) {
      return c.json(
        errorBody(ErrorCodes.validationError, "自分にはいいねできません"),
        400,
      );
    }

    try {
      const result = await withBusyRetry(() =>
        db.transaction(
          async (tx) => {
            // 相手のプロフィールがあるか（ない人は検索に出ないので、いいねできない）
            const [target] = await tx
              .select({ id: profile.id })
              .from(profile)
              .where(eq(profile.userId, toUserId))
              .limit(1);
            if (target === undefined) return { kind: "notFound" } as const;

            // いいねを作る。もうあれば何もしない（0行）
            const [created] = await tx
              .insert(like)
              .values({ fromUserId: userId, toUserId })
              .onConflictDoNothing()
              .returning({ id: like.id });
            if (created === undefined) return { kind: "alreadyLiked" } as const;

            // 相手がすでに自分にいいねしているか
            const [reverse] = await tx
              .select({ id: like.id })
              .from(like)
              .where(
                and(eq(like.fromUserId, toUserId), eq(like.toUserId, userId)),
              )
              .limit(1);
            if (reverse === undefined) return { kind: "liked" } as const;

            // お互いにいいねしたのでマッチを作る（id の小さい方を user1 に）
            const [user1Id, user2Id] =
              userId < toUserId ? [userId, toUserId] : [toUserId, userId];
            await tx
              .insert(match)
              .values({ user1Id, user2Id })
              .onConflictDoNothing();
            const [matched] = await tx
              .select({ id: match.id })
              .from(match)
              .where(
                and(eq(match.user1Id, user1Id), eq(match.user2Id, user2Id)),
              )
              .limit(1);
            // それぞれから見たマッチの行を作る（一覧はこれを読む）
            await tx
              .insert(userMatch)
              .values([
                { userId, matchId: matched.id, partnerUserId: toUserId },
                {
                  userId: toUserId,
                  matchId: matched.id,
                  partnerUserId: userId,
                },
              ])
              .onConflictDoNothing();
            return { kind: "matched", matchId: matched.id } as const;
          },
          { behavior: "immediate" },
        ),
      )
        // やり直しても混み合っていたら、409 にする
        .catch((error: unknown) => {
          if (isSqliteBusyError(error)) return { kind: "busy" } as const;
          throw error;
        });

      switch (result.kind) {
        case "notFound":
          return c.json(
            errorBody(ErrorCodes.notFound, "お相手が見つかりませんでした"),
            404,
          );
        case "alreadyLiked":
          return c.json(
            errorBody(ErrorCodes.conflict, "すでにいいねしています"),
            409,
          );
        case "busy":
          return c.json(
            errorBody(
              ErrorCodes.conflict,
              "混み合っています。もう一度お試しください",
            ),
            409,
          );
        case "liked":
          return c.json({ matched: false }, 201);
        case "matched":
          return c.json({ matched: true, matchId: result.matchId }, 201);
      }
    } catch (err) {
      logger.error("いいねの送信に失敗", { error: err, userId, toUserId });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "いいねできませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
