import { useMutation, useQueryClient } from "@tanstack/react-query";
import { File as ExpoFile } from "expo-file-system";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { ImagePickerAsset } from "expo-image-picker";
import { toast } from "sonner-native";
import { apiClient } from "@/shared/api/api-client";
import { throwApiError } from "@/shared/api/api-error";
import { queryKeys } from "@/shared/api/query-keys";

const MAX_SIZE = 1080;

// 選んだ写真を縮小してアップロードし、終わったら自分のプロフィール（写真の一覧）を読み直す
export function useUploadProfileImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (asset: ImagePickerAsset) => {
      const uri = await resizeImage(asset);
      // expo/fetch は uri の形を送れないので、端末のファイルを Blob として渡す。型だけ File に合わせる
      const file = new ExpoFile(uri) as unknown as File;
      const res = await apiClient.api.myprofile.images.$post({
        form: { file },
      });
      if (!res.ok) return throwApiError(res);
      const image = await res.json();
      // 本物の写真を先に読み込み、一覧が変わったときにすぐ出るようにする
      await Image.prefetch(image.url).catch(() => {});
      return image;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.myprofile });
      toast.success("写真を追加しました");
    },
  });
}

// 長辺を MAX_SIZE px に縮めて JPEG にし、新しい uri を返す
async function resizeImage(asset: ImagePickerAsset) {
  const context = ImageManipulator.manipulate(asset.uri);
  // 端末によっては幅・高さが取れないことがあるので、そのときは縮小しない
  const width = asset.width ?? 0;
  const height = asset.height ?? 0;
  // 長いほうの辺だけ指定すると、もう片方は比率を保って縮む
  if (Math.max(width, height) > MAX_SIZE) {
    context.resize(
      width >= height ? { width: MAX_SIZE } : { height: MAX_SIZE },
    );
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.85,
  });
  return result.uri;
}
