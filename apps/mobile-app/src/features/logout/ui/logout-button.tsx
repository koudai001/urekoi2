import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable } from "react-native";
import { toast } from "sonner-native";
import { authClient } from "@/shared/api/auth-client";
import { AppText } from "@/shared/ui/app-text";
import { Icon } from "@/shared/ui/icon";

// 設定の一番下に置くログアウトの行。ログアウトすると、ログインの画面に自動で切り替わる
export function LogoutButton() {
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);

  const logout = async () => {
    setIsPending(true);
    const { error } = await authClient.signOut();
    if (error) {
      setIsPending(false);
      toast.error(error.message ?? "ログアウトできませんでした");
      return;
    }
    // 次にログインした人に、前の人のデータが見えないようにする
    queryClient.clear();
  };

  // 押したら、本当にログアウトするか確かめる
  const handlePress = () => {
    Alert.alert("ログアウトしますか？", undefined, [
      { text: "キャンセル", style: "cancel" },
      { text: "ログアウト", style: "destructive", onPress: logout },
    ]);
  };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isPending}
      onPress={handlePress}
      className="flex-row items-center border-b border-border/50 px-4 py-4"
    >
      <AppText className="flex-1 text-base">
        {isPending ? "ログアウト中" : "ログアウト"}
      </AppText>
      <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
    </Pressable>
  );
}
