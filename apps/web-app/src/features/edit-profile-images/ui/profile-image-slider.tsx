import { Plus } from "lucide-react";
import { DeleteImageButton } from "./delete-image-button";

const MAX_IMAGES = 6;

// 写真を横に並べ、残りは追加の枠で6つまで埋める。1枚目に「メイン」のバッジ
export function ProfileImageSlider({
  images,
  onAdd,
  onDelete,
  isUploading = false,
  previewUrl,
  deletingId,
}: {
  images: { id: number; url: string }[];
  onAdd?: (file: File) => void;
  onDelete?: (id: number) => void;
  isUploading?: boolean;
  // 送っている最中の写真。届く前から、くもりガラスで並べて見せる
  previewUrl?: string;
  // 削除している最中の写真。終わるのを待たずに外して見せる
  deletingId?: number;
}) {
  const visibleImages = images.filter((image) => image.id !== deletingId);
  const count = visibleImages.length + (previewUrl ? 1 : 0);
  const emptyCount = Math.max(0, MAX_IMAGES - count);

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {visibleImages.map((image, i) => (
        <div
          key={image.id}
          className="relative size-36 shrink-0 overflow-hidden rounded-2xl"
        >
          <img src={image.url} alt="" className="size-full object-cover" />
          {i === 0 && (
            <span className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
              メイン
            </span>
          )}
          {i > 0 && <DeleteImageButton onDelete={() => onDelete?.(image.id)} />}
        </div>
      ))}
      {previewUrl && (
        <div className="relative size-36 shrink-0 overflow-hidden rounded-2xl">
          {/* ぼかすと端が透けるので、少し拡大して隠す */}
          <img
            src={previewUrl}
            alt=""
            className="size-full scale-110 object-cover blur-md"
          />
          <div className="absolute inset-0 bg-white/30 backdrop-blur-sm" />
        </div>
      )}
      {Array.from({ length: emptyCount }, (_, i) => (
        // どの枠を押しても、写真は最後に追加される
        <label
          key={i}
          className="relative flex size-36 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed text-muted-foreground has-disabled:cursor-not-allowed has-disabled:opacity-50"
        >
          <Plus className="size-8" />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="写真を追加"
            className="sr-only"
            disabled={isUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onAdd?.(file);
              // 同じファイルを続けて選んでも onChange が呼ばれるよう、空に戻す
              e.target.value = "";
            }}
          />
        </label>
      ))}
    </div>
  );
}
