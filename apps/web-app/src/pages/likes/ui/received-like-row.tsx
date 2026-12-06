import { getPrefectureName } from "@urekoi/core";
import { calculateAge } from "@urekoi/core/domain/profile";
import type { InferResponseType } from "hono/client";
import { getDummyImage } from "@/entities/profile";
import { ThanksButton } from "@/features/like-profile";
import type { apiClient } from "@/shared/api/api-client";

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
    <div className="flex items-center gap-4 border-b border-border px-4 py-3">
      <img
        src={imageUrl}
        alt={`${profile.nickname}さんの写真`}
        className="size-20 rounded-full object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg leading-tight font-bold">
          {profile.nickname}
        </p>
        <p className="truncate text-sm leading-tight text-muted-foreground">
          {profile.occupation ? `${profile.occupation} ` : ""}
          {age}歳/{prefectureName}
        </p>
        <ThanksButton
          profileId={profile.id}
          toUserId={profile.userId}
          partnerName={profile.nickname}
          partnerImageUrl={imageUrl}
        />
      </div>
    </div>
  );
}
