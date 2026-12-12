import { defineConfig } from "drizzle-kit";

// トークルームの DO の SQLite 用。マイグレーションは DO が起動したときに当てる
export default defineConfig({
  out: "./src/durable-objects/chat-room/drizzle",
  schema: "./src/durable-objects/chat-room/schema.ts",
  dialect: "sqlite",
  driver: "durable-sqlite",
});
