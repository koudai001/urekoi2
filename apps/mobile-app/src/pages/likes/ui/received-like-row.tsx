import { getPrefectureName } from "@urekoi/core";
import { calculateAge } from "@urekoi/core/domain/profile";
import type { InferResponseType } from "hono/client";
import { View } from "react-native";
import { getDummyImage } from "@/entities/profile";
import { ThanksButton } from "@/features/like-profile";
import type { apiClient } from "@/shared/api/api-client";
import { AppImage } from "@/shared/ui/app-image";
import { AppText } from "@/shared/ui/app-text";

type ReceivedProfile = InferResponseType<
  typeof apiClient.api.likes.received.$get,
  200
>["profiles"][number];

// もらったいいねの1人分。左に丸い写真、右に名前と「職業 年齢歳/都道府県」
export function ReceivedLikeRow({ profile }: { profile: ReceivedProfile }) {
  const [year, month, day] = profile.birthdate.split("-").map(Number);
  const age = calculateAge(year, month, day);
  const prefectureName = getPrefectureName(profile.prefectureCode);
  const imageUrl = profile.images[0]?.url ?? getDummyImage(profile.id);

  return (
    <View className="flex-row items-center gap-4 border-b border-border px-4 py-3">
      <AppImage
        source={imageUrl}
        accessibilityLabel={`${profile.nickname}さんの写真`}
        className="size-20 rounded-full"
      />
      <View className="flex-1 justify-center">
        <AppText className="text-lg leading-tight font-bold" numberOfLines={1}>
          {profile.nickname}
        </AppText>
        <AppText
          className="text-sm leading-tight text-muted-foreground"
          numberOfLines={1}
        >
          {profile.occupation ? `${profile.occupation} ` : ""}
          {age}歳/{prefectureName}
        </AppText>
        <ThanksButton
          profileId={profile.id}
          toUserId={profile.userId}
          partnerName={profile.nickname}
          partnerImageUrl={profile.images[0]?.url}
        />
      </View>
    </View>
  );
}
