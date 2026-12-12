import { reset, runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";

// テストごとに、DO の中身を消す（ほかのテストのデータとまざらないように）
afterEach(() => reset());

// UserSocket に WebSocket でつなぎ、届いたものを順にためる
async function openSocket(stub: DurableObjectStub) {
  const res = await stub.fetch("http://user-socket/", {
    headers: { Upgrade: "websocket" },
  });
  const ws = res.webSocket;
  if (ws === null) throw new Error("つなげませんでした");
  ws.accept();
  const received: unknown[] = [];
  ws.addEventListener("message", (event) => {
    received.push(JSON.parse(event.data as string));
  });
  return { ws, received };
}

describe("UserSocket", () => {
  describe("fetch（WebSocket）", () => {
    it("WebSocket でつなぐと 101 が返り、DO が接続を持つ", async () => {
      const stub = env.USER_SOCKET.getByName("user-a");

      const res = await stub.fetch("http://user-socket/", {
        headers: { Upgrade: "websocket" },
      });

      expect(res.status).toBe(101);
      expect(res.webSocket).not.toBeNull();
      res.webSocket?.accept();

      const count = await runInDurableObject(
        stub,
        (_socket, state) => state.getWebSockets().length,
      );
      expect(count).toBe(1);

      res.webSocket?.close();
    });

    it("WebSocket でないリクエストは 426", async () => {
      const stub = env.USER_SOCKET.getByName("user-a");

      const res = await stub.fetch("http://user-socket/");

      expect(res.status).toBe(426);
    });
  });

  describe("自動の pong", () => {
    it("ping を送ると、pong が返る", async () => {
      const stub = env.USER_SOCKET.getByName("user-a");
      const res = await stub.fetch("http://user-socket/", {
        headers: { Upgrade: "websocket" },
      });
      const ws = res.webSocket;
      if (ws === null) throw new Error("つなげませんでした");
      ws.accept();
      const received: unknown[] = [];
      ws.addEventListener("message", (event) => received.push(event.data));

      ws.send("ping");

      await vi.waitFor(() => expect(received).toEqual(["pong"]));
      ws.close();
    });
  });

  describe("notify", () => {
    it("同じ人が2台つないでいるとき、2台とも同じものが届く", async () => {
      const stub = env.USER_SOCKET.getByName("user-a");
      const phone = await openSocket(stub);
      const pc = await openSocket(stub);
      const event = { type: "message", matchId: 1 };

      await stub.notify(event);

      await vi.waitFor(() => {
        expect(phone.received).toEqual([event]);
        expect(pc.received).toEqual([event]);
      });
      phone.ws.close();
      pc.ws.close();
    });

    it("つないでいなければ、何もしない（エラーにならない）", async () => {
      const stub = env.USER_SOCKET.getByName("user-a");

      await expect(
        stub.notify({ type: "message", matchId: 1 }),
      ).resolves.toBeUndefined();
    });
  });
});
