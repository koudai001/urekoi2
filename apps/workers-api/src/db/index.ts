import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { relations } from "./relations";

export type Db = ReturnType<typeof createDb>;

/** libsql / Turso クライアントを Drizzle に載せる。relations を渡し、db.query の with を使えるようにする。 */
export function createDb(url: string, authToken?: string) {
  const client = createClient({ url, authToken });
  return drizzle({ client, relations });
}
