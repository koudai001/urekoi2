import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import * as logger from "@urekoi/logger";
import { and, eq, lt, ne, notExists, or, type SQL } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { like, profile } from "../../db/schema";
import type { AuthedEnv } from "../_shared/context";
import { imageUrl } from "../_shared/storage-keys";

// 1 回に返す件数（既定と上限）
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// クエリ（?limit=&cursor=）の検証。クエリは文字列で届くので limit は数値に変換する
const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).optional(),
  cursor: z.string().optional(),
});

// レスポンスの形。続きがなければ nextCursor は null
const ResponseSchema = z.object({
  profiles: z.array(
    // 写真の一覧（先頭がメイン）を足す
    createSelectSchema(profile).extend({
      images: z.array(
        z.object({ id: z.number(), url: z.string(), sortOrder: z.number() }),
      ),
    }),
  ),
  nextCursor: z.string().nullable(),
});

// 前ページ最終行の createdAt + id（新しい順で辿るので「これより前」を取る）
type SearchCursor = {
  createdAt: Date;
  id: number;
};

// timetracking の list-closing-audit-logs と同じく "ミリ秒:id" を base64 にした不透明な文字列
function encodeCursor(createdAt: Date, id: number): string {
  return btoa(`${createdAt.getTime()}:${id}`);
}

// 壊れたカーソルは undefined を返す
function decodeCursor(value: string): SearchCursor | undefined {
  try {
    const [ms, id] = atob(value).split(":").map(Number);
    if (!Number.isFinite(ms) || !Number.isInteger(id)) return undefined;
    return { createdAt: new Date(ms), id };
  } catch {
    return undefined;
  }
}

// GET /api/search の定義（OpenAPI ドキュメントにも使われる）
const route = createRoute({
  method: "get",
  path: "/",
  request: { query: QuerySchema },
  responses: {
    200: {
      description: "お相手の一覧（新しい順）",
      content: { "application/json": { schema: ResponseSchema } },
    },
    400: { description: "cursor が不正" },
    500: { description: "内部エラー" },
  },
});

export function listSearchProfilesRoute() {
  return new OpenAPIHono<AuthedEnv>().openapi(route, async (c) => {
    const db = c.var.db;
    const userId = c.get("userId");
    const query = c.req.valid("query");
    const limit = query.limit ?? DEFAULT_LIMIT;

    // カーソルがあれば、前ページの最後より古いものだけにする（壊れていたら 400）
    const cursor =
      query.cursor === undefined ? undefined : decodeCursor(query.cursor);
    if (query.cursor !== undefined && cursor === undefined) {
      return c.json({ error: "cursor が不正です" }, 400);
    }

    // 写真も with で一緒に読む。次ページの有無を判定するため 1 件多く取る
    const rows = await db.query.profile
      .findMany({
        where: {
          RAW: (t) =>
            and(
              // 自分のプロフィールは除く
              ne(t.userId, userId),
              // 自分がいいね済みの人は出さない（マッチした人も含む）
              notExists(
                db
                  .select({ id: like.id })
                  .from(like)
                  .where(
                    and(
                      eq(like.fromUserId, userId),
                      eq(like.toUserId, t.userId),
                    ),
                  ),
              ),
              // created_at が前ページの最後より古い（同じなら id で比べる）
              cursor === undefined
                ? undefined
                : or(
                    lt(t.createdAt, cursor.createdAt),
                    and(eq(t.createdAt, cursor.createdAt), lt(t.id, cursor.id)),
                  ),
            ) as SQL,
        },
        orderBy: { createdAt: "desc", id: "desc" },
        limit: limit + 1,
        with: {
          images: {
            columns: { id: true, imageKey: true, sortOrder: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      })
      .catch((err: unknown) => {
        logger.error("お相手一覧の取得に失敗", { error: err, userId });
        return null;
      });
    if (rows === null) {
      return c.json({ error: "internal server error" }, 500);
    }

    // limit + 1 件取れたら続きがある。余分な 1 件を捨て、最後の 1 件からカーソルを作る
    const hasMore = rows.length > limit;
    const profiles = hasMore ? rows.slice(0, limit) : rows;
    const last = profiles.at(-1);
    const nextCursor =
      hasMore && last !== undefined
        ? encodeCursor(last.createdAt, last.id)
        : null;

    // 写真に、表示用の url を付ける
    const withImages = profiles.map((p) => ({
      ...p,
      images: p.images.map((i) => ({
        id: i.id,
        url: imageUrl(c.env.IMAGE_BASE_URL, i.imageKey),
        sortOrder: i.sortOrder,
      })),
    }));

    return c.json({ profiles: withImages, nextCursor }, 200);
  });
}
