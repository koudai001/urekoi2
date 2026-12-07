import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, eq, sql } from "drizzle-orm";
import { message, userMatch } from "../../db/schema";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { isSqliteBusyError, withBusyRetry } from "../_shared/sqlite-error";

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
    409: jsonError("混み合っている"),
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
      // 当事者か（自分の user_match があるか）。相手の user id もここでわかる
      const mine = await db.query.userMatch.findFirst({
        where: { userId, matchId },
      });
      if (mine === undefined) {
        return c.json(
          errorBody(ErrorCodes.notFound, "トークが見つかりません"),
          404,
        );
      }

      // 保存と、一覧の写し（user_match）の更新を、まとめて1つのトランザクションで
      const result = await withBusyRetry(() =>
        db.transaction(
          async (tx) => {
            const [created] = await tx
              .insert(message)
              .values({
                matchId,
                senderUserId: userId,
                body: input.body,
                clientId: input.clientId,
              })
              .onConflictDoNothing()
              .returning();
            if (created === undefined) {
              // 同じ人の同じ clientId の送り直し。前に保存したものを返す（未読は増やさない）
              const [existing] = await tx
                .select()
                .from(message)
                .where(
                  and(
                    eq(message.matchId, matchId),
                    eq(message.senderUserId, userId),
                    eq(message.clientId, input.clientId),
                  ),
                );
              return { kind: "resent", message: existing } as const;
            }

            const activity = {
              lastActivityAt: created.createdAt,
              lastSenderUserId: userId,
            };
            // 自分の行：最後の時刻・最後に送った人
            await tx
              .update(userMatch)
              .set(activity)
              .where(
                and(
                  eq(userMatch.userId, userId),
                  eq(userMatch.matchId, matchId),
                ),
              );
            // 相手の行：上の2つと、未読 +1
            await tx
              .update(userMatch)
              .set({
                ...activity,
                unreadCount: sql`${userMatch.unreadCount} + 1`,
              })
              .where(
                and(
                  eq(userMatch.userId, mine.partnerUserId),
                  eq(userMatch.matchId, matchId),
                ),
              );
            return { kind: "created", message: created } as const;
          },
          { behavior: "immediate" },
        ),
      )
        // やり直しても混み合っていたら、409 にする
        .catch((error: unknown) => {
          if (isSqliteBusyError(error)) return { kind: "busy" } as const;
          throw error;
        });

      if (result.kind === "busy") {
        return c.json(
          errorBody(
            ErrorCodes.conflict,
            "混み合っています。もう一度お試しください",
          ),
          409,
        );
      }

      const saved = result.message;
      const toResponse = (from: "me" | "partner") => ({
        id: saved.id,
        from,
        body: saved.body,
        createdAt: saved.createdAt.toISOString(),
      });

      // 新しく保存できたら、2人の UserSocket に知らせる。届かなくても、保存は済んでいるので成功として返す
      if (result.kind === "created") {
        await Promise.allSettled([
          c.env.USER_SOCKET.getByName(userId).notify({
            type: "message",
            matchId,
            message: toResponse("me"),
          }),
          c.env.USER_SOCKET.getByName(mine.partnerUserId).notify({
            type: "message",
            matchId,
            message: toResponse("partner"),
          }),
        ]);
      }

      return c.json(toResponse("me"), 201);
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
