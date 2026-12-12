import { Link } from "@tanstack/react-router";
import { formatListTime } from "@urekoi/core/lib/format-time";
import { cn } from "cn";
import type { InferResponseType } from "hono/client";
import { getDummyImage } from "@/entities/profile";
import type { apiClient } from "@/shared/api/api-client";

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

// メッセージの一覧の1人分。左に丸い写真、真ん中に名前と状態、右に時刻と未読の数。押すとトークへ
export function MatchRow({ match }: { match: Match }) {
  const { partner, unreadCount } = match;
  const hasUnread = unreadCount > 0;

  return (
    <Link
      to="/messages/$matchId"
      params={{ matchId: match.id }}
      className={cn(
        "flex cursor-pointer items-center gap-4 border-b border-border/50 px-4 py-3",
        // 未読がある行は、左に赤い線を引く
        hasUnread && "border-l-4 border-l-error",
      )}
    >
      <img
        src={partner.imageUrl ?? getDummyImage(partner.profileId)}
        alt={`${partner.nickname}さんの写真`}
        className="size-14 shrink-0 rounded-full object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{partner.nickname}</p>
        <p className="truncate text-sm text-muted-foreground">
          {statusText(match)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {hasUnread && (
          <span className="flex size-6 items-center justify-center rounded-full bg-error text-xs font-bold text-white">
            {unreadCount}
          </span>
        )}
        <span className="text-sm text-muted-foreground">
          {formatListTime(new Date(match.lastActivityAt))}
        </span>
      </div>
    </Link>
  );
}
