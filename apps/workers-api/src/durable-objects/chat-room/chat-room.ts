import { DurableObject } from "cloudflare:workers";
import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { migrate } from "drizzle-orm/durable-sqlite/migrator";
import {
  afterCursor,
  type Cursor,
  paginate,
} from "../../modules/_shared/paginate";
import type { WorkerEnv } from "../../worker-env";
import migrations from "./drizzle/migrations";
import { message, readState } from "./schema";

// トークルーム。1つのマッチにつき1つ。メッセージと既読は、この DO の SQLite に置く
export class ChatRoom extends DurableObject<WorkerEnv> {
  private readonly db;

  constructor(ctx: DurableObjectState, env: WorkerEnv) {
    super(ctx, env);
    this.db = drizzle(ctx.storage);
    // 起きるたびに動く。初期化が終わるまで、ほかの処理を待たせる
    ctx.blockConcurrencyWhile(async () => {
      await this.migrate();
    });
  }

  // 部屋の2人の read_state を用意する（もうあれば何もしない）。部屋を使う API が、当事者か確かめてから毎回先に呼ぶ
  async ensureReadStates(userIds: [string, string]) {
    await this.db
      .insert(readState)
      .values(userIds.map((userId) => ({ userId })))
      .onConflictDoNothing();
  }

  // メッセージを保存する。同じ人の同じ clientId の送り直しなら、前に保存したものを返す（created: false）
  async sendMessage(input: {
    senderUserId: string;
    body: string;
    clientId: string;
  }) {
    const [created] = await this.db
      .insert(message)
      .values(input)
      .onConflictDoNothing()
      .returning();
    if (created !== undefined) return { message: created, created: true };

    const [existing] = await this.db
      .select()
      .from(message)
      .where(
        and(
          eq(message.senderUserId, input.senderUserId),
          eq(message.clientId, input.clientId),
        ),
      );
    return { message: existing, created: false };
  }

  // これまでのメッセージを、新しい順に limit 件読む。cursor があれば、その続き（古い方）から。続きがなければ nextCursor は null
  async listMessages(input: { limit: number; cursor?: Cursor }) {
    // 次ページの有無を判定するため 1 件多く取る
    const rows = await this.db
      .select()
      .from(message)
      .where(afterCursor(input.cursor, message.createdAt, message.id))
      .orderBy(desc(message.createdAt), desc(message.id))
      .limit(input.limit + 1);

    const { items, nextCursor } = paginate(
      rows,
      input.limit,
      (row) => row.createdAt,
    );
    return { messages: items, nextCursor };
  }

  // その人の既読の位置を、トークルームの一番新しいメッセージまで進め、進めた位置を返す
  async markRead(userId: string) {
    const [latest] = await this.db
      .select({ id: message.id })
      .from(message)
      .orderBy(desc(message.id))
      .limit(1);
    const lastReadMessageId = latest?.id ?? 0;
    await this.db
      .update(readState)
      .set({ lastReadMessageId })
      .where(eq(readState.userId, userId));
    return { lastReadMessageId };
  }

  // テーブルを用意する（もう当たっていれば、確かめるだけ）
  private async migrate() {
    await migrate(this.db, migrations);
  }
}
