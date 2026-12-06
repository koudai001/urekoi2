import { infiniteQueryOptions } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// トークのメッセージ。新しい順で、続き（古い方）はカーソルで読み込む（loader とページで同じものを使う）
export function messagesQueryOptions(matchId: number) {
  return infiniteQueryOptions({
    queryKey: queryKeys.messages(matchId),
    queryFn: async ({ pageParam }) => {
      const res = await apiClient.api.matches[":matchId"].messages.$get({
        param: { matchId: String(matchId) },
        query: pageParam ? { cursor: pageParam } : {},
      });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
