import { useQuery } from "@tanstack/react-query";
import { Redirect, Stack } from "expo-router";
import { ScrollView, View } from "react-native";
import { myProfileQueryOptions } from "@/entities/profile";
import {
  ProfileImageSlider,
  pickImage,
  useDeleteProfileImage,
  useUploadProfileImage,
} from "@/features/edit-profile-images";
import { AppText } from "@/shared/ui/app-text";
import { LoadingScreen } from "@/shared/ui/loading-screen";

// プロフィール編集。今は写真の欄だけ（選ぶと、すぐアップロードする）
export function MyprofileEditPage() {
  const { data: profile, error, isPending } = useQuery(myProfileQueryOptions());
  const upload = useUploadProfileImage();
  const remove = useDeleteProfileImage();

  // 撮るか選ぶかを聞き、写真が決まったらアップロードする
  const addImage = async () => {
    const asset = await pickImage();
    if (asset) upload.mutate(asset);
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="px-4 py-6"
    >
      {/* この画面だけヘッダーを出す。左上の戻るボタンは自動で付く */}
      <Stack.Screen
        options={{
          headerShown: true,
          title: "プロフィール編集",
          // 戻るボタンは「<」だけにする（前の画面名は (tabs) になってしまうため）
          headerBackButtonDisplayMode: "minimal",
        }}
      />
      {isPending ? (
        <LoadingScreen />
      ) : error ? (
        <AppText className="py-16 text-center text-sm text-error">
          {error.message}
        </AppText>
      ) : profile === null ? (
        <Redirect href="/signup/profile" />
      ) : (
        <View>
          <AppText className="text-sm font-bold text-muted-foreground">
            プロフィール写真
          </AppText>
          <View className="mt-3">
            <ProfileImageSlider
              images={profile.images}
              onAdd={addImage}
              onDelete={(id) => remove.mutate(id)}
              isUploading={upload.isPending}
              previewUri={upload.isPending ? upload.variables?.uri : undefined}
              deletingId={remove.isPending ? remove.variables : undefined}
            />
            {/* 追加か削除のどちらかで失敗したら、その message を出す */}
            {(upload.error ?? remove.error) && (
              <AppText className="mt-2 text-sm text-error">
                {(upload.error ?? remove.error)?.message}
              </AppText>
            )}
          </View>
        </View>
      )}
    </ScrollView>
  );
}
