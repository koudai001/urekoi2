import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";
import { receivedLikesQueryOptions } from "./queries";

// いいねを送り、先にキャッシュを書き換えて画面をすぐ変え、サーバーの値での読み直しは裏で進める。マッチしたかは mutate の結果で受け取る
export function useSendLike(profileId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (toUserId: string) => {
      const res = await apiClient.api.likes.$post({ json: { toUserId } });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    onSuccess: (_result, toUserId) => {
      // 先にキャッシュを書き換える
      queryClient.setQueryData<{ liked: boolean }>(
        queryKeys.profile(profileId),
        (old) => old && { ...old, liked: true },
      );
      queryClient.setQueryData(
        receivedLikesQueryOptions().queryKey,
        (old) =>
          old && {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              profiles: page.profiles.filter(
                (p: { userId: string }) => p.userId !== toUserId,
              ),
            })),
          },
      );
      // 待たずに裏で読み直す
      void queryClient.invalidateQueries({
        queryKey: queryKeys.profile(profileId),
      });
      // 一覧に戻ったとき、いいねした人が消えているようにする
      void queryClient.invalidateQueries({ queryKey: queryKeys.search });
      void queryClient.invalidateQueries({ queryKey: queryKeys.receivedLikes });
      // マッチしたら、メッセージの一覧に出るようにする
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches });
    },
  });
}
