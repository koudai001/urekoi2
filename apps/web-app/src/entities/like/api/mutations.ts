import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// いいねを送り、終わったらお相手の詳細（いいね済みか）と検索一覧を読み直す。マッチしたかは mutate の結果で受け取る
export function useSendLike(profileId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (toUserId: string) => {
      const res = await apiClient.api.likes.$post({ json: { toUserId } });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.profile(profileId),
        }),
        // 一覧に戻ったとき、いいねした人が消えているようにする
        queryClient.invalidateQueries({ queryKey: queryKeys.search }),
      ]);
    },
  });
}
