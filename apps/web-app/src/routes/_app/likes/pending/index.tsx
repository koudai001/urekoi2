import { createFileRoute } from "@tanstack/react-router";
import { receivedLikesQueryOptions } from "@/entities/like";
import { LikesPage } from "../../../../pages/likes";

// お相手から（もらったいいね）。開く前に1ページ目を読んでおく
export const Route = createFileRoute("/_app/likes/pending/")({
  loader: ({ context }) =>
    context.queryClient.infiniteQuery(receivedLikesQueryOptions()),
  component: LikesPage,
});
