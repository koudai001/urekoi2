import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "../../app";
import { createUserWithProfile } from "../../test/factories";
import { createTestApp } from "../../test/test-app";
import { authHeaders } from "../../test/test-auth";

let app: AppType;
let userId: string;
let sockets: ReturnType<typeof fakeUserSockets>;

// テストごとに空の DB を作り、プロフィールのある user と、偽物の UserSocket を用意する
beforeEach(async () => {
  const created = await createTestApp();
  app = created.app;
  userId = await createUserWithProfile(created.db, "自分");
  sockets = fakeUserSockets();
});

// 本物の UserSocket の代わり。受け取ったリクエストを覚え、決まった返事を返す（Node では 101 と WebSocket を作れないので 200）
function fakeUserSockets() {
  const stub = {
    fetch: vi.fn(
      async (_request: Request) =>
        new Response("UserSocket の返事", { status: 200 }),
    ),
  };
  const binding = { getByName: vi.fn(() => stub) };
  return { binding, stub };
}

// GET /api/ws を呼ぶ（headers で、ログインや Upgrade を付ける）
function connect(headers: Record<string, string>) {
  const client = testClient(
    app,
    { IMAGE_BASE_URL: "https://img.test", USER_SOCKET: sockets.binding },
    undefined,
    { headers },
  );
  return client.api.ws.$get();
}

describe("GET /api/ws", () => {
  it("ログインしていれば、自分の UserSocket に渡し、その返事をそのまま返す", async () => {
    const res = await connect({ ...authHeaders(userId), Upgrade: "websocket" });

    expect(sockets.binding.getByName).toHaveBeenCalledWith(userId);
    expect(sockets.stub.fetch).toHaveBeenCalled();
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("UserSocket の返事");
  });

  it("Upgrade: websocket がなければ 426（UserSocket は呼ばない）", async () => {
    const res = await connect(authHeaders(userId));

    expect(res.status).toBe(426);
    expect(sockets.binding.getByName).not.toHaveBeenCalled();
  });

  it("ログインしていなければ 401", async () => {
    const res = await connect({ Upgrade: "websocket" });

    expect(res.status).toBe(401);
  });
});
