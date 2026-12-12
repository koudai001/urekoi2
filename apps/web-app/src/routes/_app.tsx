import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router";
import { useRealtime } from "../app/realtime/use-realtime";
import { requireProfiledSession } from "../app/route-auth";
import { MatchProvider } from "../entities/match";
import { BottomBar } from "../widgets/bottom-bar";

// 探す・いいね・メッセージ・マイページ共通のレイアウト。下部にタブナビゲーションを表示する
export const Route = createFileRoute("/_app")({
  beforeLoad: ({ context }) => requireProfiledSession(context.queryClient),
  component: AppLayout,
});

function AppLayout() {
  // ログインしている間、自分の UserSocket につなぎ、新しいメッセージを受け取る
  useRealtime();
  // 今開いているルートのどれかが hideBottomBar なら、ボトムバーを出さない
  const hideBottomBar = useMatches({
    select: (matches) => matches.some((m) => m.staticData.hideBottomBar),
  });

  return (
    <MatchProvider>
      <div className="flex h-svh flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
        {!hideBottomBar && <BottomBar />}
      </div>
    </MatchProvider>
  );
}
