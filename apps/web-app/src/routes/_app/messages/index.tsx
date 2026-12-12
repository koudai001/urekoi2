import { createFileRoute } from "@tanstack/react-router";
import { matchesQueryOptions } from "@/entities/match";
import { MessagesPage } from "../../../pages/messages";

// メッセージ（マッチした人の一覧）。開く前に1ページ目を読んでおく
export const Route = createFileRoute("/_app/messages/")({
  loader: ({ context }) =>
    context.queryClient.infiniteQuery(matchesQueryOptions()),
  component: MessagesPage,
});
