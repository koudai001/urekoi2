import { createFileRoute } from "@tanstack/react-router";
import { MyprofilePage } from "../../../pages/myprofile";

// マイページ（/myprofile）
export const Route = createFileRoute("/_app/myprofile/")({
  component: MyprofilePage,
});
