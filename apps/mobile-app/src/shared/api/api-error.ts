import * as commonLabel from "@urekoi/core/labels/common";
import type { ClientResponse } from "hono/client";
import { z } from "zod";

// API のエラー本文の形（{ ok: false, error: { code, message } }）
const ErrorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

// API の失敗。status・code・画面に出す message を持つ
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// 失敗したレスポンスから code と message を取り出して投げる。取れなければ unknown と共通の文言
export async function throwApiError(
  res: ClientResponse<unknown, number, "json">,
): Promise<never> {
  const body: unknown = await res.json().catch(() => null);
  const parsed = ErrorBodySchema.safeParse(body);
  const { code, message } = parsed.success
    ? parsed.data.error
    : { code: "unknown", message: commonLabel.serverError };
  throw new ApiError(res.status, code, message);
}
