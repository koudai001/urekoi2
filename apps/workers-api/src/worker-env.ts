import type {
  DurableObjectNamespace,
  R2Bucket,
} from "@cloudflare/workers-types";
import type { EmailSendBinding } from "@urekoi/email";
import type { ChatRoom } from "./durable-objects/chat-room/chat-room";

/** Cloudflare Workers の env（wrangler.jsonc の vars と secret）。 */
export interface WorkerEnv {
  /** アプリ（画面）のベース URL。CORS と trustedOrigins に使う。 */
  WEB_URL: string;
  /** API 自身のベース URL。better-auth の baseURL に使う。 */
  BETTER_AUTH_URL: string;
  /** メール送信プロバイダ（"cloudflare" / "smtp"）。 */
  EMAIL_PROVIDER: string;
  /** 送信元（From）ヘッダ。 */
  EMAIL_FROM: string;
  /** Cloudflare Email の送信 binding。 */
  EMAIL: EmailSendBinding;
  /** 画像などのファイル置き場（R2）。 */
  STORAGE: R2Bucket;
  /** 画像を配信するベース URL（本番は R2 の独自ドメイン）。 */
  IMAGE_BASE_URL: string;
  /** トークルームの DO。1つのマッチにつき1つ。 */
  CHAT_ROOM: DurableObjectNamespace<ChatRoom>;
  /** ローカルの SMTP（Mailpit）のホスト。 */
  SMTP_HOST?: string;
  /** ローカルの SMTP（Mailpit）のポート。 */
  SMTP_PORT?: string;
  // 以下は secret（wrangler secret put で入れる）。
  /** Turso の接続 URL。 */
  DATABASE_URL: string;
  /** Turso の認証トークン。 */
  DATABASE_AUTH_TOKEN: string;
  /** better-auth のセッション署名鍵。 */
  BETTER_AUTH_SECRET: string;
}
