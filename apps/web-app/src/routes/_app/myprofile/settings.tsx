import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "../../../pages/settings";

// 設定（/myprofile/settings）。ボトムバーは出さない
export const Route = createFileRoute("/_app/myprofile/settings")({
  staticData: { hideBottomBar: true },
  component: SettingsPage,
});
