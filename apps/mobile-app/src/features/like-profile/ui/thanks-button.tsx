import { router } from "expo-router";
import { toast } from "sonner-native";
import { useSendLike } from "@/entities/like";
import { Button } from "@/shared/ui/button";
import { Text } from "@/shared/ui/text";

// もらったいいねの一覧で使う「ありがとう」ボタン。押すと、いいねを返し、マッチの画面を開く
export function ThanksButton({
  profileId,
  toUserId,
  partnerName,
  partnerImageUrl,
}: {
  profileId: number;
  toUserId: string;
  partnerName: string;
  partnerImageUrl?: string;
}) {
  const send = useSendLike(profileId);

  // 押した行は一覧から消えるので、mutate の onSuccess ではなく結果を待って開く
  const handlePress = async () => {
    try {
      const result = await send.mutateAsync(toUserId);
      if (!result.matched) return;
      router.push({
        pathname: "/match",
        params: {
          partnerId: profileId,
          partnerName,
          ...(partnerImageUrl && { partnerImageUrl }),
        },
      });
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <Button
      className="mt-1.5 h-9 w-full rounded-lg"
      disabled={send.isPending}
      onPress={handlePress}
    >
      <Text className="font-bold">
        {send.isPending ? "送信中" : "ありがとう"}
      </Text>
    </Button>
  );
}
