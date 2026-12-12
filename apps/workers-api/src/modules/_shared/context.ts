import type { Db } from "../../db";
import type { Auth } from "./auth";

/** Hono 変数。Bindings は wrangler types が作る Env。 */
export type AppEnv = {
  Bindings: Env;
  Variables: { db: Db; auth: Auth };
};

/** requireAuth を通ったあとの Hono 変数。 */
export type AuthedEnv = {
  Bindings: Env;
  Variables: AppEnv["Variables"] & { userId: string };
};
