import { X } from "lucide-react-native";
import { Alert, Pressable } from "react-native";
import { Icon } from "@/shared/ui/icon";

// 写真の右下に置く×ボタン。押すと確認を出し、「削除する」で onDelete を呼ぶ
export function DeleteImageButton({ onDelete }: { onDelete: () => void }) {
  const confirm = () =>
    Alert.alert("この写真を削除しますか？", undefined, [
      { text: "キャンセル", style: "cancel" },
      { text: "削除する", style: "destructive", onPress: onDelete },
    ]);

  return (
    <Pressable
      onPress={confirm}
      accessibilityRole="button"
      accessibilityLabel="写真を削除"
      className="absolute right-2 bottom-2 size-7 items-center justify-center rounded-full bg-black/60"
    >
      <Icon as={X} className="size-4 text-white" />
    </Pressable>
  );
}
