import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// テストでは手元の .env（本物の DB の値など）を読まない
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";

export default defineConfig({
  test: {
    projects: [
      // API・seed など。Node で動かす
      {
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["**/node_modules/**", "src/durable-objects/**"],
        },
      },
      // Durable Object。Workers の実行環境（Miniflare）の中で動かす
      {
        plugins: [
          cloudflareTest({
            wrangler: { configPath: "./wrangler.jsonc" },
            // R2 などを Cloudflare の本物につながず、Miniflare の手元のものを使う
            remoteBindings: false,
            miniflare: {
              // secret のテスト用の値（本物の DB にはつながない）
              bindings: {
                DATABASE_URL: "file:./local.db",
                DATABASE_AUTH_TOKEN: "",
                BETTER_AUTH_SECRET: "local-dev-secret",
              },
            },
          }),
        ],
        test: {
          name: "workers",
          include: ["src/durable-objects/**/*.test.ts"],
        },
      },
    ],
  },
});
