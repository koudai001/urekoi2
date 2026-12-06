import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppType } from "../../app";
import type { Db } from "../../db";
import { createMatch, createUserWithProfile } from "../../test/factories";
import { createTestApp } from "../../test/test-app";
import type { WorkerEnv } from "../../worker-env";
import { openChatRoom } from "./chat-room-access";

let app: AppType;
let db: Db;
let userId: string;

// テストごとに空の DB を作り、プロフィールのある user を用意する
beforeEach(async () => {
  const created = await createTestApp();
  app = created.app;
  db = created.db;
  userId = await createUserWithProfile(db, "自分");
});

// 本物の DO の代わり。呼ばれ方は vi.fn() で確かめる
function fakeChatRooms() {
  const stub = { ensureReadStates: vi.fn(async () => {}) };
  const binding = { getByName: vi.fn(() => stub) };
  return {
    binding,
    stub,
    chatRooms: binding as unknown as WorkerEnv["CHAT_ROOM"],
  };
}

describe("openChatRoom", () => {
  it("当事者なら、マッチの id の部屋を開いて2人を登録し、部屋と相手を返す", async () => {
    const partner = await createUserWithProfile(db, "相手");
    const matchId = await createMatch(app, userId, partner);
    const rooms = fakeChatRooms();

    const opened = await openChatRoom({
      db,
      chatRooms: rooms.chatRooms,
      userId,
      matchId,
    });

    expect(opened?.partnerUserId).toBe(partner);
    expect(rooms.binding.getByName).toHaveBeenCalledWith(String(matchId));
    expect(rooms.stub.ensureReadStates).toHaveBeenCalledWith([userId, partner]);
  });

  it("マッチがない id なら undefined（部屋は開かない）", async () => {
    const rooms = fakeChatRooms();

    const opened = await openChatRoom({
      db,
      chatRooms: rooms.chatRooms,
      userId,
      matchId: 9999,
    });

    expect(opened).toBeUndefined();
    expect(rooms.binding.getByName).not.toHaveBeenCalled();
  });

  it("ほかの人どうしのマッチなら undefined（部屋は開かない）", async () => {
    const a = await createUserWithProfile(db, "相手A");
    const b = await createUserWithProfile(db, "相手B");
    const matchId = await createMatch(app, a, b);
    const rooms = fakeChatRooms();

    const opened = await openChatRoom({
      db,
      chatRooms: rooms.chatRooms,
      userId,
      matchId,
    });

    expect(opened).toBeUndefined();
    expect(rooms.binding.getByName).not.toHaveBeenCalled();
  });
});
