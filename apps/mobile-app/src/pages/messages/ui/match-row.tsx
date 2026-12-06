import { formatListTime } from "@urekoi/core/lib/format-time";
import type { InferResponseType } from "hono/client";
import { View } from "react-native";
import { getDummyImage } from "@/entities/profile";
import type { apiClient } from "@/shared/api/api-client";
import { cn } from "@/shared/lib/utils";
import { AppImage } from "@/shared/ui/app-image";
import { AppText } from "@/shared/ui/app-text";

type Match = InferResponseType<
  typeof apiClient.api.matches.$get,
  200
>["matches"][number];

// 名前の下に出す文言。本文は出さず、状態だけを伝える
function statusText(match: Match) {
  if (match.lastMessageFrom === null) return "お相手とマッチしました";
  if (match.lastMessageFrom === "me" && match.unreadCount === 0) {
    return "メッセージを送りました";
  }
  return "メッセージが届いてます";
}

// メッセージの一覧の1人分。左に丸い写真、真ん中に名前と状態、右に時刻と未読の数
export function MatchRow({ match }: { match: Match }) {
  const { partner, unreadCount } = match;
  const hasUnread = unreadCount > 0;

  return (
    <View
      className={cn(
        "flex-row items-center gap-4 border-b border-border/50 px-4 py-3",
        // 未読がある行は、左に赤い線を引く
        hasUnread && "border-l-4 border-l-error",
      )}
    >
      <AppImage
        source={partner.imageUrl ?? getDummyImage(partner.profileId)}
        accessibilityLabel={`${partner.nickname}さんの写真`}
        className="size-14 rounded-full"
      />
      <View className="flex-1">
        <AppText className="text-base font-bold" numberOfLines={1}>
          {partner.nickname}
        </AppText>
        <AppText className="text-sm text-muted-foreground" numberOfLines={1}>
          {statusText(match)}
        </AppText>
      </View>
      <View className="flex-row items-center gap-2">
        {hasUnread && (
          <View className="size-6 items-center justify-center rounded-full bg-error">
            <AppText className="text-xs font-bold text-white">
              {unreadCount}
            </AppText>
          </View>
        )}
        <AppText className="text-sm text-muted-foreground">
          {formatListTime(new Date(match.lastActivityAt))}
        </AppText>
      </View>
    </View>
  );
}
