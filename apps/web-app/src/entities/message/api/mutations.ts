import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

// メッセージを送る。clientId は送るたびに作る（再送で二重にしないための id）。送ったら、トークと一覧を読み直す
export function useSendMessage(matchId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      const res = await apiClient.api.matches[":matchId"].messages.$post({
        param: { matchId: String(matchId) },
        json: { body, clientId: crypto.randomUUID() },
      });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.messages(matchId),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches });
    },
  });
}

// トークを既読にする。一覧の未読（赤い丸）が消えるよう、一覧を読み直す
export function useMarkRead(matchId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.api.matches[":matchId"].messages.read.$post({
        param: { matchId: String(matchId) },
      });
      if (!res.ok) return throwApiError(res);
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches });
    },
  });
}
