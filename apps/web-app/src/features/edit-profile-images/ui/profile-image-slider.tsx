import { Plus } from "lucide-react";
import { Spinner } from "@/shared/ui/spinner";

const MAX_IMAGES = 6;

// 写真を横に並べ、最後に追加の枠を置く。1枚目に「メイン」のバッジ
export function ProfileImageSlider({
  images,
  onAdd,
  isUploading = false,
  previewUrl,
}: {
  images: { id: number; url: string }[];
  onAdd?: (file: File) => void;
  isUploading?: boolean;
  // 送っている最中の写真。届く前から並べて見せる
  previewUrl?: string;
}) {
  const count = images.length + (previewUrl ? 1 : 0);

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {images.map((image, i) => (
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
        </div>
      ))}
      {previewUrl && (
        <div className="relative size-36 shrink-0 overflow-hidden rounded-2xl">
          <img
            src={previewUrl}
            alt=""
            className="size-full object-cover opacity-50"
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <Spinner />
          </div>
        </div>
      )}
      {count < MAX_IMAGES && (
        // label で囲むと、枠のどこを押してもファイル選択が開く
        <label className="flex size-36 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed text-muted-foreground has-disabled:cursor-not-allowed has-disabled:opacity-50">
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
      )}
    </div>
  );
}
