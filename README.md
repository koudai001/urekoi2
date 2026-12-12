## 技術構成(monorepo)

```
apps/
  web-app/       SPAの静的配信: React / TanStack Router / TanStack Query / react-hook-form
  mobile-app/    スマホアプリ: Expo
  web-e2e/       web-app の E2E: Playwright
  mobile-e2e/    mobile-app の E2E: Maestro
  workers-api/   API: Hono / Cloudflare Workers / Drizzle ORM / Turso(libSQL、マルチリージョンread replica) / better-auth
packages/
  core/          web-app/workers-api共通の定数・型
  email/         メール送信
  logger/        ログ（console + Sentry）
```

- infra: Cloudflare Workers（web: urekoi.com / API: api.urekoi.com）
- tools: Turborepo / Biome / Sentry / GTM

## workers-api構成(垂直スライス)

```
modules/<機能>/                  1機能1ディレクトリ
  <機能>.routes.ts               機能内のルートをまとめる（共通ミドルウェアもここ）
  <動詞-名詞>.ts                 1エンドポイント1ファイル（zod・route・handler・DBアクセス）
  <動詞-名詞>.test.ts            エンドポイントのテスト
```

例: `modules/myprofile/create-my-profile.ts`

## データ取得（web-app / mobile-app）

- サーバ状態は TanStack Query のキャッシュに一本化
- entities は queryOptions と mutation だけ export（取得の hook は作らない）。ページで直接呼ぶ
- web: ルート（beforeLoad / loader）で先に取得 → ページは `useSuspenseQuery`
- mobile: Expo Router に loader がない → ページは `useQuery`、`isPending` / `error` で出し分け
- 更新成功時は対象クエリのみ invalidate

## API呼び出しのエラー処理（web-app / mobile-app）

- API は失敗時 `{ ok: false, error: { code, message } }` を返す（`errorBody`）
- クライアントは `throwApiError(res)` で、API の message をそのまま投げて画面に出す

```ts
if (!res.ok) return throwApiError(res);
```

- ステータスで扱いを変えたいときだけ `switch (res.status)`（例: 404 を `null` にする）

## 認証

- better-authを使用
- パスワードレス（Email OTP）。メールに届いた6桁のコードでログインし、未登録のアドレスならそのまま登録される
- ミドルウェアがリクエストごとにセッションを確認し、無ければ401
- 認証OKなら`userId`をセットして後続のハンドラに渡す

## バリデーション

- zodスキーマをミドルウェアとして差し込む
- リクエストが来た時点で自動検証、失敗したら自動で400(ハンドラ側は検証済みデータを受け取るのみ)

## APIテスト方針

- Node環境で実行する。
- テストごとに一時SQLiteを作り、マイグレーションを適用する。終了後に削除する。
- `createApp({ config, db, auth })` にテスト用DBを渡し、APIは `c.var.db` を使う。
- 認証は `createTestAuth()` を差し込み、`authHeaders(userId)` でユーザーを指定する。

## チャット

- メッセージと既読は Turso（`message`、`user_match`）に保存
- 送る・読む・既読：HTTP
- 受け取る：1ユーザー1つの `UserSocket` DO に、アプリを開いている間 WebSocket を1本つなぐ（Hibernation API）
- 送る API は、保存したら2人の `UserSocket` に知らせる → それぞれのアプリに届く

## WAF

- Rate limiting `otp-send-limit`：`api.urekoi.com` の `/api/auth/email-otp*` を同一IP 10秒5回超で Block（OTPメールの大量送信対策）
