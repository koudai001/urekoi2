import { OpenAPIHono, z } from "@hono/zod-openapi";
import type { Env } from "hono";
import type { AuthedEnv } from "./context";
import { ErrorCodes, errorBody } from "./errors";

/** 機能ルーターの共通設定。zod の検証失敗は 400 の validation_error で返す。 */
export function createApiApp<E extends Env = AuthedEnv>() {
  return new OpenAPIHono<E>({
    defaultHook: (result, c) => {
      if (!result.success) {
        return c.json(
          errorBody(ErrorCodes.validationError, "入力内容が正しくありません"),
          400,
        );
      }
    },
  });
}

export const ErrorSchema = z
  .object({
    ok: z.literal(false),
    error: z.object({
      code: z.string().openapi({ example: "conflict" }),
      message: z.string().openapi({ example: "写真は6枚までです" }),
    }),
  })
  .openapi("ErrorResponse");

/** createRoute の responses に渡すエラー応答。 */
export function jsonError(description: string) {
  return {
    content: { "application/json": { schema: ErrorSchema } },
    description,
  };
}
