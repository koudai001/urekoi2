import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";
import { resizeImage } from "@/shared/lib/resize-image";

// 写真を1枚アップロードし、終わったら自分のプロフィール（写真の一覧）を読み直す
export function useUploadProfileImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      // 送る前に端末で縮小する（通信量を減らす）
      const resized = await resizeImage(file);
      const res = await apiClient.api.myprofile.images.$post({
        form: { file: resized },
      });
      if (!res.ok) return throwApiError(res);
      const image = await res.json();
      // 本物の写真を先に読み込み、プレビューから置き換わるときに白くならないようにする
      await preloadImage(image.url);
      return image;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.myprofile });
      toast.success("写真を追加しました");
    },
  });
}

// 画像をダウンロードして、ブラウザのキャッシュに入れておく。失敗しても止めない
function preloadImage(url: string) {
  const img = new Image();
  img.src = url;
  return img.decode().catch(() => {});
}
