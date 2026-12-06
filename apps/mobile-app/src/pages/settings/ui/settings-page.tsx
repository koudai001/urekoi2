import { Stack } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView } from "react-native";
import { LogoutButton } from "@/features/logout";
import { AppText } from "@/shared/ui/app-text";
import { Icon } from "@/shared/ui/icon";

// 設定。見出しごとに行を並べる
export function SettingsPage() {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="pb-10"
    >
      {/* この画面だけヘッダーを出す */}
      <Stack.Screen
        options={{
          headerShown: true,
          title: "設定",
          headerBackButtonDisplayMode: "minimal",
        }}
      />
      <SettingsSection
        title="アカウント"
        items={["ニックネームの変更", "メールアドレス登録"]}
      />
      <SettingsSection title="熟恋について" items={["ヘルプ", "利用規約"]}>
        <LogoutButton />
        <SettingsRow label="退会" />
      </SettingsSection>
    </ScrollView>
  );
}

// 灰色の見出しと、その下の行
function SettingsSection({
  title,
  items,
  children,
}: {
  title: string;
  items: string[];
  children?: ReactNode;
}) {
  return (
    <>
      <AppText className="px-4 pt-6 pb-2 text-sm text-muted-foreground">
        {title}
      </AppText>
      {items.map((label) => (
        <SettingsRow key={label} label={label} />
      ))}
      {children}
    </>
  );
}

// 1行分。まだ機能がないので、押しても何もしない
function SettingsRow({ label }: { label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      className="flex-row items-center border-b border-border/50 px-4 py-4"
    >
      <AppText className="flex-1 text-base">{label}</AppText>
      <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
    </Pressable>
  );
}
