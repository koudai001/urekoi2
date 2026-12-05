import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { myProfileQueryOptions } from "../entities/profile";
import { authClient } from "../shared/api/auth-client";

// _app.beforeLoad 用の認証ガード
// 未ログインなら /、プロフィール未作成なら /signup/profile へ
export async function requireProfiledSession(queryClient: QueryClient) {
  const { data } = await authClient.getSession();
  if (data === null) {
    throw redirect({ to: "/" });
  }

  // 時間では取り直さない。作成・写真の変更で invalidate したときだけ取り直す
  const profile = await queryClient.query({
    ...myProfileQueryOptions(),
    staleTime: Infinity,
  });
  if (profile === null) {
    throw redirect({ to: "/signup/profile" });
  }
}
