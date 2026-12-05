import { createFileRoute, notFound } from "@tanstack/react-router";
import { profileQueryOptions } from "@/entities/profile";
import { SearchDetailPage } from "../../../pages/search-detail";

// 検索から開くお相手の詳細（/search/123）
export const Route = createFileRoute("/_app/search/$id")({
  staticData: { hideBottomBar: true },
  // URL の id を数値にする。正の整数でなければ 404
  params: {
    parse: ({ id }) => {
      const num = Number(id);
      if (!Number.isSafeInteger(num) || num <= 0) throw notFound();
      return { id: num };
    },
    stringify: ({ id }) => ({ id: String(id) }),
  },
  // 開く前にプロフィールを読んでおく（検索一覧のキャッシュにいれば、すぐ終わる）
  loader: ({ context, params }) =>
    context.queryClient.query({
      ...profileQueryOptions(context.queryClient, params.id),
      staleTime: "static",
    }),
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();
  return <SearchDetailPage id={id} />;
}
