import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Toaster } from "sonner-native";

export const queryClient = new QueryClient({
  defaultOptions: {
    // 1分間キャッシュする&1回だけリトライする
    queries: { staleTime: 1000 * 60, retry: 1 },
  },
});

// アプリ全体のプロバイダをまとめる
export function Providers({ children }: { children: ReactNode }) {
  return (
    // トーストをスワイプで閉じるため、アプリ全体を囲む
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        {children}
        {/* 成功などの通知を出す場所。web と同じく上の真ん中に2秒 */}
        <Toaster position="top-center" duration={2000} />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
