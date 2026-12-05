function readErrorProperty(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  try {
    return Reflect.get(value, key);
  } catch {
    return undefined;
  }
}

/**
 * 同時の書き込みで起きる libsql / SQLite のロックの取り合いを見分ける（yasuraku tt と同じ）。
 * 手元のファイルの SQLite は、同じプロセスの中の transaction どうしが待っても解消しないので、
 * `SQLITE_BUSY` で落ちる。呼び出し元はこれを 409 にして、500 を避ける。
 */
export function isSqliteBusyError(error: unknown, depth = 0): boolean {
  if (depth > 3) {
    return false;
  }
  const code = readErrorProperty(error, "code");
  if (code === "SQLITE_BUSY" || code === "SQLITE_BUSY_SNAPSHOT") {
    return true;
  }
  return isSqliteBusyError(readErrorProperty(error, "cause"), depth + 1);
}

/**
 * SQLITE_BUSY で落ちたら、JS を止めずに少し待ってやり直す（最大 retries 回）。
 * transaction は丸ごとやり直すので、run には transaction 全体を渡す。
 */
export async function withBusyRetry<T>(
  run: () => Promise<T>,
  retries = 3,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (!isSqliteBusyError(error) || attempt >= retries) throw error;
      // 50ms, 100ms, 150ms と少しずつ長く待つ
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
}
