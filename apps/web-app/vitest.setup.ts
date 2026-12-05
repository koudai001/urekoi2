import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// テストごとに、描いた画面を片づける
afterEach(() => {
  cleanup();
});
