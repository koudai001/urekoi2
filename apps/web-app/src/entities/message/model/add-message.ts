import type { InfiniteData } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import type { apiClient } from "@/shared/api/api-client";

type MessagesPage = InferResponseType<
  (typeof apiClient.api.matches)[":matchId"]["messages"]["$get"],
  200
>;
export type Message = MessagesPage["messages"][number];

// トークのキャッシュの先頭のページに、届いたメッセージを1通足す（同じ id がもうあれば、そのまま返す）
export function addMessage(
  data: InfiniteData<MessagesPage>,
  message: Message,
): InfiniteData<MessagesPage> {
  const exists = data.pages.some((page) =>
    page.messages.some((m) => m.id === message.id),
  );
  if (exists) return data;

  const [first, ...rest] = data.pages;
  const newFirst = { ...first, messages: [message, ...first.messages] };
  return { ...data, pages: [newFirst, ...rest] };
}
