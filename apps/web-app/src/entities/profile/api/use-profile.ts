import {
  type InfiniteData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import { apiClient } from "../../../shared/api/api-client";
import { throwApiError } from "../../../shared/api/api-error";
import { queryKeys } from "../../../shared/api/query-keys";

type SearchPage = InferResponseType<typeof apiClient.api.search.$get, 200>;

// お相手のプロフィールを1件取得する。検索一覧のキャッシュにいれば、それを先に使う
export function useProfile(id: number) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: queryKeys.profile(id),
    queryFn: async () => {
      const res = await apiClient.api.profiles[":id"].$get({
        param: { id: String(id) },
      });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    // 検索一覧のキャッシュから、この id の人を探す（一覧はいいね済みの人を出さないので、liked は false）
    initialData: () => {
      const found = queryClient
        .getQueryData<InfiniteData<SearchPage>>(queryKeys.search)
        ?.pages.flatMap((page) => page.profiles)
        .find((profile) => profile.id === id);
      return found && { ...found, liked: false };
    },
    // 一覧を取った時刻を、そのデータの取得時刻として扱う
    initialDataUpdatedAt: () =>
      queryClient.getQueryState(queryKeys.search)?.dataUpdatedAt,
  });
}
