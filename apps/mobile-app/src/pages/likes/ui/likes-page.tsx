import * as commonLabel from "@urekoi/core/labels/common";
import { FlatList } from "react-native";
import { useReceivedLikes } from "@/entities/like";
import { AppText } from "@/shared/ui/app-text";
import { ReceivedLikeRow } from "./received-like-row";

// お相手から。もらったいいねを新しい順に並べ、下までスクロールしたら続きを読み込む
export function LikesPage() {
  const {
    profiles,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    isPending,
    error,
  } = useReceivedLikes();

  // 一番下に近づいたら、続きを読み込む
  const handleEndReached = () => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  };

  if (isPending) {
    return (
      <AppText className="py-16 text-center text-sm text-muted-foreground">
        {commonLabel.loading}
      </AppText>
    );
  }

  return (
    <FlatList
      data={profiles}
      keyExtractor={(profile) => String(profile.id)}
      renderItem={({ item }) => <ReceivedLikeRow profile={item} />}
      ListEmptyComponent={
        <AppText className="py-16 text-center text-sm text-muted-foreground">
          {error?.message ?? "まだいいねは届いていません"}
        </AppText>
      }
      ListFooterComponent={
        isFetchingNextPage ? (
          <AppText className="py-6 text-center text-sm text-muted-foreground">
            {commonLabel.loading}
          </AppText>
        ) : undefined
      }
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      contentInsetAdjustmentBehavior="automatic"
    />
  );
}
