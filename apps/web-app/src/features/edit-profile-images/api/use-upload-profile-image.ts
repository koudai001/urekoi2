import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// 写真を1枚アップロードし、終わったら自分のプロフィール（写真の一覧）を読み直す
export function useUploadProfileImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const res = await apiClient.api.myprofile.images.$post({
        form: { file },
      });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.myprofile }),
  });
}
