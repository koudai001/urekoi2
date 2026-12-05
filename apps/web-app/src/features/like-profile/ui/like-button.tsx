import { useSuspenseQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useSendLike } from "@/entities/like";
import { getDummyImage, myProfileQueryOptions } from "@/entities/profile";
import { Button } from "@/shared/ui/button";
import { MatchScreen } from "./match-screen";

// お相手の詳細の下に置く、いいねボタン。いいね済みなら押せない。マッチしたらマッチの画面を出す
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
  partnerImageUrl: string;
}) {
  const send = useSendLike(profileId);
  const { data: me } = useSuspenseQuery(myProfileQueryOptions());
  // マッチの画面を出しているか
  const [showMatch, setShowMatch] = useState(false);

  return (
    <>
      <Button
        size="lg"
        className="h-14 w-48 rounded-full text-lg"
        disabled={liked || send.isPending}
        onClick={() =>
          send.mutate(toUserId, {
            // マッチしたら、マッチの画面を出す
            onSuccess: (result) => {
              if (result.matched) setShowMatch(true);
            },
            onError: (error) => toast.error(error.message),
          })
        }
      >
        <Heart className="size-5 fill-current" />{" "}
        {send.isPending ? "送信中" : liked ? "いいね済み" : "いいね"}
      </Button>
      {showMatch && me && (
        <MatchScreen
          myImageUrl={me.images[0]?.url ?? getDummyImage(me.id)}
          partnerImageUrl={partnerImageUrl}
          partnerName={partnerName}
          onClose={() => setShowMatch(false)}
        />
      )}
    </>
  );
}
