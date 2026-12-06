import { createApp } from "../app";
import { configFromProcessEnv } from "../config";
import { createTestAuth } from "./test-auth";
import { createTestDb } from "./test-db";

// テスト用の設定。本物の DB やメールにはつながない
const testEnv: NodeJS.ProcessEnv = {
  WEB_URL: "http://localhost:5300",
  BETTER_AUTH_URL: "http://localhost:8800",
  EMAIL_PROVIDER: "smtp",
  EMAIL_FROM: "熟恋 <no-reply@test.example.com>",
  IMAGE_BASE_URL: "https://img.test",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "1800",
  DATABASE_URL: "file:./local.db",
  DATABASE_AUTH_TOKEN: "",
  BETTER_AUTH_SECRET: "local-dev-secret",
};

// 一時DBをつないだ app を作る
export async function createTestApp() {
  const db = await createTestDb();
  const app = createApp({
    config: configFromProcessEnv(testEnv),
    db,
    auth: createTestAuth(),
  });
  return { app, db };
}
