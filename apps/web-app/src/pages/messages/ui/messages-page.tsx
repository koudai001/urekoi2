import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import * as commonLabel from "@urekoi/core/labels/common";
import { useEffect, useRef } from "react";
import { matchesQueryOptions } from "@/entities/match";
import { MatchRow } from "./match-row";

// マッチした人を、動きがあった新しい順に並べ、下までスクロールしたら続きを読み込む
export function MessagesPage() {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseInfiniteQuery(matchesQueryOptions());
  const matches = data.pages.flatMap((page) => page.matches);
  const bottomRef = useRef<HTMLDivElement>(null);

  // 一番下の目印が見えたら、続きを読み込む
  useEffect(() => {
    const target = bottomRef.current;
    if (!target || !hasNextPage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !isFetchingNextPage) fetchNextPage();
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <main>
      {matches.length > 0 ? (
        matches.map((match) => <MatchRow key={match.id} match={match} />)
      ) : (
        <p className="py-16 text-center text-sm text-muted-foreground">
          まだマッチした人はいません
        </p>
      )}

      {hasNextPage && (
        <div
          ref={bottomRef}
          className="py-6 text-center text-sm text-muted-foreground"
        >
          {isFetchingNextPage ? commonLabel.loading : ""}
        </div>
      )}
    </main>
  );
}
