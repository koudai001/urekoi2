import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import * as commonLabel from "@urekoi/core/labels/common";
import { cn } from "cn";
import { ArrowLeft, SendHorizontal } from "lucide-react";
import { type SubmitEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  messagesQueryOptions,
  useMarkRead,
  useSendMessage,
} from "@/entities/message";
import { Button } from "@/shared/ui/button";

// トーク。メッセージを下から積み、上にスクロールしたら古いものを読み込む。開いたときと、相手から届いたときに既読にする
export function ChatRoomPage({ matchId }: { matchId: number }) {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseInfiniteQuery(messagesQueryOptions(matchId));
  const messages = data.pages.flatMap((page) => page.messages);
  const send = useSendMessage(matchId);
  const { mutate: markRead } = useMarkRead(matchId);
  const [body, setBody] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  // 一番新しい、相手からのメッセージ（新しい順なので、最初に見つかるもの）
  const latestPartnerMessageId = messages.find((m) => m.from === "partner")?.id;

  // 開いたとき、と、開いている間に相手のメッセージが届いたときに、既読にする
  useEffect(() => {
    markRead();
  }, [markRead, latestPartnerMessageId]);

  // 一番上の目印が見えたら、古いメッセージを読み込む
  useEffect(() => {
    const target = topRef.current;
    if (!target || !hasNextPage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !isFetchingNextPage) fetchNextPage();
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = body.trim();
    if (text === "") return;
    send.mutate(text, {
      onSuccess: () => setBody(""),
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <main className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/messages" aria-label="戻る">
            <ArrowLeft className="size-6" />
          </Link>
        </Button>
        <h1 className="font-bold">トーク</h1>
      </header>

      {/* 新しい順のメッセージを、下から積む */}
      <div className="flex min-h-0 flex-1 flex-col-reverse gap-2 overflow-y-auto px-4 py-4">
        {messages.map((message) => (
          <p
            key={message.id}
            className={cn(
              "max-w-[75%] rounded-2xl px-4 py-2 whitespace-pre-wrap",
              message.from === "me"
                ? "self-end bg-primary text-primary-foreground"
                : "self-start bg-muted",
            )}
          >
            {message.body}
          </p>
        ))}
        {hasNextPage && (
          <div
            ref={topRef}
            className="py-2 text-center text-sm text-muted-foreground"
          >
            {isFetchingNextPage ? commonLabel.loading : ""}
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t px-4 py-3"
      >
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="メッセージを入力"
          aria-label="メッセージ"
          className="min-w-0 flex-1 rounded-full border border-border px-4 py-2 outline-none focus:border-primary"
        />
        <Button
          type="submit"
          size="icon"
          className="rounded-full"
          disabled={send.isPending || body.trim() === ""}
          aria-label="送る"
        >
          <SendHorizontal />
        </Button>
      </form>
    </main>
  );
}
