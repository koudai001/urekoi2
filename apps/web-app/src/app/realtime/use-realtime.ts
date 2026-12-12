import { useQueryClient } from "@tanstack/react-query";
import ReconnectingWebSocket from "partysocket/ws";
import { useEffect } from "react";
import { addMessage, messagesQueryOptions } from "@/entities/message";
import { apiClient } from "@/shared/api/api-client";
import { queryKeys } from "@/shared/api/query-keys";

// 接続を保つための ping の間隔（UserSocket は DO を起こさずに pong を返す）
const PING_INTERVAL_MS = 30_000;

type RealtimeMessage = {
  type: "message";
  matchId: number;
  message: {
    id: number;
    from: "me" | "partner";
    body: string;
    createdAt: string;
  };
};

// API の URL（http）を、WebSocket の URL（ws）に変える。cookie は自動で付く
function realtimeUrl() {
  const url = apiClient.api.ws.$url();
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

// アプリを開いている間、自分の UserSocket に WebSocket でつなぎ、届いたものをキャッシュに入れる（切れたら partysocket がつなぎ直す）
export function useRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const ws = new ReconnectingWebSocket(realtimeUrl, [], {
      maxReconnectionDelay: 30_000,
    });
    let connectedBefore = false;
    let pingTimer: ReturnType<typeof setInterval> | undefined;

    ws.addEventListener("open", () => {
      // つなぎ直せたら、切れていた間のものを取り直す
      if (connectedBefore) {
        void queryClient.invalidateQueries({ queryKey: ["messages"] });
        void queryClient.invalidateQueries({ queryKey: queryKeys.matches });
      }
      connectedBefore = true;
      pingTimer = setInterval(() => ws.send("ping"), PING_INTERVAL_MS);
    });

    ws.addEventListener("close", () => clearInterval(pingTimer));

    // 届いたメッセージを、そのトークのキャッシュに足し、一覧を読み直す
    ws.addEventListener("message", (event) => {
      if (event.data === "pong") return;
      const data = JSON.parse(event.data as string) as RealtimeMessage;
      if (data.type !== "message") return;
      queryClient.setQueryData(
        messagesQueryOptions(data.matchId).queryKey,
        (old) => old && addMessage(old, data.message),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches });
    });

    // ログアウトなどで画面から外れたら、つなぎ直さずに切る
    return () => {
      clearInterval(pingTimer);
      ws.close();
    };
  }, [queryClient]);
}
