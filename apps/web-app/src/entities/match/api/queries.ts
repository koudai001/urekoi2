import { infiniteQueryOptions } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// マッチの一覧。動きがあった新しい順で、続きはカーソルで読み込む（loader とページで同じものを使う）
export function matchesQueryOptions() {
  return infiniteQueryOptions({
    queryKey: queryKeys.matches,
    queryFn: async ({ pageParam }) => {
      const res = await apiClient.api.matches.$get({
        query: pageParam ? { cursor: pageParam } : {},
      });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
