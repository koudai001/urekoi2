import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { myProfileQueryOptions } from "@/entities/profile";
import { authClient } from "@/shared/api/auth-client";

type AccountStatus = "loading" | "guest" | "noProfile" | "ready";

// ログイン状態とプロフィールの有無から、アカウントの段階を返す
export function useAccountStatus(): AccountStatus {
  const session = authClient.useSession();
  const isLoggedIn = session.data != null;
  const myProfile = useQuery({
    ...myProfileQueryOptions(),
    enabled: isLoggedIn,
  });

  // 一度でもログイン状態がわかったか。わかったあとは、ログアウト後などの読み直しで待ち画面に戻さない
  const [hasCheckedSession, setHasCheckedSession] = useState(false);
  if (!hasCheckedSession && !session.isPending) setHasCheckedSession(true);

  if (!hasCheckedSession) return "loading";
  if (!isLoggedIn) return "guest";
  if (myProfile.isPending) return "loading";
  return myProfile.data ? "ready" : "noProfile";
}
