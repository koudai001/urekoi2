import { Plus } from "lucide-react";

const MAX_IMAGES = 6;

// 写真を横に並べ、最後に追加の枠を置く。1枚目に「メイン」のバッジ
export function ProfileImageSlider({
  images,
}: {
  images: { id: number; url: string }[];
}) {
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
      {images.length < MAX_IMAGES && (
        <button
          type="button"
          className="flex size-36 shrink-0 items-center justify-center rounded-2xl border-2 border-dashed text-muted-foreground"
        >
          <Plus className="size-8" />
        </button>
      )}
    </div>
  );
}
