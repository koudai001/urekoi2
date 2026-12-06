import type { Db } from "../../db";
import type { WorkerEnv } from "../../worker-env";

// 自分がこのマッチの当事者なら、部屋の DO を開いて2人を登録し、部屋と相手を返す。当事者でなければ undefined
export async function openChatRoom(input: {
  db: Db;
  chatRooms: WorkerEnv["CHAT_ROOM"];
  userId: string;
  matchId: number;
}) {
  const mine = await input.db.query.userMatch.findFirst({
    where: { userId: input.userId, matchId: input.matchId },
  });
  if (mine === undefined) return undefined;

  const room = input.chatRooms.getByName(String(input.matchId));
  await room.ensureReadStates([input.userId, mine.partnerUserId]);
  return { room, partnerUserId: mine.partnerUserId };
}
