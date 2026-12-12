import { createFileRoute, notFound } from "@tanstack/react-router";
import { messagesQueryOptions } from "@/entities/message";
import { ChatRoomPage } from "../../../pages/chat-room";

// トーク（/messages/12）。開く前にメッセージの1ページ目を読んでおく
export const Route = createFileRoute("/_app/messages/$matchId")({
  staticData: { hideBottomBar: true },
  // URL の matchId を数値にする。正の整数でなければ 404
  params: {
    parse: ({ matchId }) => {
      const num = Number(matchId);
      if (!Number.isSafeInteger(num) || num <= 0) throw notFound();
      return { matchId: num };
    },
    stringify: ({ matchId }) => ({ matchId: String(matchId) }),
  },
  loader: ({ context, params }) =>
    context.queryClient.infiniteQuery(messagesQueryOptions(params.matchId)),
  component: RouteComponent,
});

function RouteComponent() {
  const { matchId } = Route.useParams();
  return <ChatRoomPage matchId={matchId} />;
}
