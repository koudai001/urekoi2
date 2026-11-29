import { Plus } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { cn } from "@/shared/lib/utils";
import { AppImage } from "@/shared/ui/app-image";
import { AppText } from "@/shared/ui/app-text";
import { Icon } from "@/shared/ui/icon";
import { DeleteImageButton } from "./delete-image-button";

const MAX_IMAGES = 6;

// 写真を横に並べ、残りは追加の枠で6つまで埋める。1枚目に「メイン」のバッジ
export function ProfileImageSlider({
  images,
  onAdd,
  onDelete,
  isUploading = false,
  previewUri,
  deletingId,
}: {
  images: { id: number; url: string }[];
  onAdd?: () => void;
  onDelete?: (id: number) => void;
  isUploading?: boolean;
  // 送っている最中の写真。届く前から、くもりガラスで並べて見せる
  previewUri?: string;
  // 削除している最中の写真。終わるのを待たずに外して見せる
  deletingId?: number;
}) {
  const visibleImages = images.filter((image) => image.id !== deletingId);
  const count = visibleImages.length + (previewUri ? 1 : 0);
  const emptyCount = Math.max(0, MAX_IMAGES - count);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-3"
    >
      {visibleImages.map((image, i) => (
        <View key={image.id} className="size-36 overflow-hidden rounded-2xl">
          <AppImage source={image.url} className="size-full" />
          {i === 0 && (
            <View className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5">
              <AppText className="text-xs font-bold text-primary-foreground">
                メイン
              </AppText>
            </View>
          )}
          {i > 0 && <DeleteImageButton onDelete={() => onDelete?.(image.id)} />}
        </View>
      ))}
      {previewUri && (
        <View className="size-36 overflow-hidden rounded-2xl">
          <AppImage source={previewUri} blurRadius={20} className="size-full" />
          <View className="absolute inset-0 bg-white/30" />
        </View>
      )}
      {Array.from({ length: emptyCount }, (_, i) => (
        <Pressable
          key={i}
          onPress={onAdd}
          disabled={isUploading}
          accessibilityRole="button"
          accessibilityLabel="写真を追加"
          className={cn(
            "size-36 items-center justify-center rounded-2xl border-2 border-dashed border-border",
            isUploading && "opacity-50",
          )}
        >
          <Icon as={Plus} className="size-8 text-muted-foreground" />
        </Pressable>
      ))}
    </ScrollView>
  );
}
