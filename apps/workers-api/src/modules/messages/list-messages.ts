import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import type { SQL } from "drizzle-orm";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { afterCursor, decodeCursor, paginate } from "../_shared/paginate";

// 1 回に返す件数（既定と上限）
const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

// パス（/api/matches/:matchId/messages）。matchId は正の整数
const RequestParamsSchema = z.object({
  matchId: z.coerce.number().int().positive(),
});

// クエリ（?limit=&cursor=）。クエリは文字列で届くので limit は数値に変換する
const RequestQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).optional(),
  cursor: z.string().optional(),
});

// 返すもの：メッセージ（新しい順）。続きがなければ nextCursor は null
const ResponseSchema = z.object({
  messages: z.array(
    z.object({
      id: z.number(),
      // 送ったのはどちらか（画面で、右に出すか左に出すかに使う）
      from: z.enum(["me", "partner"]),
      body: z.string(),
      createdAt: z.string(),
    }),
  ),
  nextCursor: z.string().nullable(),
});

// GET /api/matches/:matchId/messages の定義
const route = createRoute({
  method: "get",
  path: "/",
  request: { params: RequestParamsSchema, query: RequestQuerySchema },
  responses: {
    200: {
      description: "マッチのメッセージ（新しい順）",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: jsonError("cursor が不正"),
    404: jsonError("マッチがない、または当事者ではない"),
    500: jsonError("内部エラー"),
  },
});

export function listMessagesRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const { matchId } = c.req.valid("param");
    const query = c.req.valid("query");
    const limit = query.limit ?? DEFAULT_LIMIT;

    // カーソルがあれば、その続きから（壊れていたら 400）
    const cursor =
      query.cursor === undefined ? undefined : decodeCursor(query.cursor);
    if (query.cursor !== undefined && cursor === undefined) {
      return c.json(
        errorBody(ErrorCodes.validationError, "cursor が不正です"),
        400,
      );
    }

    try {
      // 当事者か（自分の user_match があるか）。ちがえば、マッチがあることも知らせない
      const mine = await db.query.userMatch.findFirst({
        where: { userId, matchId },
      });
      if (mine === undefined) {
        return c.json(
          errorBody(ErrorCodes.notFound, "トークが見つかりません"),
          404,
        );
      }

      // このマッチのメッセージを、新しい順に、前ページの続きから読む。次ページの有無を判定するため 1 件多く取る
      const rows = await db.query.message.findMany({
        where: {
          matchId,
          RAW:
            cursor === undefined
              ? undefined
              : (t) => afterCursor(cursor, t.createdAt, t.id) as SQL,
        },
        orderBy: { createdAt: "desc", id: "desc" },
        limit: limit + 1,
      });
      const { items: messages, nextCursor } = paginate(
        rows,
        limit,
        (r) => r.createdAt,
      );

      return c.json(
        {
          messages: messages.map((m) => ({
            id: m.id,
            from:
              m.senderUserId === userId
                ? ("me" as const)
                : ("partner" as const),
            body: m.body,
            createdAt: m.createdAt.toISOString(),
          })),
          nextCursor,
        },
        200,
      );
    } catch (err) {
      logger.error("メッセージの取得に失敗", { error: err, userId, matchId });
      return c.json(
        errorBody(
          ErrorCodes.internalError,
          "読み込めませんでした。時間をおいてもう一度お試しください",
        ),
        500,
      );
    }
  });
}
