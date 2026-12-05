import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import * as commonLabel from "@urekoi/core/labels/common";
import { useEffect, useRef } from "react";
import { receivedLikesQueryOptions } from "@/entities/like";
import { ReceivedLikeRow } from "./received-like-row";

// もらったいいねを新しい順に並べ、下までスクロールしたら続きを読み込む
export function LikesPage() {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseInfiniteQuery(receivedLikesQueryOptions());
  const profiles = data.pages.flatMap((page) => page.profiles);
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
      {profiles.length > 0 ? (
        profiles.map((profile) => (
          <ReceivedLikeRow key={profile.id} profile={profile} />
        ))
      ) : (
        <p className="py-16 text-center text-sm text-muted-foreground">
          まだいいねは届いていません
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
