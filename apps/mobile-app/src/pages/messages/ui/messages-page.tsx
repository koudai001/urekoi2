import * as commonLabel from "@urekoi/core/labels/common";
import { FlatList } from "react-native";
import { useMatches } from "@/entities/match";
import { AppText } from "@/shared/ui/app-text";
import { MatchRow } from "./match-row";

// メッセージ。マッチした人を、動きがあった新しい順に並べ、下までスクロールしたら続きを読み込む
export function MessagesPage() {
  const {
    matches,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    isPending,
    error,
  } = useMatches();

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
      data={matches}
      keyExtractor={(match) => String(match.id)}
      renderItem={({ item }) => <MatchRow match={item} />}
      ListEmptyComponent={
        <AppText className="py-16 text-center text-sm text-muted-foreground">
          {error?.message ?? "まだマッチした人はいません"}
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
