import { evictDurableObject, reset, runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeCursor } from "../../modules/_shared/paginate";
import type { ChatRoom } from "./chat-room";
import { USER_ID_HEADER } from "./headers";
import { message, readState } from "./schema";

// テストごとに、DO の中身を消す（ほかのテストのデータとまざらないように）
afterEach(() => reset());

// user-a が、新しい clientId でメッセージを1通送る
function send(stub: DurableObjectStub<ChatRoom>, body: string) {
  return stub.sendMessage({
    senderUserId: "user-a",
    body,
    clientId: crypto.randomUUID(),
  });
}

// userId として部屋に WebSocket でつなぎ、届いたものを順にためる
async function openSocket(stub: DurableObjectStub, userId: string) {
  const res = await stub.fetch("http://chat-room/", {
    headers: { Upgrade: "websocket", [USER_ID_HEADER]: userId },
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

// 部屋の SQLite にある read_state を、user_id の順で読む
function readReadStates(stub: DurableObjectStub) {
  return runInDurableObject(stub, async (_room, state) =>
    drizzle(state.storage).select().from(readState).orderBy(readState.userId),
  );
}

// 部屋の SQLite にあるメッセージを、送った順で読む
function readMessages(stub: DurableObjectStub) {
  return runInDurableObject(stub, async (_room, state) =>
    drizzle(state.storage).select().from(message).orderBy(message.id),
  );
}

describe("ChatRoom", () => {
  describe("マイグレーション", () => {
    it("起動すると、マイグレーションで message と read_state のテーブルができる", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      // テーブルがなければ、読むときにエラーになる
      const rows = await runInDurableObject(stub, async (_room, state) => {
        const db = drizzle(state.storage);
        return {
          messages: await db.select().from(message),
          readStates: await db.select().from(readState),
        };
      });

      expect(rows).toEqual({ messages: [], readStates: [] });
    });
  });

  describe("fetch（WebSocket）", () => {
    // トークルームにリクエストを送る（WebSocket でつなぐときは Upgrade を付ける）
    function connect(stub: DurableObjectStub, headers: HeadersInit) {
      return stub.fetch("http://chat-room/", { headers });
    }

    it("user id を付けてつなぐと 101 が返り、接続に誰のものかが付いている", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      const res = await connect(stub, {
        Upgrade: "websocket",
        [USER_ID_HEADER]: "user-a",
      });

      expect(res.status).toBe(101);
      expect(res.webSocket).not.toBeNull();
      res.webSocket?.accept();

      const attachments = await runInDurableObject(stub, (_room, state) =>
        state.getWebSockets().map((ws) => ws.deserializeAttachment()),
      );
      expect(attachments).toEqual([{ userId: "user-a" }]);

      res.webSocket?.close();
    });

    it("WebSocket でないリクエストは 426", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      const res = await connect(stub, { [USER_ID_HEADER]: "user-a" });

      expect(res.status).toBe(426);
    });

    it("user id がなければ 400", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      const res = await connect(stub, { Upgrade: "websocket" });

      expect(res.status).toBe(400);
    });
  });

  describe("ensureReadStates", () => {
    it("2人を登録すると、read_state に2行でき、既読の位置は 0", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      await stub.ensureReadStates(["user-a", "user-b"]);

      expect(await readReadStates(stub)).toEqual([
        { userId: "user-a", lastReadMessageId: 0 },
        { userId: "user-b", lastReadMessageId: 0 },
      ]);
    });

    it("2回呼んでも、2行のまま", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      await stub.ensureReadStates(["user-a", "user-b"]);
      await stub.ensureReadStates(["user-a", "user-b"]);

      expect(await readReadStates(stub)).toHaveLength(2);
    });

    it("同時に ensureReadStates を呼んでも、2行のまま", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      await Promise.all(
        Array.from({ length: 10 }, () =>
          stub.ensureReadStates(["user-a", "user-b"]),
        ),
      );

      expect(await readReadStates(stub)).toHaveLength(2);
    });
  });

  describe("sendMessage", () => {
    it("送ると保存され、送ったメッセージが返る", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      const result = await stub.sendMessage({
        senderUserId: "user-a",
        body: "こんにちは",
        clientId: "c1",
      });

      expect(result).toMatchObject({
        created: true,
        message: { senderUserId: "user-a", body: "こんにちは", clientId: "c1" },
      });
      expect(await readMessages(stub)).toEqual([result.message]);
    });

    describe("再送", () => {
      it("再送しても、二重に保存されない", async () => {
        const stub = env.CHAT_ROOM.getByName("1");
        const input = {
          senderUserId: "user-a",
          body: "こんにちは",
          clientId: "c1",
        };

        const first = await stub.sendMessage(input);
        const resent = await stub.sendMessage(input);

        expect(resent).toEqual({ created: false, message: first.message });
        expect(await readMessages(stub)).toHaveLength(1);
      });

      it("相手が同じ clientId で送っても、再送とは見なさない", async () => {
        const stub = env.CHAT_ROOM.getByName("1");

        await stub.sendMessage({
          senderUserId: "user-a",
          body: "わたしから",
          clientId: "c1",
        });
        const fromPartner = await stub.sendMessage({
          senderUserId: "user-b",
          body: "あいてから",
          clientId: "c1",
        });

        expect(fromPartner.created).toBe(true);
        expect((await readMessages(stub)).map((m) => m.body)).toEqual([
          "わたしから",
          "あいてから",
        ]);
      });
    });

    describe("WebSocket で届ける", () => {
      it("送ると、送った人には me、相手には partner として届く", async () => {
        const stub = env.CHAT_ROOM.getByName("1");
        const a = await openSocket(stub, "user-a");
        const b = await openSocket(stub, "user-b");

        const { message: saved } = await send(stub, "こんにちは");

        const expected = (from: "me" | "partner") => ({
          type: "message",
          message: {
            id: saved.id,
            from,
            body: "こんにちは",
            createdAt: saved.createdAt.toISOString(),
          },
        });
        await vi.waitFor(() => {
          expect(a.received).toEqual([expected("me")]);
          expect(b.received).toEqual([expected("partner")]);
        });
        a.ws.close();
        b.ws.close();
      });

      it("再送では届かない", async () => {
        const stub = env.CHAT_ROOM.getByName("1");
        const b = await openSocket(stub, "user-b");
        const input = {
          senderUserId: "user-a",
          body: "1通目",
          clientId: "c1",
        };

        await stub.sendMessage(input);
        await stub.sendMessage(input);
        // 再送のあとに別のメッセージを送り、届いたのが1通目と2通目だけなら、再送は届いていない
        await send(stub, "2通目");

        await vi.waitFor(() => {
          expect(
            b.received.map(
              (r) => (r as { message: { body: string } }).message.body,
            ),
          ).toEqual(["1通目", "2通目"]);
        });
        b.ws.close();
      });
    });

    describe("同時に送ったとき", () => {
      it("同じ人が同じ clientId で同時に再送しても、1通だけ保存される", async () => {
        const stub = env.CHAT_ROOM.getByName("1");
        const input = {
          senderUserId: "user-a",
          body: "こんにちは",
          clientId: "c1",
        };

        const results = await Promise.all(
          Array.from({ length: 10 }, () => stub.sendMessage(input)),
        );

        expect(results.filter((r) => r.created)).toHaveLength(1);
        expect(new Set(results.map((r) => r.message.id)).size).toBe(1);
        expect(await readMessages(stub)).toHaveLength(1);
      });

      it("ちがうメッセージを同時に送っても、全部保存され、id が重ならない", async () => {
        const stub = env.CHAT_ROOM.getByName("1");

        const results = await Promise.all(
          Array.from({ length: 10 }, (_, i) => send(stub, `${i + 1}通目`)),
        );

        expect(results.every((r) => r.created)).toBe(true);
        expect(new Set(results.map((r) => r.message.id)).size).toBe(10);
        expect(await readMessages(stub)).toHaveLength(10);
      });
    });
  });

  describe("listMessages", () => {
    it("まだメッセージがなければ、空で、続きもない", async () => {
      const stub = env.CHAT_ROOM.getByName("1");

      expect(await stub.listMessages({ limit: 20 })).toEqual({
        messages: [],
        nextCursor: null,
      });
    });

    it("新しい順に返る", async () => {
      const stub = env.CHAT_ROOM.getByName("1");
      await send(stub, "1通目");
      await send(stub, "2通目");

      const { messages } = await stub.listMessages({ limit: 20 });
      expect(messages.map((m) => m.body)).toEqual(["2通目", "1通目"]);
    });

    it("limit ごとに分かれ、nextCursor で古い方へ順に読める。最後のページでは null", async () => {
      const stub = env.CHAT_ROOM.getByName("1");
      await send(stub, "1通目");
      await send(stub, "2通目");
      await send(stub, "3通目");

      const first = await stub.listMessages({ limit: 2 });
      expect(first.messages.map((m) => m.body)).toEqual(["3通目", "2通目"]);
      expect(first.nextCursor).not.toBeNull();

      const second = await stub.listMessages({
        limit: 2,
        cursor: decodeCursor(first.nextCursor ?? ""),
      });
      expect(second.messages.map((m) => m.body)).toEqual(["1通目"]);
      expect(second.nextCursor).toBeNull();
    });
  });

  describe("markRead", () => {
    it("メッセージが3通あるとき、その人の既読の位置が3通目の id になる", async () => {
      const stub = env.CHAT_ROOM.getByName("1");
      await stub.ensureReadStates(["user-a", "user-b"]);
      await send(stub, "1通目");
      await send(stub, "2通目");
      const third = await send(stub, "3通目");

      const result = await stub.markRead("user-b");

      expect(result).toEqual({ lastReadMessageId: third.message.id });
      expect(await readReadStates(stub)).toContainEqual({
        userId: "user-b",
        lastReadMessageId: third.message.id,
      });
    });

    it("相手の既読の位置は変わらない", async () => {
      const stub = env.CHAT_ROOM.getByName("1");
      await stub.ensureReadStates(["user-a", "user-b"]);
      await send(stub, "1通目");

      await stub.markRead("user-b");

      expect(await readReadStates(stub)).toContainEqual({
        userId: "user-a",
        lastReadMessageId: 0,
      });
    });

    it("メッセージがなければ、0 のまま", async () => {
      const stub = env.CHAT_ROOM.getByName("1");
      await stub.ensureReadStates(["user-a", "user-b"]);

      expect(await stub.markRead("user-b")).toEqual({ lastReadMessageId: 0 });
    });
  });

  describe("永続化", () => {
    it("再起動しても、マイグレーションでエラーにならず、データが残る", async () => {
      const stub = env.CHAT_ROOM.getByName("1");
      await send(stub, "こんにちは");

      // メモリから外す。次に呼ぶと、コンストラクタとマイグレーションがもう一度動く
      await evictDurableObject(stub);

      expect((await readMessages(stub)).map((m) => m.body)).toEqual([
        "こんにちは",
      ]);
    });

    it("ほかの部屋のデータとはまざらない", async () => {
      const room1 = env.CHAT_ROOM.getByName("1");
      const room2 = env.CHAT_ROOM.getByName("2");
      await send(room1, "部屋1のメッセージ");

      expect(await readMessages(room2)).toEqual([]);
    });
  });
});
