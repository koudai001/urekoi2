import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { Toaster } from "@/shared/ui/sonner";

// 全ルートの beforeLoad / loader に渡る context の型（値は main.tsx の createRouter で渡す）
type RouterContext = {
  queryClient: QueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  // SP専用レイアウト。全ページ共通でスマホ幅に固定する
  component: () => (
    <div className="relative mx-auto min-h-svh w-full max-w-md">
      {/* URLに対応する子ページが入る */}
      <Outlet />
      {/* 成功などの通知を出す場所。アプリ全体で1つ */}
      <Toaster position="top-center" duration={2000} />
    </div>
  ),
});
