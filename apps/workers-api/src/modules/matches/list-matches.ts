import { createRoute, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import type { SQL } from "drizzle-orm";
import { ErrorCodes, errorBody } from "../_shared/errors";
import { createApiApp, jsonError } from "../_shared/openapi";
import { afterCursor, decodeCursor, paginate } from "../_shared/paginate";
import { imageUrl } from "../_shared/storage-keys";

// 1 回に返す件数（既定と上限）
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// クエリ（?limit=&cursor=）。クエリは文字列で届くので limit は数値に変換する
const RequestQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).optional(),
  cursor: z.string().optional(),
});

// 返すもの：マッチと、一覧に出す相手の情報だけ。続きがなければ nextCursor は null
const ResponseSchema = z.object({
  matches: z.array(
    z.object({
      id: z.number(),
      matchedAt: z.string(),
      // 最後に動きがあった時刻（一覧の右に出す）
      lastActivityAt: z.string(),
      // 未読の数
      unreadCount: z.number(),
      // 最後にメッセージを送ったのはどちらか。null ならまだメッセージがない
      lastMessageFrom: z.enum(["me", "partner"]).nullable(),
      partner: z.object({
        // 写真がない人のダミー画像を決めるのに使う
        profileId: z.number(),
        nickname: z.string(),
        // メインの写真。まだなければ null
        imageUrl: z.string().nullable(),
      }),
    }),
  ),
  nextCursor: z.string().nullable(),
});

// GET /api/matches の定義
const route = createRoute({
  method: "get",
  path: "/",
  request: { query: RequestQuerySchema },
  responses: {
    200: {
      description: "自分のマッチ（動きがあった新しい順）",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: jsonError("cursor が不正"),
    500: jsonError("内部エラー"),
  },
});

export function listMatchesRoute() {
  return createApiApp().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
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
      // 自分のマッチを、相手のプロフィールとメインの写真ごと 1 回で読む。次ページの有無を判定するため 1 件多く取る
      const rows = await db.query.userMatch.findMany({
        where: {
          userId,
          // 動きがあった新しい順で、前ページの続きから
          RAW:
            cursor === undefined
              ? undefined
              : (t) => afterCursor(cursor, t.lastActivityAt, t.id) as SQL,
        },
        orderBy: { lastActivityAt: "desc", id: "desc" },
        limit: limit + 1,
        // 相手のプロフィールと、メインの写真だけ
        with: {
          partnerProfile: {
            with: { images: { orderBy: { sortOrder: "asc" }, limit: 1 } },
          },
        },
      });

      // limit + 1 件取った行を、今回返す行と次のカーソルに分ける
      const { items, nextCursor } = paginate(
        rows,
        limit,
        (r) => r.lastActivityAt,
      );

      const matches = items.map((m) => {
        const p = m.partnerProfile;
        const mainImage = p.images[0];
        return {
          id: m.matchId,
          matchedAt: m.createdAt.toISOString(),
          lastActivityAt: m.lastActivityAt.toISOString(),
          unreadCount: m.unreadCount,
          lastMessageFrom:
            m.lastSenderUserId === null
              ? null
              : m.lastSenderUserId === userId
                ? ("me" as const)
                : ("partner" as const),
          partner: {
            profileId: p.id,
            nickname: p.nickname,
            imageUrl: mainImage
              ? imageUrl(c.env.IMAGE_BASE_URL, mainImage.imageKey)
              : null,
          },
        };
      });

      return c.json({ matches, nextCursor }, 200);
    } catch (err) {
      logger.error("マッチの一覧の取得に失敗", { error: err, userId });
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
