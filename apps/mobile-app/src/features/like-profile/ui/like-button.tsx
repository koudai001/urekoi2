import { router } from "expo-router";
import { Heart } from "lucide-react-native";
import { toast } from "sonner-native";
import { useSendLike } from "@/entities/like";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

// お相手の詳細の下に置く、いいねボタン。いいね済みなら押せない。マッチしたらマッチの画面を開く
export function LikeButton({
  profileId,
  toUserId,
  liked,
  partnerName,
  partnerImageUrl,
}: {
  profileId: number;
  toUserId: string;
  liked: boolean;
  partnerName: string;
  partnerImageUrl?: string;
}) {
  const send = useSendLike(profileId);

  return (
    <Button
      size="lg"
      className="h-14 w-48 rounded-full"
      disabled={liked || send.isPending}
      onPress={() =>
        send.mutate(toUserId, {
          // マッチしたら、マッチの画面を開く
          onSuccess: (result) => {
            if (result.matched) {
              router.push({
                pathname: "/match",
                params: {
                  partnerId: profileId,
                  partnerName,
                  ...(partnerImageUrl && { partnerImageUrl }),
                },
              });
            }
          },
          onError: (error) => toast.error(error.message),
        })
      }
    >
      <Icon
        as={Heart}
        className="size-5 text-primary-foreground"
        fill="white"
      />
      <Text className="text-lg">
        {send.isPending ? "送信中" : liked ? "いいね済み" : "いいね"}
      </Text>
    </Button>
  );
}
