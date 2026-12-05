import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ProfileFormValues } from "@urekoi/core/domain/profile";
import * as authLabel from "@urekoi/core/labels/auth";
import * as commonLabel from "@urekoi/core/labels/common";
import { apiClient } from "../../../shared/api/api-client";
import { throwApiError } from "../../../shared/api/api-error";
import { queryKeys } from "../../../shared/api/query-keys";
import { resizeImage } from "../../../shared/lib/resize-image";

// フォームの値を API の形に変えて、プロフィールを作成する
export function useCreateProfile() {
  return useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const { gender, prefectureCode } = values;
      if (!gender || !prefectureCode) {
        throw new Error("gender and prefectureCode are required");
      }

      const res = await apiClient.api.myprofile.$post({
        json: {
          nickname: values.nickname,
          gender,
          birthdate: `${values.birthYear}-${values.birthMonth.padStart(2, "0")}-${values.birthDay.padStart(2, "0")}`,
          prefectureCode,
        },
      });
      if (!res.ok) {
        switch (res.status) {
          case 400:
            throw new Error(authLabel.signup.profile.confirm.invalid);
          case 500:
            throw new Error(commonLabel.serverError);
          default: {
            // 想定していないステータスが増えたら、型エラーで気づけるようにする
            const _exhaustiveCheck: never = res;
            throw new Error(`Unexpected status code: ${_exhaustiveCheck}`);
          }
        }
      }
    },
  });
}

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
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.myprofile }),
  });
}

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
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.myprofile }),
  });
}

// 画像をダウンロードして、ブラウザのキャッシュに入れておく。失敗しても止めない
function preloadImage(url: string) {
  const img = new Image();
  img.src = url;
  return img.decode().catch(() => {});
}
