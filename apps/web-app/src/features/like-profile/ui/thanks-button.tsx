import { useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSendLike } from "@/entities/like";
import { useMatch } from "@/entities/match";
import { getDummyImage, myProfileQueryOptions } from "@/entities/profile";
import { Button } from "@/shared/ui/button";

// もらったいいねの一覧で使う「ありがとう」ボタン。押すと、いいねを返し、マッチの画面を出す
export function ThanksButton({
  profileId,
  toUserId,
  partnerName,
  partnerImageUrl,
}: {
  profileId: number;
  toUserId: string;
  partnerName: string;
  partnerImageUrl: string;
}) {
  const send = useSendLike(profileId);
  const { data: me } = useSuspenseQuery(myProfileQueryOptions());
  const { showMatch } = useMatch();

  // 押した行は一覧から消えるので、mutate の onSuccess ではなく結果を待って出す
  const handleClick = async () => {
    try {
      const result = await send.mutateAsync(toUserId);
      if (!result.matched || !me) return;
      showMatch({
        myImageUrl: me.images[0]?.url ?? getDummyImage(me.id),
        partnerName,
        partnerImageUrl,
      });
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <Button
      className="mt-1.5 h-9 w-full rounded-lg font-bold"
      disabled={send.isPending}
      onClick={handleClick}
    >
      {send.isPending ? "送信中" : "ありがとう"}
    </Button>
  );
}
