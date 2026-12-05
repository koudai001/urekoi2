import { defineConfig } from "vitest/config";

// web のテスト。ブラウザの代わりに jsdom で画面を作って動かす
export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
  // tsconfig.json の paths（@/ → src/）をテストでも使う
  resolve: { tsconfigPaths: true },
});
