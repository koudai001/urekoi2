import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// もらったいいね。新しい順で、続きはカーソルで読み込む（一覧と、いいね後のキャッシュ書き換えで同じものを使う）
export function receivedLikesQueryOptions() {
  return infiniteQueryOptions({
    queryKey: queryKeys.receivedLikes,
    queryFn: async ({ pageParam }) => {
      const res = await apiClient.api.likes.received.$get({
        query: pageParam ? { cursor: pageParam } : {},
      });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

// もらったいいねを読み、ページごとの配列を1つにつなげて返す
export function useReceivedLikes() {
  const query = useInfiniteQuery(receivedLikesQueryOptions());
  const profiles = query.data?.pages.flatMap((page) => page.profiles) ?? [];
  return { ...query, profiles };
}
