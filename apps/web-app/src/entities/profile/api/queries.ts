import {
  type InfiniteData,
  type QueryClient,
  queryOptions,
  useInfiniteQuery,
} from "@tanstack/react-query";
import * as commonLabel from "@urekoi/core/labels/common";
import * as searchLabel from "@urekoi/core/labels/search";
import type { InferResponseType } from "hono/client";
import { apiClient } from "../../../shared/api/api-client";
import { throwApiError } from "../../../shared/api/api-error";
import { queryKeys } from "../../../shared/api/query-keys";

type SearchPage = InferResponseType<typeof apiClient.api.search.$get, 200>;

// 自分のプロフィール。未作成（404）なら null
export function myProfileQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.myprofile,
    queryFn: async () => {
      const res = await apiClient.api.myprofile.$get();
      if (!res.ok) {
        switch (res.status) {
          case 404:
            return null;
          case 500:
            throw new Error(commonLabel.serverError);
          default: {
            // 想定していないステータスが増えたら、型エラーで気づけるようにする
            const _exhaustiveCheck: never = res;
            throw new Error(`Unexpected status code: ${_exhaustiveCheck}`);
          }
        }
      }
      return res.json();
    },
  });
}

// お相手のプロフィール1件。検索一覧のキャッシュにいれば、それを先に使う
export function profileQueryOptions(queryClient: QueryClient, id: number) {
  return queryOptions({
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

// お相手の一覧を新しい順に取得し、続きはカーソルで読み込む
export function useSearchProfiles() {
  const query = useInfiniteQuery({
    queryKey: queryKeys.search,
    queryFn: async ({ pageParam }) => {
      const res = await apiClient.api.search.$get({
        query: pageParam ? { cursor: pageParam } : {},
      });
      if (!res.ok) {
        switch (res.status) {
          case 400:
            throw new Error(searchLabel.invalidCursor);
          case 500:
            throw new Error(commonLabel.serverError);
          default: {
            // 想定していないステータスが増えたら、型エラーで気づけるようにする
            const _exhaustiveCheck: never = res;
            throw new Error(`Unexpected status code: ${_exhaustiveCheck}`);
          }
        }
      }
      return res.json();
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  // ページごとの配列を1つにつなげる
  const profiles = query.data?.pages.flatMap((page) => page.profiles) ?? [];

  return { ...query, profiles };
}
