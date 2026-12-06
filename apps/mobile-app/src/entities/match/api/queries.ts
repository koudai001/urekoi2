import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// マッチの一覧。動きがあった新しい順で、続きはカーソルで読み込む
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

// マッチの一覧を読み、ページごとの配列を1つにつなげて返す
export function useMatches() {
  const query = useInfiniteQuery(matchesQueryOptions());
  const matches = query.data?.pages.flatMap((page) => page.matches) ?? [];
  return { ...query, matches };
}
