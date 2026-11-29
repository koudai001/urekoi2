import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner-native";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// 写真を1枚削除し、終わったら自分のプロフィール（写真の一覧）を読み直す
export function useDeleteProfileImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await apiClient.api.myprofile.images[":id"].$delete({
        param: { id: String(id) },
      });
      if (!res.ok) return throwApiError(res);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.myprofile });
      toast.success("写真を削除しました");
    },
  });
}
