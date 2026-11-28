import { createFileRoute } from "@tanstack/react-router";
import { MyprofileEditPage } from "../../../pages/myprofile-edit";

// プロフィール編集（/myprofile/edit）。ボトムバーは出さない
export const Route = createFileRoute("/_app/myprofile/edit")({
  staticData: { hideBottomBar: true },
  component: MyprofileEditPage,
});
