/**
 * 失敗時は `{ ok: false, error: { code, message } }` を返す。
 * code は機械可読の小文字スネーク、message は日本語のユーザー向け文言。
 */
export const ErrorCodes = {
  validationError: "validation_error",
  unauthorized: "unauthorized",
  notFound: "not_found",
  /** 今の状態では受け付けられない（409）。例：写真が上限の枚数 */
  conflict: "conflict",
  /** ファイルが大きすぎる（413）。 */
  payloadTooLarge: "payload_too_large",
  /** 受け付けない形式のファイル（415）。 */
  unsupportedMediaType: "unsupported_media_type",
  internalError: "internal_error",
} as const;

type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/** エラーレスポンスのボディを作る。 */
export function errorBody(code: ErrorCode, message: string) {
  return { ok: false as const, error: { code, message } };
}
